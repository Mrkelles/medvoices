import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { getEnvConfig } from './config.ts';

export const ALLOWED_MANUSCRIPT_MIMES: Record<string, string> = {
  'application/pdf': '.pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
};

export const ALLOWED_IMAGE_MIMES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

export const MAX_MANUSCRIPT_BYTES = 15 * 1024 * 1024; // 15 MB
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

const PREVIEW_UPLOAD_DIR = path.resolve(process.cwd(), '.preview-uploads');

interface PreviewUploadTokenPayload {
  objectKey: string;
  mime: string;
  maxBytes: number;
  userId: string;
  exp: number;
}

function getR2Client() {
  const cfg = getEnvConfig();
  if (!cfg.r2AccountId || !cfg.r2AccessKeyId || !cfg.r2SecretAccessKey || !cfg.r2BucketName) {
    return null;
  }
  return {
    bucket: cfg.r2BucketName,
    publicUrl: cfg.r2PublicUrl,
    client: new S3Client({
      region: 'auto',
      endpoint: `https://${cfg.r2AccountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: cfg.r2AccessKeyId,
        secretAccessKey: cfg.r2SecretAccessKey,
      },
    }),
  };
}

export function validateManuscriptMetadata(mime: string, sizeBytes: number): string | null {
  if (!ALLOWED_MANUSCRIPT_MIMES[mime]) {
    return 'Only PDF (.pdf) or Word (.docx) manuscripts are accepted.';
  }
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_MANUSCRIPT_BYTES) {
    return 'Manuscript file size must be between 1 byte and 15 MB.';
  }
  return null;
}

export function generateObjectKey(clerkUserId: string, mime: string): string {
  const ext = ALLOWED_MANUSCRIPT_MIMES[mime] || '.pdf';
  const safeUser = clerkUserId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48);
  const id = crypto.randomUUID();
  return `manuscripts/${safeUser}/${id}${ext}`;
}

export async function createUploadUrl(params: {
  clerkUserId: string;
  mime: string;
  sizeBytes: number;
}) {
  const objectKey = generateObjectKey(params.clerkUserId, params.mime);
  const r2 = getR2Client();

  if (r2) {
    const command = new PutObjectCommand({
      Bucket: r2.bucket,
      Key: objectKey,
      ContentType: params.mime,
      ContentLength: params.sizeBytes,
    });
    const uploadUrl = await getSignedUrl(r2.client, command, { expiresIn: 300 });
    return {
      mode: 'r2' as const,
      objectKey,
      uploadUrl,
      expiresIn: 300,
    };
  }

  // Preview local storage upload token (signed with HMAC)
  const { sessionSecret } = getEnvConfig();
  const tokenPayload: PreviewUploadTokenPayload = {
    objectKey,
    mime: params.mime,
    maxBytes: MAX_MANUSCRIPT_BYTES,
    userId: params.clerkUserId,
    exp: Date.now() + 300_000,
  };
  const encoded = Buffer.from(JSON.stringify(tokenPayload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', sessionSecret).update(encoded).digest('base64url');

  return {
    mode: 'preview' as const,
    objectKey,
    uploadUrl: `/api/storage/preview-upload/${encoded}.${sig}`,
    expiresIn: 300,
  };
}

export function verifyPreviewUploadToken(tokenParam: string): PreviewUploadTokenPayload | null {
  const parts = tokenParam.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const { sessionSecret } = getEnvConfig();
  const expected = crypto.createHmac('sha256', sessionSecret).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as PreviewUploadTokenPayload;
    if (!payload.exp || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

export function resolveSafePreviewPath(objectKey: string): string | null {
  fs.mkdirSync(PREVIEW_UPLOAD_DIR, { recursive: true });
  const normalizedName = objectKey.replace(/[^a-zA-Z0-9._/-]/g, '_');
  const resolved = path.resolve(PREVIEW_UPLOAD_DIR, normalizedName);
  if (!resolved.startsWith(PREVIEW_UPLOAD_DIR + path.sep)) {
    return null;
  }
  return resolved;
}

export async function savePreviewFile(objectKey: string, data: Buffer): Promise<boolean> {
  const targetPath = resolveSafePreviewPath(objectKey);
  if (!targetPath) return false;
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.writeFileSync(targetPath, data);
  return true;
}

export async function createDownloadUrl(params: {
  submissionId: number;
  objectKey: string;
  fileName: string;
  isPublished: boolean;
}) {
  const r2 = getR2Client();
  if (r2) {
    if (params.isPublished && r2.publicUrl && params.objectKey.startsWith('published/')) {
      return {
        downloadUrl: `${r2.publicUrl.replace(/\/+$/, '')}/${params.objectKey}`,
        mode: 'r2' as const,
      };
    }
    const command = new GetObjectCommand({
      Bucket: r2.bucket,
      Key: params.objectKey,
      ResponseContentDisposition: `attachment; filename="${params.fileName.replace(/["\r\n]/g, '_')}"`,
    });
    const signed = await getSignedUrl(r2.client, command, { expiresIn: 300 });
    return { downloadUrl: signed, mode: 'r2' as const };
  }

  return {
    downloadUrl: `/api/storage/preview-download/${params.submissionId}`,
    mode: 'preview' as const,
  };
}

