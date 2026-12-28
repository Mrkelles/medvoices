import crypto from 'crypto';
import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  type ArticleType,
  type BlogSection,
  type DialoguePillar,
  EJPHCM_MASTHEAD,
  type PaymentCurrency,
  type SubmissionStatus,
} from './src/types.ts';
import {
  type AuthenticatedRequest,
  handleClerkWebhook,
  requireAdmin,
  requireAuth,
  resolveAuthUser,
  signPreviewToken,
} from './server/auth.ts';
import { FEE_SCHEDULE, getEnvConfig, getIntegrationStatus } from './server/config.ts';
import { getDb } from './server/db.ts';
import {
  handlePaystackWebhook,
  initializePaystackTransaction,
  verifyPaystackTransaction,
} from './server/payments.ts';
import {
  estimateReadingTime,
  normalizeBodyBlocks,
} from './server/sanitize.ts';
import {
  ALLOWED_IMAGE_MIMES,
  ALLOWED_MANUSCRIPT_MIMES,
  createBlogImageUploadUrl,
  createDownloadUrl,
  createUploadUrl,
  generateSeedSummaryPdf,
  MAX_IMAGE_BYTES,
  MAX_MANUSCRIPT_BYTES,
  readBlogImage,
  resolveSafePreviewPath,
  savePreviewFile,
  validateImageMetadata,
  validateManuscriptMetadata,
  verifyPreviewUploadToken,
} from './server/storage.ts';

const VALID_ARTICLE_TYPES = new Set<ArticleType>([
  'Original Research',
  'Field Report',
  'Commentary',
  'Review',
]);

const VALID_SECTIONS = new Set<BlogSection>(['dialogue', 'lectures', 'health_days']);

const VALID_PILLARS = new Set<DialoguePillar>([
  'community_engagement',
  'advocacy',
  'dialogue',
  'community_mobilization',
]);

