import type {
  ArticleType,
  BlogSection,
  DbUser,
  DialoguePillar,
  EditorialPost,
  FeeScheduleEntry,
  IntegrationStatus,
  JournalMasthead,
  JournalSubmission,
  NmaVideo,
  PaymentCurrency,
  SubmissionStatus,
} from '../types';

export interface AppConfigResponse {
  masthead: JournalMasthead;
  integrations: IntegrationStatus;
  feeSchedule: FeeScheduleEntry[];
}

export async function apiRequest<T>(
  url: string,
  options: {
    method?: string;
    body?: unknown;
    token?: string | null;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }

  const res = await fetch(url, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(`API endpoint ${url} returned ${res.status} (${contentType || 'non-JSON'}).`);
  }

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export function fetchAppConfig() {
  return apiRequest<AppConfigResponse>('/api/config');
}

export function fetchPosts() {
  return apiRequest<{ posts: EditorialPost[] }>('/api/posts');
}

export interface BlogPostPayload {
  title: string;
  section: BlogSection;
  subPillar: DialoguePillar | null;
  excerpt: string;
  bodyHtml?: string;
  bodyText?: string;
  pullQuote?: string | null;
  authorName: string;
  authorCredentials: string;
  imageUrl?: string | null;
  imageCaption?: string | null;
  readingTime?: string;
  featured?: boolean;
}

export function createEditorialPost(token: string, payload: BlogPostPayload) {
  return apiRequest<{ post: EditorialPost }>('/api/posts', {
    method: 'POST',
    body: payload,
    token,
  });
}

export function updateEditorialPost(
  token: string,
  postId: number,
  payload: Partial<BlogPostPayload>
) {
  return apiRequest<{ post: EditorialPost }>(`/api/posts/${postId}`, {
    method: 'PATCH',
    body: payload,
    token,
  });
}

export function deleteEditorialPost(token: string, postId: number) {
  return apiRequest<{ deleted: boolean }>(`/api/posts/${postId}`, {
    method: 'DELETE',
    token,
  });
}

export function requestBlogImageUploadUrl(token: string, fileMime: string, fileSize: number) {
  return apiRequest<{
    mode: 'r2' | 'preview';
    objectKey: string;
    publicUrl: string;
    uploadUrl: string;
    expiresIn: number;
  }>('/api/storage/blog-image-url', {
    method: 'POST',
    body: { fileMime, fileSize },
    token,
  });
}

export async function uploadBlogImageFile(
  uploadUrl: string,
  file: File,
  onProgress?: (pct: number) => void
): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl, true);
    xhr.setRequestHeader('Content-Type', file.type || 'image/jpeg');
    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        onProgress(Math.round((evt.loaded / evt.total) * 100));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve();
      } else {
        reject(new Error(`Image upload failed (${xhr.status})`));
      }
    };
    xhr.onerror = () => reject(new Error('Network error while uploading image.'));
    xhr.send(file);
  });
}

export function fetchNmaVideos() {
  return apiRequest<{ videos: NmaVideo[] }>('/api/videos');
}

export function createNmaVideo(
  token: string,
  payload: {
    title: string;
    description: string;
    series: string;
    duration: string;
    airedAt: string;
    videoUrl: string;
  }
) {
  return apiRequest<{ video: NmaVideo }>('/api/videos', {
    method: 'POST',
    body: payload,
    token,
  });
}

export function deleteNmaVideo(token: string, videoId: number) {
  return apiRequest<{ deleted: boolean }>(`/api/videos/${videoId}`, {
    method: 'DELETE',
    token,
  });
}

export function fetchJournalArchive() {
  return apiRequest<{ articles: JournalSubmission[] }>('/api/journal/archive');
}

export function fetchMySubmissions(token: string) {
  return apiRequest<{ submissions: JournalSubmission[] }>('/api/journal/submissions', {
    token,
  });
}

export function fetchAdminSubmissions(token: string) {
  return apiRequest<{ submissions: JournalSubmission[] }>('/api/journal/admin/submissions', {
    token,
  });
}

export function createJournalSubmission(
  token: string,
  payload: {
    title: string;
    articleType: ArticleType;
    authorsList: string;
    affiliations: string;
    abstract: string;
    keywords: string;
    conflictOfInterest: string;
    r2ObjectKey: string;
    fileName: string;
    fileMime: string;
    fileSize: number;
  }
) {
  return apiRequest<{ submission: JournalSubmission }>('/api/journal/submissions', {
    method: 'POST',
    body: payload,
    token,
  });
}

export function updateAdminSubmission(
  token: string,
  submissionId: number,
  payload: {
    status: SubmissionStatus;
    editorNote?: string;
    volume?: string;
    issue?: string;
    pages?: string;
  }
) {
  return apiRequest<{ submission: JournalSubmission }>(
    `/api/journal/admin/submissions/${submissionId}`,
    {
      method: 'PATCH',
      body: payload,
      token,
    }
  );
}

export function requestUploadUrl(token: string, fileMime: string, fileSize: number) {
  return apiRequest<{
    mode: 'r2' | 'preview';
    objectKey: string;
    uploadUrl: string;
    expiresIn: number;
  }>('/api/storage/upload-url', {
    method: 'POST',
    body: { fileMime, fileSize },
    token,
  });
}

export async function uploadManuscriptFile(
  uploadUrl: string,
  file: File,
  onProgress?: (pct: number) => void
): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl, true);
    xhr.setRequestHeader('Content-Type', file.type || 'application/pdf');
    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        onProgress(Math.round((evt.loaded / evt.total) * 100));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve();
      } else {
        reject(new Error(`Upload failed (${xhr.status})`));
      }
    };
    xhr.onerror = () => reject(new Error('Network error while uploading manuscript.'));
    xhr.send(file);
  });
}

export function fetchDownloadUrl(submissionId: number, token?: string | null) {
  return apiRequest<{ downloadUrl: string; mode: 'r2' | 'preview' }>(
    `/api/storage/download-url/${submissionId}`,
    { token }
  );
}

export function initializePayment(
  token: string,
  submissionId: number,
  currency: PaymentCurrency
) {
  return apiRequest<{
    mode: 'paystack' | 'preview';
    reference: string;
    currency: PaymentCurrency;
    amountMinor: number;
    displayAmount: string;
    authorizationUrl: string | null;
  }>('/api/payments/initialize', {
    method: 'POST',
    body: { submissionId, currency },
    token,
  });
}

export function completePreviewPayment(token: string, reference: string, channel: string) {
  return apiRequest<{ ok: boolean; submission: JournalSubmission }>(
    '/api/payments/preview-complete',
    {
      method: 'POST',
      body: { reference, channel },
      token,
    }
  );
}

export function verifyPayment(token: string, reference: string) {
  return apiRequest<{ ok: boolean; submission: JournalSubmission }>('/api/payments/verify', {
    method: 'POST',
    body: { reference },
    token,
  });
}

export function fetchCurrentUser(token: string) {
  return apiRequest<{ user: DbUser | null }>('/api/auth/me', { token });
}

export function createPreviewSession(payload: {
  fullName?: string;
  email?: string;
  affiliation?: string;
  mode: 'author' | 'admin';
}) {
  return apiRequest<{ user: DbUser; token: string }>('/api/auth/preview-session', {
    method: 'POST',
    body: payload,
  });
}