export function generateSeedSummaryPdf(params: {
  accessionCode: string;
  title: string;
  authorsList: string;
  affiliations: string;
  abstract: string;
  volume: string;
  issue: string;
  pages: string;
}): Buffer {
  // Minimal valid single-page PDF fallback for pre-seeded archive records in preview mode
  const escapePdf = (text: string) =>
    text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)').slice(0, 110);
  const lines = [
    'El Roi Journal of Public Health and Community Medicine (EJPHCM)',
    'Department of Public Health and Community Medicine, ISTH',
    `Accession: ${params.accessionCode}  |  ${params.volume} ${params.issue} ${params.pages}`,
    '------------------------------------------------------------------------',
    params.title,
    `Authors: ${params.authorsList}`,
    `Affiliation: ${params.affiliations}`,
    '',
    'Abstract:',
    ...params.abstract.match(/.{1,88}(\s|$)/g)?.slice(0, 16) || [params.abstract],
  ];

  let y = 760;
  const textOps = lines
    .map((line, i) => {
      const size = i === 0 ? 13 : i === 4 ? 12 : 10;
      const op = `BT /F1 ${size} Tf 50 ${y} Td (${escapePdf(line.trim())}) Tj ET`;
      y -= i === 0 ? 20 : 16;
      return op;
    })
    .join('\n');

  const stream = textOps;
  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n',
    `4 0 obj << /Length ${Buffer.byteLength(stream, 'utf8')} >> stream\n${stream}\nendstream endobj\n`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }
  const xrefStart = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

export function validateImageMetadata(mime: string, sizeBytes: number): string | null {
  if (!ALLOWED_IMAGE_MIMES[mime]) {
    return 'Only JPEG (.jpg), PNG (.png), or WebP (.webp) images are accepted.';
  }
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_IMAGE_BYTES) {
    return 'Image file size must be between 1 byte and 5 MB.';
  }
  return null;
}

export async function createBlogImageUploadUrl(params: {
  clerkUserId: string;
  mime: string;
  sizeBytes: number;
}) {
  const ext = ALLOWED_IMAGE_MIMES[params.mime] || '.jpg';
  const fileName = `${crypto.randomUUID()}${ext}`;
  const objectKey = `blog-images/${fileName}`;
  const r2 = getR2Client();

  if (r2) {
    const command = new PutObjectCommand({
      Bucket: r2.bucket,
      Key: objectKey,
      ContentType: params.mime,
      ContentLength: params.sizeBytes,
    });
    const uploadUrl = await getSignedUrl(r2.client, command, { expiresIn: 300 });
    const publicUrl = r2.publicUrl
      ? `${r2.publicUrl.replace(/\/+$/, '')}/${objectKey}`
      : `/api/media/blog/${fileName}`;
    return {
      mode: 'r2' as const,
      objectKey,
      publicUrl,
      uploadUrl,
      expiresIn: 300,
    };
  }

  const { sessionSecret } = getEnvConfig();
  const tokenPayload: PreviewUploadTokenPayload = {
    objectKey,
    mime: params.mime,
    maxBytes: MAX_IMAGE_BYTES,
    userId: params.clerkUserId,
    exp: Date.now() + 300_000,
  };
  const encoded = Buffer.from(JSON.stringify(tokenPayload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', sessionSecret).update(encoded).digest('base64url');

  return {
    mode: 'preview' as const,
    objectKey,
    publicUrl: `/api/media/blog/${fileName}`,
    uploadUrl: `/api/storage/preview-image-upload/${encoded}.${sig}`,
    expiresIn: 300,
  };
}

export async function readBlogImage(
  fileName: string
): Promise<{ buffer: Buffer; contentType: string } | null> {
  if (!/^[a-f0-9-]+\.(jpg|jpeg|png|webp)$/i.test(fileName)) {
    return null;
  }
  const objectKey = `blog-images/${fileName}`;
  const ext = path.extname(fileName).toLowerCase();
  const fallbackType =
    ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';

  const r2 = getR2Client();
  if (r2) {
    try {
      const resp = await r2.client.send(
        new GetObjectCommand({
          Bucket: r2.bucket,
          Key: objectKey,
        })
      );
      if (!resp.Body) return null;
      const bytes = await resp.Body.transformToByteArray();
      return {
        buffer: Buffer.from(bytes),
        contentType: resp.ContentType || fallbackType,
      };
    } catch {
      return null;
    }
  }

  const targetPath = resolveSafePreviewPath(objectKey);
  if (!targetPath || !fs.existsSync(targetPath)) {
    return null;
  }
  return {
    buffer: fs.readFileSync(targetPath),
    contentType: fallbackType,
  };
}