const VALID_STATUSES = new Set<SubmissionStatus>([
  'awaiting_payment',
  'under_review',
  'revision_requested',
  'published',
]);

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Eagerly initialize schema & seed default blog/journal content when DATABASE_URL is configured
  try {
    await getDb().init();
  } catch (err) {
    console.error(
      'Database initialization failed:',
      err instanceof Error ? err.message : 'Unknown error'
    );
  }

  // Webhook routes MUST receive raw unparsed bodies before express.json()
  app.post(
    '/api/webhooks/clerk',
    express.raw({ type: 'application/json', limit: '2mb' }),
    handleClerkWebhook
  );
  app.post(
    '/api/webhooks/paystack',
    express.raw({ type: 'application/json', limit: '2mb' }),
    handlePaystackWebhook
  );

  // Preview-mode binary upload route before JSON parser
  app.put(
    '/api/storage/preview-upload/:token',
    express.raw({ type: '*/*', limit: '16mb' }),
    async (req, res) => {
      const cfg = getEnvConfig();
      if (cfg.r2AccountId && cfg.r2AccessKeyId) {
        return res.status(403).json({ error: 'Preview upload disabled when R2 is configured.' });
      }
      const payload = verifyPreviewUploadToken(req.params.token);
      if (!payload) {
        return res.status(401).json({ error: 'Upload token is invalid or expired.' });
      }
      const bodyBuf = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');
      if (bodyBuf.length === 0 || bodyBuf.length > MAX_MANUSCRIPT_BYTES) {
        return res.status(400).json({ error: 'Uploaded file is empty or exceeds 15 MB.' });
      }
      const saved = await savePreviewFile(payload.objectKey, bodyBuf);
      if (!saved) {
        return res.status(400).json({ error: 'Invalid upload object key.' });
      }
      return res.status(200).json({ ok: true, objectKey: payload.objectKey });
    }
  );

  // Preview-mode binary blog image upload route before JSON parser
  app.put(
    '/api/storage/preview-image-upload/:token',
    express.raw({ type: '*/*', limit: '6mb' }),
    async (req, res) => {
      const cfg = getEnvConfig();
      if (cfg.r2AccountId && cfg.r2AccessKeyId) {
        return res.status(403).json({ error: 'Preview upload disabled when R2 is configured.' });
      }
      const payload = verifyPreviewUploadToken(req.params.token);
      if (!payload) {
        return res.status(401).json({ error: 'Image upload token is invalid or expired.' });
      }
      const bodyBuf = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');
      if (bodyBuf.length === 0 || bodyBuf.length > MAX_IMAGE_BYTES) {
        return res.status(400).json({ error: 'Uploaded image is empty or exceeds 5 MB.' });
      }
      const saved = await savePreviewFile(payload.objectKey, bodyBuf);
      if (!saved) {
        return res.status(400).json({ error: 'Invalid upload object key.' });
      }
      return res.status(200).json({ ok: true, objectKey: payload.objectKey });
    }
  );

  app.use(express.json({ limit: '2mb' }));

  // Serve blog cover images uploaded to R2 (or preview dir) safely
  app.get('/api/media/blog/:fileName', async (req, res) => {
    const file = await readBlogImage(req.params.fileName);
    if (!file) {
      return res.status(404).send('Image not found');
    }
    res.setHeader('Content-Type', file.contentType);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return res.send(file.buffer);
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', integrations: getIntegrationStatus() });
  });

  app.get('/api/config', (_req, res) => {
    res.json({
      masthead: EJPHCM_MASTHEAD,
      integrations: getIntegrationStatus(),
      feeSchedule: Object.values(FEE_SCHEDULE),
    });
  });

  // Current authenticated user + NeonDB sync
  app.get('/api/auth/me', async (req, res) => {
    const user = await resolveAuthUser(req);
    res.json({ user });
  });

  // Preview author onboarding / editorial test login (disabled automatically when Clerk keys are configured)
  app.post('/api/auth/preview-session', async (req, res) => {
    const cfg = getEnvConfig();
    if (cfg.clerkSecretKey) {
      return res.status(403).json({
        error: 'Preview session endpoint is disabled when Clerk authentication is configured.',
      });
    }

    const body = req.body as {
      fullName?: string;
      email?: string;
      affiliation?: string;
      mode?: 'author' | 'admin';
    };

    const isAdmin = body.mode === 'admin';
    const fullName = isAdmin
      ? 'John Doe'
      : String(body.fullName || '').trim().slice(0, 120);
    const email = isAdmin
      ? 'editor@ejphcm.isth.edu.ng'
      : String(body.email || '').trim().toLowerCase().slice(0, 140);
    const affiliation = isAdmin
      ? EJPHCM_MASTHEAD.address
      : String(body.affiliation || '').trim().slice(0, 200);

    if (!fullName || !email || !email.includes('@')) {
      return res.status(400).json({ error: 'Please provide a valid full name and email address.' });
    }

    const clerkUserId = isAdmin
      ? 'preview_admin_eic'
      : `preview_${crypto.createHash('sha256').update(email).digest('hex').slice(0, 16)}`;

    const db = getDb();
    const user = await db.upsertUser({
      clerkUserId,
      email,
      fullName,
      affiliation,
      isAdmin,
    });

    const token = signPreviewToken({
      clerkUserId,
      email: user.email,
      fullName: user.fullName,
      affiliation: user.affiliation,
      isAdmin: user.isAdmin,
    });

    return res.json({ user, token });
  });

  // Public editorial blog posts
  app.get('/api/posts', async (_req, res) => {
    try {
      const posts = await getDb().listPosts();
      res.json({ posts });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Failed to load editorial posts.' });
    }
  });

  app.post('/api/storage/blog-image-url', requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body as { fileMime?: string; fileSize?: number };
      const fileMime = String(body.fileMime || '');
      const fileSize = Number(body.fileSize || 0);
      const err = validateImageMetadata(fileMime, fileSize);
      if (err || !ALLOWED_IMAGE_MIMES[fileMime]) {
        return res.status(400).json({ error: err || 'Unsupported image format.' });
      }
      const signed = await createBlogImageUploadUrl({
        clerkUserId: req.authUser!.clerkUserId,
        mime: fileMime,
        sizeBytes: fileSize,
      });
      res.json(signed);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Unable to prepare image upload.' });
    }
  });

  app.post('/api/posts', requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body as {
        title?: string;
        section?: BlogSection;
        subPillar?: DialoguePillar | null;
        excerpt?: string;
        bodyHtml?: string;
        bodyText?: string;
        pullQuote?: string;
        authorName?: string;
        authorCredentials?: string;
        imageUrl?: string | null;
        imageCaption?: string | null;
        readingTime?: string;
        featured?: boolean;
      };

      const title = String(body.title || '').trim();
      const excerpt = String(body.excerpt || '').trim();
      const bodyParagraphs = normalizeBodyBlocks({
        bodyHtml: body.bodyHtml,
        bodyText: body.bodyText,
      });
      const authorName = String(body.authorName || req.authUser?.fullName || '').trim();
      const authorCredentials = String(body.authorCredentials || '').trim();

      if (!title || !excerpt || bodyParagraphs.length === 0 || !body.section || !VALID_SECTIONS.has(body.section)) {
        return res.status(400).json({ error: 'Title, section, excerpt, and article content are required.' });
      }

      const subPillar =
        body.section === 'dialogue' && body.subPillar && VALID_PILLARS.has(body.subPillar)
          ? body.subPillar
          : body.section === 'dialogue'
            ? 'dialogue'
            : null;

      const defaultDialogueImages: Record<DialoguePillar, string> = {
        community_engagement: '/src/assets/images/pillar_community_engagement_1798382035969.jpg',
        advocacy: '/src/assets/images/pillar_advocacy_forum_1798382036644.jpg',
        dialogue: '/src/assets/images/pillar_dialogue_stewardship_1798384365845.jpg',
        community_mobilization:
          '/src/assets/images/pillar_community_mobilization_1798384365372.jpg',
      };

      let safeImageUrl: string | null = null;
      if (body.imageUrl) {
        const candidate = String(body.imageUrl).trim();
        if (
          candidate.startsWith('/api/media/blog/') ||
          candidate.startsWith('/src/assets/images/') ||
          isSafeHttpUrl(candidate)
        ) {
          safeImageUrl = candidate;
        }
      } else if (subPillar) {
        safeImageUrl = defaultDialogueImages[subPillar];
      }

      const post = await getDb().createPost({
        title,
        section: body.section,
        subPillar,
        excerpt,
        bodyParagraphs,
        pullQuote: body.pullQuote ? String(body.pullQuote).trim() : null,
        authorName: authorName || 'EJPHCM Editorial Desk',
        authorCredentials: authorCredentials || 'Department of Public Health and Community Medicine',
        imageUrl: safeImageUrl,
        imageCaption: body.imageCaption ? String(body.imageCaption).trim() : null,
        readingTime: String(body.readingTime || '').trim() || estimateReadingTime(bodyParagraphs),
        featured: Boolean(body.featured),
      });

      res.status(201).json({ post });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Unable to publish editorial post.' });
    }
  });

  app.patch('/api/posts/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid post ID.' });
      }
      const body = req.body as {
        title?: string;
        section?: BlogSection;
        subPillar?: DialoguePillar | null;
        excerpt?: string;
        bodyHtml?: string;
        bodyText?: string;
        pullQuote?: string | null;
        authorName?: string;
        authorCredentials?: string;
        imageUrl?: string | null;
        imageCaption?: string | null;
        readingTime?: string;
        featured?: boolean;
      };

      const updates: Parameters<ReturnType<typeof getDb>['updatePost']>[1] = {};
      if (body.title !== undefined) updates.title = String(body.title).trim();
      if (body.section !== undefined) {
        if (!VALID_SECTIONS.has(body.section)) {
          return res.status(400).json({ error: 'Invalid section.' });
        }
        updates.section = body.section;
        updates.subPillar =
          body.section === 'dialogue'
            ? body.subPillar && VALID_PILLARS.has(body.subPillar)
              ? body.subPillar
              : 'dialogue'
            : null;
      } else if (body.subPillar !== undefined) {
        updates.subPillar = body.subPillar && VALID_PILLARS.has(body.subPillar) ? body.subPillar : null;
      }
      if (body.excerpt !== undefined) updates.excerpt = String(body.excerpt).trim();
      if (body.bodyHtml !== undefined || body.bodyText !== undefined) {
        const blocks = normalizeBodyBlocks({ bodyHtml: body.bodyHtml, bodyText: body.bodyText });
        if (blocks.length === 0) {
          return res.status(400).json({ error: 'Article content cannot be empty.' });
        }
        updates.bodyParagraphs = blocks;
        if (!body.readingTime) {
          updates.readingTime = estimateReadingTime(blocks);
        }
      }
      if (body.pullQuote !== undefined) {
        updates.pullQuote = body.pullQuote ? String(body.pullQuote).trim() : null;
      }
      if (body.authorName !== undefined) updates.authorName = String(body.authorName).trim();
      if (body.authorCredentials !== undefined) {
        updates.authorCredentials = String(body.authorCredentials).trim();
      }
      if (body.imageUrl !== undefined) {
        if (body.imageUrl === null || body.imageUrl === '') {
          updates.imageUrl = null;
        } else {
          const candidate = String(body.imageUrl).trim();
          if (
            candidate.startsWith('/api/media/blog/') ||
            candidate.startsWith('/src/assets/images/') ||
            isSafeHttpUrl(candidate)
          ) {
            updates.imageUrl = candidate;
          }
        }
      }
      if (body.imageCaption !== undefined) {
        updates.imageCaption = body.imageCaption ? String(body.imageCaption).trim() : null;
      }
      if (body.readingTime !== undefined && String(body.readingTime).trim()) {
        updates.readingTime = String(body.readingTime).trim();
      }
      if (body.featured !== undefined) {
        updates.featured = Boolean(body.featured);
      }

      const post = await getDb().updatePost(id, updates);
      if (!post) {
        return res.status(404).json({ error: 'Blog post not found.' });
      }
      res.json({ post });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Unable to update editorial post.' });
    }
  });

  app.delete('/api/posts/:id', requireAdmin, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid post ID.' });
      }
      const deleted = await getDb().deletePost(id);
      if (!deleted) {
        return res.status(404).json({ error: 'Blog post not found.' });
      }
      res.json({ deleted: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Unable to delete blog post.' });
    }
  });

  // Public NMA TV broadcasts
  app.get('/api/videos', async (_req, res) => {
    try {
      const videos = await getDb().listNmaVideos();
      res.json({ videos });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Failed to load NMA TV broadcasts.' });
    }
  });

  app.post('/api/videos', requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body as {
        title?: string;
        description?: string;
        series?: string;
        duration?: string;
        airedAt?: string;
        videoUrl?: string;
      };
      const title = String(body.title || '').trim();
      const description = String(body.description || '').trim();
      const videoUrl = String(body.videoUrl || EJPHCM_MASTHEAD.nmaTvUrl).trim();

      if (!title || !description || !isSafeHttpUrl(videoUrl)) {
        return res.status(400).json({ error: 'Valid title, description, and https video link are required.' });
      }

      const video = await getDb().createNmaVideo({
        title,
        description,
        series: String(body.series || 'NMA TV Broadcast').trim(),
        duration: String(body.duration || '15:00').trim(),
        airedAt: String(body.airedAt || 'Dec 2026').trim(),
        videoUrl,
      });
      res.status(201).json({ video });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Unable to add NMA TV broadcast.' });
    }
  });

  app.delete('/api/videos/:id', requireAdmin, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid broadcast ID.' });
      }
      const deleted = await getDb().deleteNmaVideo(id);
      if (!deleted) {
        return res.status(404).json({ error: 'Broadcast not found.' });
      }
      res.json({ deleted: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Unable to delete broadcast.' });
    }
  });

  // Public published journal archive
  app.get('/api/journal/archive', async (_req, res) => {
    try {
      const articles = await getDb().listPublishedSubmissions();
      res.json({ articles });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Failed to load EJPHCM archive.' });
    }
  });

  // Author submissions
  app.get('/api/journal/submissions', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const submissions = await getDb().listSubmissionsByUser(req.authUser!.clerkUserId);
      res.json({ submissions });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Failed to load your submissions.' });
    }
  });

  app.post('/api/journal/submissions', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const user = req.authUser!;
      const body = req.body as {
        title?: string;
        articleType?: ArticleType;
        authorsList?: string;
        affiliations?: string;
        abstract?: string;
        keywords?: string;
        conflictOfInterest?: string;
        r2ObjectKey?: string;
        fileName?: string;
        fileMime?: string;
        fileSize?: number;
      };

      const title = String(body.title || '').trim();
      const authorsList = String(body.authorsList || '').trim();
      const affiliations = String(body.affiliations || '').trim();
      const abstract = String(body.abstract || '').trim();
      const keywords = String(body.keywords || '').trim();
      const r2ObjectKey = String(body.r2ObjectKey || '').trim();
      const fileName = String(body.fileName || '').trim();
      const fileMime = String(body.fileMime || '').trim();
      const fileSize = Number(body.fileSize || 0);

      if (!title || !authorsList || !affiliations || !abstract || !keywords) {
        return res.status(400).json({
          error: 'Title, authors, affiliations, abstract, and keywords are required.',
        });
      }
      if (!body.articleType || !VALID_ARTICLE_TYPES.has(body.articleType)) {
        return res.status(400).json({ error: 'Invalid article type.' });
      }
      const fileErr = validateManuscriptMetadata(fileMime, fileSize);
      if (fileErr || !r2ObjectKey || !fileName) {
        return res.status(400).json({ error: fileErr || 'Uploaded manuscript metadata is required.' });
      }

      const submission = await getDb().createSubmission({
        authorUserId: user.id,
        clerkUserId: user.clerkUserId,
        authorEmail: user.email,
        authorName: user.fullName,
        title,
        articleType: body.articleType,
        authorsList,
        affiliations,
        abstract,
        keywords,
        conflictOfInterest: String(body.conflictOfInterest || 'None declared').trim(),
        r2ObjectKey,
        fileName,
        fileMime,
        fileSize,
      });

      res.status(201).json({ submission });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Failed to submit manuscript.' });
    }
  });

  // Storage: request signed R2 upload URL
  app.post('/api/storage/upload-url', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body as { fileMime?: string; fileSize?: number };
      const fileMime = String(body.fileMime || '');
      const fileSize = Number(body.fileSize || 0);

      const err = validateManuscriptMetadata(fileMime, fileSize);
      if (err) {
        return res.status(400).json({ error: err });
      }
      if (!ALLOWED_MANUSCRIPT_MIMES[fileMime]) {
        return res.status(400).json({ error: 'Unsupported file format.' });
      }

      const signed = await createUploadUrl({
        clerkUserId: req.authUser!.clerkUserId,
        mime: fileMime,
        sizeBytes: fileSize,
      });
      res.json(signed);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Unable to prepare manuscript upload.' });
    }
  });

  // Storage: get signed download URL (published open-access OR owner OR admin)
  app.get('/api/storage/download-url/:submissionId', async (req, res) => {
    try {
      const id = Number(req.params.submissionId);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid submission ID.' });
      }
      const submission = await getDb().getSubmissionById(id);
      if (!submission) {
        return res.status(404).json({ error: 'Manuscript not found.' });
      }

      if (submission.status !== 'published') {
        const user = await resolveAuthUser(req);
        if (!user || (!user.isAdmin && user.clerkUserId !== submission.clerkUserId)) {
          return res.status(403).json({ error: 'Access denied to unpublished manuscript.' });
        }
      }

      const result = await createDownloadUrl({
        submissionId: submission.id,
        objectKey: submission.r2ObjectKey,
        fileName: submission.fileName,
        isPublished: submission.status === 'published',
      });
      res.json(result);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Unable to generate manuscript download link.' });
    }
  });

  // Preview download endpoint (serves uploaded file or generated archive PDF when R2 is unset)
  app.get('/api/storage/preview-download/:submissionId', async (req, res) => {
    try {
      const id = Number(req.params.submissionId);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid submission ID.' });
      }
      const submission = await getDb().getSubmissionById(id);
      if (!submission) {
        return res.status(404).json({ error: 'Manuscript not found.' });
      }

      if (submission.status !== 'published') {
        const user = await resolveAuthUser(req);
        if (!user || (!user.isAdmin && user.clerkUserId !== submission.clerkUserId)) {
          return res.status(403).json({ error: 'Access denied.' });
        }
      }

      const safeFileName = submission.fileName.replace(/["\r\n]/g, '_');
      const previewPath = resolveSafePreviewPath(submission.r2ObjectKey);
      if (previewPath && fs.existsSync(previewPath)) {
        res.setHeader('Content-Type', submission.fileMime || 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}"`);
        return res.sendFile(previewPath);
      }

      // Fallback generated PDF for pre-seeded archive entries
      const pdfBytes = generateSeedSummaryPdf({
        accessionCode: submission.accessionCode,
        title: submission.title,
        authorsList: submission.authorsList,
        affiliations: submission.affiliations,
        abstract: submission.abstract,
        volume: submission.volume || 'Vol. 4',
        issue: submission.issue || 'Issue 2',
        pages: submission.pages || '',
      });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}"`);
      return res.send(pdfBytes);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Unable to download manuscript.' });
    }
  });

  // Paystack payment initialization
  app.post('/api/payments/initialize', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const user = req.authUser!;
      const body = req.body as { submissionId?: number; currency?: PaymentCurrency };
      const submissionId = Number(body.submissionId);
      const currency: PaymentCurrency = body.currency === 'USD' ? 'USD' : 'NGN';

      const submission = await getDb().getSubmissionById(submissionId);
      if (!submission) {
        return res.status(404).json({ error: 'Submission not found.' });
      }
      if (submission.clerkUserId !== user.clerkUserId && !user.isAdmin) {
        return res.status(403).json({ error: 'You do not own this submission.' });
      }
      if (submission.latestPayment?.status === 'paid') {
        return res.status(400).json({ error: 'Publication fee has already been paid.' });
      }

      const initResult = await initializePaystackTransaction({
        submissionId: submission.id,
        userId: user.id,
        email: user.email,
        currency,
        articleType: submission.articleType,
        accessionCode: submission.accessionCode,
      });

      res.json(initResult);
    } catch (err) {
      console.error(err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to initialize payment.',
      });
    }
  });

  // Preview Paystack completion (disabled automatically when PAYSTACK_SECRET_KEY is configured)
  app.post('/api/payments/preview-complete', requireAuth, async (req: AuthenticatedRequest, res) => {
    const cfg = getEnvConfig();
    if (cfg.paystackSecretKey) {
      return res.status(403).json({ error: 'Preview payment completion is disabled in live mode.' });
    }

    const body = req.body as { reference?: string; channel?: string };
    const reference = String(body.reference || '').trim();
    if (!reference) {
      return res.status(400).json({ error: 'Payment reference is required.' });
    }

    const db = getDb();
    const payment = await db.getPaymentByReference(reference);
    if (!payment) {
      return res.status(404).json({ error: 'Payment record not found.' });
    }
    const submission = await db.getSubmissionById(payment.submissionId);
    if (!submission || (submission.clerkUserId !== req.authUser!.clerkUserId && !req.authUser!.isAdmin)) {
      return res.status(403).json({ error: 'Unauthorized payment reference.' });
    }

    const fulfilled = await db.markPaymentPaid(reference, String(body.channel || 'card'));
    res.json({ ok: true, payment: fulfilled?.payment, submission: fulfilled?.submission });
  });

  // Verify Paystack transaction (live or preview)
  app.post('/api/payments/verify', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body as { reference?: string };
      const reference = String(body.reference || '').trim();
      if (!reference) {
        return res.status(400).json({ error: 'Transaction reference is required.' });
      }

      const db = getDb();
      const existing = await db.getPaymentByReference(reference);
      if (!existing) {
        return res.status(404).json({ error: 'Payment reference not found.' });
      }
      const sub = await db.getSubmissionById(existing.submissionId);
      if (!sub || (sub.clerkUserId !== req.authUser!.clerkUserId && !req.authUser!.isAdmin)) {
        return res.status(403).json({ error: 'Unauthorized verification attempt.' });
      }

      const result = await verifyPaystackTransaction(reference);
      if (!result.ok) {
        return res.status(400).json({ error: result.error });
      }
      res.json(result);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Unable to verify transaction.' });
    }
  });

  // Admin Editorial Desk routes
  app.get('/api/journal/admin/submissions', requireAdmin, async (_req, res) => {
    try {
      const submissions = await getDb().listAllSubmissions();
      res.json({ submissions });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Failed to load editorial desk submissions.' });
    }
  });

  app.patch('/api/journal/admin/submissions/:id', requireAdmin, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid submission ID.' });
      }

      const body = req.body as {
        status?: SubmissionStatus;
        editorNote?: string;
        volume?: string;
        issue?: string;
        pages?: string;
      };

      if (!body.status || !VALID_STATUSES.has(body.status)) {
        return res.status(400).json({ error: 'Valid submission status is required.' });
      }

      const existing = await getDb().getSubmissionById(id);
      if (!existing) {
        return res.status(404).json({ error: 'Submission not found.' });
      }

      if (body.status === 'published' && existing.latestPayment?.status !== 'paid') {
        return res.status(400).json({
          error: 'Publication fee must be verified as paid before publishing to the EJPHCM archive.',
        });
      }

      const updated = await getDb().updateSubmissionStatus(id, {
        status: body.status,
        editorNote: body.editorNote !== undefined ? String(body.editorNote).trim() : undefined,
        volume: body.volume !== undefined ? String(body.volume).trim() : undefined,
        issue: body.issue !== undefined ? String(body.issue).trim() : undefined,
        pages: body.pages !== undefined ? String(body.pages).trim() : undefined,
      });

      res.json({ submission: updated });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Failed to update submission.' });
    }
  });

  // Vite dev middleware or static production serving
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Public Health Dialogue & Voices / EJPHCM server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
