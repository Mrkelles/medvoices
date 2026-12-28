import { neon } from '@neondatabase/serverless';
import crypto from 'crypto';
import type {
  ArticleType,
  BlogSection,
  DbUser,
  DialoguePillar,
  EditorialPost,
  JournalSubmission,
  NmaVideo,
  PaymentCurrency,
  PaymentRecord,
  SubmissionStatus,
} from '../src/types.ts';
import { getEnvConfig } from './config.ts';
import { SEED_NMA_VIDEOS, SEED_POSTS, SEED_PUBLISHED_ARTICLES } from './seedData.ts';

export interface UpsertUserInput {
  clerkUserId: string;
  email: string;
  fullName: string;
  affiliation?: string;
  avatarUrl?: string;
  isAdmin?: boolean;
}

export interface CreateSubmissionInput {
  authorUserId: number;
  clerkUserId: string;
  authorEmail: string;
  authorName: string;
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

export interface CreatePostInput {
  title: string;
  section: BlogSection;
  subPillar: DialoguePillar | null;
  excerpt: string;
  bodyParagraphs: string[];
  pullQuote: string | null;
  authorName: string;
  authorCredentials: string;
  imageUrl?: string | null;
  imageCaption?: string | null;
  readingTime: string;
  featured?: boolean;
}

export interface UpdatePostInput {
  title?: string;
  section?: BlogSection;
  subPillar?: DialoguePillar | null;
  excerpt?: string;
  bodyParagraphs?: string[];
  pullQuote?: string | null;
  authorName?: string;
  authorCredentials?: string;
  imageUrl?: string | null;
  imageCaption?: string | null;
  readingTime?: string;
  featured?: boolean;
}

export interface CreateVideoInput {
  title: string;
  description: string;
  series: string;
  duration: string;
  airedAt: string;
  videoUrl: string;
}

function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return `${base || 'article'}-${crypto.randomBytes(2).toString('hex')}`;
}

function generateAccessionCode(): string {
  const year = new Date().getFullYear();
  const rand = crypto.randomInt(1000, 9999);
  return `EJPHCM-${year}-${rand}`;
}

class PreviewMemoryStore {
  private users: DbUser[] = [];
  private posts: EditorialPost[] = [];
  private videos: NmaVideo[] = [];
  private submissions: JournalSubmission[] = [];
  private payments: PaymentRecord[] = [];
  private nextId = 100;

  constructor() {
    const now = new Date().toISOString();
    // Seed system authors & Editor-in-Chief placeholder for seeded published archive
    this.users.push({
      id: 1,
      clerkUserId: 'seed_admin_eic',
      email: 'editor@ejphcm.isth.example',
      fullName: 'John Doe',
      affiliation: 'Department of Public Health and Community Medicine, ISTH',
      avatarUrl: '',
      isAdmin: true,
      createdAt: now,
      updatedAt: now,
    });

    this.posts = SEED_POSTS.map((p, idx) => ({ ...p, id: idx + 1 }));
    this.videos = SEED_NMA_VIDEOS.map((v, idx) => ({ ...v, id: idx + 1 }));
    this.submissions = SEED_PUBLISHED_ARTICLES.map((a, idx) => ({
      ...a,
      id: idx + 1,
      authorUserId: 1,
      latestPayment: null,
    }));
  }

  async init() {
    return;
  }

  async getSummaryCounts() {
    return {
      posts: this.posts.length,
      nmaVideos: this.videos.length,
      publishedJournals: this.submissions.filter((s) => s.status === 'published').length,
      totalSubmissions: this.submissions.length,
    };
  }

  async upsertUser(input: UpsertUserInput): Promise<DbUser> {
    const now = new Date().toISOString();
    const existing = this.users.find((u) => u.clerkUserId === input.clerkUserId);
    if (existing) {
      existing.email = input.email || existing.email;
      existing.fullName = input.fullName || existing.fullName;
      if (input.affiliation !== undefined) existing.affiliation = input.affiliation;
      if (input.avatarUrl !== undefined) existing.avatarUrl = input.avatarUrl;
      if (input.isAdmin !== undefined) existing.isAdmin = input.isAdmin;
      existing.updatedAt = now;
      return existing;
    }
    const created: DbUser = {
      id: ++this.nextId,
      clerkUserId: input.clerkUserId,
      email: input.email,
      fullName: input.fullName,
      affiliation: input.affiliation || '',
      avatarUrl: input.avatarUrl || '',
      isAdmin: Boolean(input.isAdmin),
      createdAt: now,
      updatedAt: now,
    };
    this.users.push(created);
    return created;
  }

  async deleteUserByClerkId(clerkUserId: string): Promise<void> {
    this.users = this.users.filter((u) => u.clerkUserId !== clerkUserId);
  }

  async getUserByClerkId(clerkUserId: string): Promise<DbUser | null> {
    return this.users.find((u) => u.clerkUserId === clerkUserId) || null;
  }

  async listPosts(): Promise<EditorialPost[]> {
    return [...this.posts].sort(
      (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    );
  }

  async createPost(input: CreatePostInput): Promise<EditorialPost> {
    if (input.featured) {
      for (const p of this.posts) p.featured = false;
    }
    const created: EditorialPost = {
      id: ++this.nextId,
      slug: slugify(input.title),
      title: input.title,
      section: input.section,
      subPillar: input.subPillar,
      excerpt: input.excerpt,
      bodyParagraphs: input.bodyParagraphs,
      pullQuote: input.pullQuote,
      authorName: input.authorName,
      authorCredentials: input.authorCredentials,
      imageUrl: input.imageUrl || null,
      imageCaption: input.imageCaption || null,
      readingTime: input.readingTime,
      featured: Boolean(input.featured),
      publishedAt: new Date().toISOString(),
    };
    this.posts.unshift(created);
    return created;
  }

  async updatePost(id: number, input: UpdatePostInput): Promise<EditorialPost | null> {
    const post = this.posts.find((p) => p.id === id);
    if (!post) return null;
    if (input.featured === true) {
      for (const p of this.posts) {
        if (p.id !== id) p.featured = false;
      }
    }
    if (input.title !== undefined) post.title = input.title;
    if (input.section !== undefined) post.section = input.section;
    if (input.subPillar !== undefined) post.subPillar = input.subPillar;
    if (input.excerpt !== undefined) post.excerpt = input.excerpt;
    if (input.bodyParagraphs !== undefined) post.bodyParagraphs = input.bodyParagraphs;
    if (input.pullQuote !== undefined) post.pullQuote = input.pullQuote;
    if (input.authorName !== undefined) post.authorName = input.authorName;
    if (input.authorCredentials !== undefined) post.authorCredentials = input.authorCredentials;
    if (input.imageUrl !== undefined) post.imageUrl = input.imageUrl;
    if (input.imageCaption !== undefined) post.imageCaption = input.imageCaption;
    if (input.readingTime !== undefined) post.readingTime = input.readingTime;
    if (input.featured !== undefined) post.featured = input.featured;
    return post;
  }

  async deletePost(id: number): Promise<boolean> {
    const before = this.posts.length;
    this.posts = this.posts.filter((p) => p.id !== id);
    return this.posts.length < before;
  }

  async listNmaVideos(): Promise<NmaVideo[]> {
    return [...this.videos];
  }

  async createNmaVideo(input: CreateVideoInput): Promise<NmaVideo> {
    const created: NmaVideo = {
      id: ++this.nextId,
      title: input.title,
      description: input.description,
      series: input.series,
      duration: input.duration,
      airedAt: input.airedAt,
      thumbnailUrl: null,
      videoUrl: input.videoUrl,
    };
    this.videos.unshift(created);
    return created;
  }

  async deleteNmaVideo(id: number): Promise<boolean> {
    const before = this.videos.length;
    this.videos = this.videos.filter((v) => v.id !== id);
    return this.videos.length < before;
  }

  private attachLatestPayment(sub: JournalSubmission): JournalSubmission {
    const pay =
      [...this.payments]
        .filter((p) => p.submissionId === sub.id)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0] ||
      null;
    return { ...sub, latestPayment: pay };
  }

  async listPublishedSubmissions(): Promise<JournalSubmission[]> {
    return this.submissions
      .filter((s) => s.status === 'published')
      .sort(
        (a, b) =>
          new Date(b.publishedAt || b.createdAt).getTime() -
          new Date(a.publishedAt || a.createdAt).getTime()
      )
      .map((s) => this.attachLatestPayment(s));
  }

  async listSubmissionsByUser(clerkUserId: string): Promise<JournalSubmission[]> {
    return this.submissions
      .filter((s) => s.clerkUserId === clerkUserId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((s) => this.attachLatestPayment(s));
  }

  async listAllSubmissions(): Promise<JournalSubmission[]> {
    return [...this.submissions]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((s) => this.attachLatestPayment(s));
  }

  async getSubmissionById(id: number): Promise<JournalSubmission | null> {
    const sub = this.submissions.find((s) => s.id === id);
    return sub ? this.attachLatestPayment(sub) : null;
  }

  async createSubmission(input: CreateSubmissionInput): Promise<JournalSubmission> {
    const now = new Date().toISOString();
    const created: JournalSubmission = {
      id: ++this.nextId,
      accessionCode: generateAccessionCode(),
      authorUserId: input.authorUserId,
      clerkUserId: input.clerkUserId,
      authorEmail: input.authorEmail,
      authorName: input.authorName,
      title: input.title,
      articleType: input.articleType,
      authorsList: input.authorsList,
      affiliations: input.affiliations,
      abstract: input.abstract,
      keywords: input.keywords,
      conflictOfInterest: input.conflictOfInterest,
      r2ObjectKey: input.r2ObjectKey,
      fileName: input.fileName,
      fileMime: input.fileMime,
      fileSize: input.fileSize,
      status: 'awaiting_payment',
      editorNote: '',
      volume: '',
      issue: '',
      pages: '',
      publishedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.submissions.unshift(created);
    return this.attachLatestPayment(created);
  }

  async updateSubmissionStatus(
    id: number,
    updates: {
      status: SubmissionStatus;
      editorNote?: string;
      volume?: string;
      issue?: string;
      pages?: string;
    }
  ): Promise<JournalSubmission | null> {
    const sub = this.submissions.find((s) => s.id === id);
    if (!sub) return null;
    sub.status = updates.status;
    if (updates.editorNote !== undefined) sub.editorNote = updates.editorNote;
    if (updates.volume !== undefined) sub.volume = updates.volume;
    if (updates.issue !== undefined) sub.issue = updates.issue;
    if (updates.pages !== undefined) sub.pages = updates.pages;
    if (updates.status === 'published' && !sub.publishedAt) {
      sub.publishedAt = new Date().toISOString();
    }
    sub.updatedAt = new Date().toISOString();
    return this.attachLatestPayment(sub);
  }

  async createPayment(input: {
    submissionId: number;
    userId: number;
    reference: string;
    currency: PaymentCurrency;
    amountMinor: number;
    authorEmail: string;
  }): Promise<PaymentRecord> {
    const created: PaymentRecord = {
      id: ++this.nextId,
      submissionId: input.submissionId,
      userId: input.userId,
      reference: input.reference,
      currency: input.currency,
      amountMinor: input.amountMinor,
      status: 'pending',
      channel: '',
      authorEmail: input.authorEmail,
      paidAt: null,
      createdAt: new Date().toISOString(),
    };
    this.payments.push(created);
    return created;
  }

  async getPaymentByReference(reference: string): Promise<PaymentRecord | null> {
    return this.payments.find((p) => p.reference === reference) || null;
  }

  async markPaymentPaid(
    reference: string,
    channel: string
  ): Promise<{ payment: PaymentRecord; submission: JournalSubmission | null } | null> {
    const payment = this.payments.find((p) => p.reference === reference);
    if (!payment) return null;
    if (payment.status !== 'paid') {
      payment.status = 'paid';
      payment.channel = channel || 'card';
      payment.paidAt = new Date().toISOString();
    }
    const sub = this.submissions.find((s) => s.id === payment.submissionId);
    if (sub && sub.status === 'awaiting_payment') {
      sub.status = 'under_review';
      sub.updatedAt = new Date().toISOString();
    }
    return { payment, submission: sub ? this.attachLatestPayment(sub) : null };
  }
}

class NeonPostgresStore {
  private sql;
  private initialized = false;
  private initPromise: Promise<void> | null = null;

  constructor(databaseUrl: string) {
    this.sql = neon(databaseUrl);
  }

  async init() {
    if (this.initialized) return;
    if (!this.initPromise) {
      this.initPromise = this.runInit().catch((err) => {
        this.initPromise = null;
        throw err;
      });
    }
    await this.initPromise;
  }

  private async runInit() {
    await this.sql`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        clerk_user_id TEXT UNIQUE NOT NULL,
        email TEXT NOT NULL,
        full_name TEXT NOT NULL,
        affiliation TEXT NOT NULL DEFAULT '',
        avatar_url TEXT NOT NULL DEFAULT '',
        is_admin BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `;

    await this.sql`
      CREATE TABLE IF NOT EXISTS posts (
        id SERIAL PRIMARY KEY,
        slug TEXT UNIQUE NOT NULL,
        title TEXT NOT NULL,
        section TEXT NOT NULL,
        sub_pillar TEXT,
        excerpt TEXT NOT NULL,
        body_paragraphs JSONB NOT NULL,
        pull_quote TEXT,
        author_name TEXT NOT NULL,
        author_credentials TEXT NOT NULL,
        image_url TEXT,
        image_caption TEXT,
        reading_time TEXT NOT NULL,
        featured BOOLEAN NOT NULL DEFAULT FALSE,
        published_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `;

    await this.sql`
      CREATE TABLE IF NOT EXISTS nma_videos (
        id SERIAL PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        series TEXT NOT NULL,
        duration TEXT NOT NULL,
        aired_at TEXT NOT NULL,
        thumbnail_url TEXT,
        video_url TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `;

    await this.sql`
      CREATE TABLE IF NOT EXISTS journal_submissions (
        id SERIAL PRIMARY KEY,
        accession_code TEXT UNIQUE NOT NULL,
        author_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        clerk_user_id TEXT NOT NULL,
        author_email TEXT NOT NULL,
        author_name TEXT NOT NULL,
        title TEXT NOT NULL,
        article_type TEXT NOT NULL,
        authors_list TEXT NOT NULL,
        affiliations TEXT NOT NULL,
        abstract TEXT NOT NULL,
        keywords TEXT NOT NULL,
        conflict_of_interest TEXT NOT NULL DEFAULT 'None declared',
        r2_object_key TEXT NOT NULL,
        file_name TEXT NOT NULL,
        file_mime TEXT NOT NULL,
        file_size INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'awaiting_payment',
        editor_note TEXT NOT NULL DEFAULT '',
        volume TEXT NOT NULL DEFAULT '',
        issue TEXT NOT NULL DEFAULT '',
        pages TEXT NOT NULL DEFAULT '',
        published_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `;

    await this.sql`
      CREATE TABLE IF NOT EXISTS payments (
        id SERIAL PRIMARY KEY,
        submission_id INTEGER REFERENCES journal_submissions(id) ON DELETE CASCADE,
        user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        reference TEXT UNIQUE NOT NULL,
        currency TEXT NOT NULL,
        amount_minor INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        channel TEXT NOT NULL DEFAULT '',
        author_email TEXT NOT NULL,
        paid_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `;

    await this.sql`
      CREATE INDEX IF NOT EXISTS idx_posts_section_published
        ON posts (section, published_at DESC);
    `;
    await this.sql`
      CREATE INDEX IF NOT EXISTS idx_journal_submissions_status
        ON journal_submissions (status, published_at DESC, created_at DESC);
    `;
    await this.sql`
      CREATE INDEX IF NOT EXISTS idx_journal_submissions_clerk_user
        ON journal_submissions (clerk_user_id);
    `;
    await this.sql`
      CREATE INDEX IF NOT EXISTS idx_payments_submission_id
        ON payments (submission_id, created_at DESC);
    `;

    // Seed initial editorial posts only when the posts table is empty
    const [postCountRow] = await this.sql`SELECT COUNT(*)::int AS count FROM posts`;
    if (Number(postCountRow?.count || 0) === 0) {
      for (const p of SEED_POSTS) {
        await this.sql`
          INSERT INTO posts (
            slug, title, section, sub_pillar, excerpt, body_paragraphs, pull_quote,
            author_name, author_credentials, image_url, image_caption, reading_time, featured, published_at
          ) VALUES (
            ${p.slug}, ${p.title}, ${p.section}, ${p.subPillar}, ${p.excerpt},
            ${JSON.stringify(p.bodyParagraphs)}::jsonb, ${p.pullQuote},
            ${p.authorName}, ${p.authorCredentials}, ${p.imageUrl}, ${p.imageCaption},
            ${p.readingTime}, ${p.featured}, ${p.publishedAt}
          ) ON CONFLICT (slug) DO NOTHING
        `;
      }
    }

    // Seed NMA TV broadcasts only when nma_videos is empty
    const [videoCountRow] = await this.sql`SELECT COUNT(*)::int AS count FROM nma_videos`;
    if (Number(videoCountRow?.count || 0) === 0) {
      for (const v of SEED_NMA_VIDEOS) {
        await this.sql`
          INSERT INTO nma_videos (title, description, series, duration, aired_at, thumbnail_url, video_url)
          VALUES (${v.title}, ${v.description}, ${v.series}, ${v.duration}, ${v.airedAt}, ${v.thumbnailUrl}, ${v.videoUrl})
        `;
      }
    }

    // Seed published EJPHCM archive articles only when journal_submissions is empty
    const [subCountRow] = await this.sql`SELECT COUNT(*)::int AS count FROM journal_submissions`;
    if (Number(subCountRow?.count || 0) === 0) {
      for (const a of SEED_PUBLISHED_ARTICLES) {
        await this.sql`
          INSERT INTO journal_submissions (
            accession_code, clerk_user_id, author_email, author_name, title, article_type,
            authors_list, affiliations, abstract, keywords, conflict_of_interest,
            r2_object_key, file_name, file_mime, file_size, status, editor_note,
            volume, issue, pages, published_at, created_at, updated_at
          ) VALUES (
            ${a.accessionCode}, ${a.clerkUserId}, ${a.authorEmail}, ${a.authorName}, ${a.title},
            ${a.articleType}, ${a.authorsList}, ${a.affiliations}, ${a.abstract}, ${a.keywords},
            ${a.conflictOfInterest}, ${a.r2ObjectKey}, ${a.fileName}, ${a.fileMime}, ${a.fileSize},
            ${a.status}, ${a.editorNote}, ${a.volume}, ${a.issue}, ${a.pages},
            ${a.publishedAt}, ${a.createdAt}, ${a.updatedAt}
          ) ON CONFLICT (accession_code) DO NOTHING
        `;
      }
    }

    this.initialized = true;
  }

  async getSummaryCounts() {
    await this.init();
    const [pRow] = await this.sql`SELECT COUNT(*)::int AS count FROM posts`;
    const [vRow] = await this.sql`SELECT COUNT(*)::int AS count FROM nma_videos`;
    const [pubRow] = await this.sql`
      SELECT COUNT(*)::int AS count FROM journal_submissions WHERE status = 'published'
    `;
    const [allRow] = await this.sql`SELECT COUNT(*)::int AS count FROM journal_submissions`;
    return {
      posts: Number(pRow?.count || 0),
      nmaVideos: Number(vRow?.count || 0),
      publishedJournals: Number(pubRow?.count || 0),
      totalSubmissions: Number(allRow?.count || 0),
    };
  }

  private mapUser(r: Record<string, unknown>): DbUser {
    return {
      id: Number(r.id),
      clerkUserId: String(r.clerk_user_id),
      email: String(r.email),
      fullName: String(r.full_name),
      affiliation: String(r.affiliation || ''),
      avatarUrl: String(r.avatar_url || ''),
      isAdmin: Boolean(r.is_admin),
      createdAt: new Date(String(r.created_at)).toISOString(),
      updatedAt: new Date(String(r.updated_at)).toISOString(),
    };
  }

  private mapPost(r: Record<string, unknown>): EditorialPost {
    const paragraphs = Array.isArray(r.body_paragraphs)
      ? r.body_paragraphs.map(String)
      : JSON.parse(String(r.body_paragraphs || '[]'));
    return {
      id: Number(r.id),
      slug: String(r.slug),
      title: String(r.title),
      section: r.section as BlogSection,
      subPillar: (r.sub_pillar as DialoguePillar | null) || null,
      excerpt: String(r.excerpt),
      bodyParagraphs: paragraphs,
      pullQuote: r.pull_quote ? String(r.pull_quote) : null,
      authorName: String(r.author_name),
      authorCredentials: String(r.author_credentials),
      imageUrl: r.image_url ? String(r.image_url) : null,
      imageCaption: r.image_caption ? String(r.image_caption) : null,
      readingTime: String(r.reading_time),
      featured: Boolean(r.featured),
      publishedAt: new Date(String(r.published_at)).toISOString(),
    };
  }

  private mapPayment(r: Record<string, unknown>): PaymentRecord {
    return {
      id: Number(r.id),
      submissionId: Number(r.submission_id),
      userId: Number(r.user_id || 0),
      reference: String(r.reference),
      currency: r.currency as PaymentCurrency,
      amountMinor: Number(r.amount_minor),
      status: r.status as 'pending' | 'paid' | 'failed',
      channel: String(r.channel || ''),
      authorEmail: String(r.author_email),
      paidAt: r.paid_at ? new Date(String(r.paid_at)).toISOString() : null,
      createdAt: new Date(String(r.created_at)).toISOString(),
    };
  }

  private mapSubmission(
    r: Record<string, unknown>,
    latestPayment: PaymentRecord | null = null
  ): JournalSubmission {
    return {
      id: Number(r.id),
      accessionCode: String(r.accession_code),
      authorUserId: Number(r.author_user_id || 0),
      clerkUserId: String(r.clerk_user_id),
      authorEmail: String(r.author_email),
      authorName: String(r.author_name),
      title: String(r.title),
      articleType: r.article_type as ArticleType,
      authorsList: String(r.authors_list),
      affiliations: String(r.affiliations),
      abstract: String(r.abstract),
      keywords: String(r.keywords),
      conflictOfInterest: String(r.conflict_of_interest || 'None declared'),
      r2ObjectKey: String(r.r2_object_key),
      fileName: String(r.file_name),
      fileMime: String(r.file_mime),
      fileSize: Number(r.file_size),
      status: r.status as SubmissionStatus,
      editorNote: String(r.editor_note || ''),
      volume: String(r.volume || ''),
      issue: String(r.issue || ''),
      pages: String(r.pages || ''),
      publishedAt: r.published_at ? new Date(String(r.published_at)).toISOString() : null,
      createdAt: new Date(String(r.created_at)).toISOString(),
      updatedAt: new Date(String(r.updated_at)).toISOString(),
      latestPayment,
    };
  }

  async upsertUser(input: UpsertUserInput): Promise<DbUser> {
    await this.init();
    const isAdminVal = input.isAdmin ?? false;
    const rows = await this.sql`
      INSERT INTO users (clerk_user_id, email, full_name, affiliation, avatar_url, is_admin)
      VALUES (
        ${input.clerkUserId},
        ${input.email},
        ${input.fullName},
        ${input.affiliation || ''},
        ${input.avatarUrl || ''},
        ${isAdminVal}
      )
      ON CONFLICT (clerk_user_id) DO UPDATE SET
        email = EXCLUDED.email,
        full_name = EXCLUDED.full_name,
        affiliation = CASE WHEN EXCLUDED.affiliation <> '' THEN EXCLUDED.affiliation ELSE users.affiliation END,
        avatar_url = CASE WHEN EXCLUDED.avatar_url <> '' THEN EXCLUDED.avatar_url ELSE users.avatar_url END,
        is_admin = CASE WHEN ${input.isAdmin !== undefined} THEN ${isAdminVal} ELSE users.is_admin END,
        updated_at = NOW()
      RETURNING *
    `;
    return this.mapUser(rows[0]);
  }

  async deleteUserByClerkId(clerkUserId: string): Promise<void> {
    await this.init();
    await this.sql`DELETE FROM users WHERE clerk_user_id = ${clerkUserId}`;
  }

  async getUserByClerkId(clerkUserId: string): Promise<DbUser | null> {
    await this.init();
    const rows = await this.sql`SELECT * FROM users WHERE clerk_user_id = ${clerkUserId} LIMIT 1`;
    return rows[0] ? this.mapUser(rows[0]) : null;
  }

  async listPosts(): Promise<EditorialPost[]> {
    await this.init();
    const rows = await this.sql`SELECT * FROM posts ORDER BY published_at DESC`;
    return rows.map((r) => this.mapPost(r));
  }

  async createPost(input: CreatePostInput): Promise<EditorialPost> {
    await this.init();
    if (input.featured) {
      await this.sql`UPDATE posts SET featured = FALSE WHERE featured = TRUE`;
    }
    const rows = await this.sql`
      INSERT INTO posts (
        slug, title, section, sub_pillar, excerpt, body_paragraphs, pull_quote,
        author_name, author_credentials, image_url, image_caption, reading_time, featured
      ) VALUES (
        ${slugify(input.title)}, ${input.title}, ${input.section}, ${input.subPillar},
        ${input.excerpt}, ${JSON.stringify(input.bodyParagraphs)}::jsonb, ${input.pullQuote},
        ${input.authorName}, ${input.authorCredentials}, ${input.imageUrl || null},
        ${input.imageCaption || null}, ${input.readingTime}, ${Boolean(input.featured)}
      )
      RETURNING *
    `;
    return this.mapPost(rows[0]);
  }

  async updatePost(id: number, input: UpdatePostInput): Promise<EditorialPost | null> {
    await this.init();
    const existingRows = await this.sql`SELECT * FROM posts WHERE id = ${id} LIMIT 1`;
    if (!existingRows[0]) return null;
    const current = this.mapPost(existingRows[0]);

    if (input.featured === true) {
      await this.sql`UPDATE posts SET featured = FALSE WHERE id <> ${id} AND featured = TRUE`;
    }

    const rows = await this.sql`
      UPDATE posts
      SET title = ${input.title ?? current.title},
          section = ${input.section ?? current.section},
          sub_pillar = ${input.subPillar !== undefined ? input.subPillar : current.subPillar},
          excerpt = ${input.excerpt ?? current.excerpt},
          body_paragraphs = ${JSON.stringify(input.bodyParagraphs ?? current.bodyParagraphs)}::jsonb,
          pull_quote = ${input.pullQuote !== undefined ? input.pullQuote : current.pullQuote},
          author_name = ${input.authorName ?? current.authorName},
          author_credentials = ${input.authorCredentials ?? current.authorCredentials},
          image_url = ${input.imageUrl !== undefined ? input.imageUrl : current.imageUrl},
          image_caption = ${input.imageCaption !== undefined ? input.imageCaption : current.imageCaption},
          reading_time = ${input.readingTime ?? current.readingTime},
          featured = ${input.featured !== undefined ? input.featured : current.featured}
      WHERE id = ${id}
      RETURNING *
    `;
    return rows[0] ? this.mapPost(rows[0]) : null;
  }

  async deletePost(id: number): Promise<boolean> {
    await this.init();
    const rows = await this.sql`DELETE FROM posts WHERE id = ${id} RETURNING id`;
    return rows.length > 0;
  }

  async listNmaVideos(): Promise<NmaVideo[]> {
    await this.init();
    const rows = await this.sql`SELECT * FROM nma_videos ORDER BY id DESC`;
    return rows.map((r) => ({
      id: Number(r.id),
      title: String(r.title),
      description: String(r.description),
      series: String(r.series),
      duration: String(r.duration),
      airedAt: String(r.aired_at),
      thumbnailUrl: r.thumbnail_url ? String(r.thumbnail_url) : null,
      videoUrl: String(r.video_url),
    }));
  }

  async createNmaVideo(input: CreateVideoInput): Promise<NmaVideo> {
    await this.init();
    const rows = await this.sql`
      INSERT INTO nma_videos (title, description, series, duration, aired_at, video_url)
      VALUES (${input.title}, ${input.description}, ${input.series}, ${input.duration}, ${input.airedAt}, ${input.videoUrl})
      RETURNING *
    `;
    const r = rows[0];
    return {
      id: Number(r.id),
      title: String(r.title),
      description: String(r.description),
      series: String(r.series),
      duration: String(r.duration),
      airedAt: String(r.aired_at),
      thumbnailUrl: r.thumbnail_url ? String(r.thumbnail_url) : null,
      videoUrl: String(r.video_url),
    };
  }

  async deleteNmaVideo(id: number): Promise<boolean> {
    await this.init();
    const rows = await this.sql`DELETE FROM nma_videos WHERE id = ${id} RETURNING id`;
    return rows.length > 0;
  }

  private async hydratePayments(subs: Record<string, unknown>[]): Promise<JournalSubmission[]> {
    if (subs.length === 0) return [];
    const ids = subs.map((s) => Number(s.id));
    const payRows = await this.sql`
      SELECT * FROM payments WHERE submission_id = ANY(${ids}) ORDER BY created_at DESC
    `;
    const bySubId = new Map<number, PaymentRecord>();
    for (const pr of payRows) {
      const p = this.mapPayment(pr);
      if (!bySubId.has(p.submissionId)) {
        bySubId.set(p.submissionId, p);
      }
    }
    return subs.map((s) => this.mapSubmission(s, bySubId.get(Number(s.id)) || null));
  }

  async listPublishedSubmissions(): Promise<JournalSubmission[]> {
    await this.init();
    const rows = await this.sql`
      SELECT * FROM journal_submissions WHERE status = 'published' ORDER BY published_at DESC, created_at DESC
    `;
    return this.hydratePayments(rows);
  }

  async listSubmissionsByUser(clerkUserId: string): Promise<JournalSubmission[]> {
    await this.init();
    const rows = await this.sql`
      SELECT * FROM journal_submissions WHERE clerk_user_id = ${clerkUserId} ORDER BY created_at DESC
    `;
    return this.hydratePayments(rows);
  }

  async listAllSubmissions(): Promise<JournalSubmission[]> {
    await this.init();
    const rows = await this.sql`
      SELECT * FROM journal_submissions ORDER BY created_at DESC
    `;
    return this.hydratePayments(rows);
  }

  async getSubmissionById(id: number): Promise<JournalSubmission | null> {
    await this.init();
    const rows = await this.sql`SELECT * FROM journal_submissions WHERE id = ${id} LIMIT 1`;
    if (!rows[0]) return null;
    const hydrated = await this.hydratePayments(rows);
    return hydrated[0] || null;
  }

  async createSubmission(input: CreateSubmissionInput): Promise<JournalSubmission> {
    await this.init();
    const rows = await this.sql`
      INSERT INTO journal_submissions (
        accession_code, author_user_id, clerk_user_id, author_email, author_name,
        title, article_type, authors_list, affiliations, abstract, keywords,
        conflict_of_interest, r2_object_key, file_name, file_mime, file_size, status
      ) VALUES (
        ${generateAccessionCode()}, ${input.authorUserId}, ${input.clerkUserId},
        ${input.authorEmail}, ${input.authorName}, ${input.title}, ${input.articleType},
        ${input.authorsList}, ${input.affiliations}, ${input.abstract}, ${input.keywords},
        ${input.conflictOfInterest}, ${input.r2ObjectKey}, ${input.fileName},
        ${input.fileMime}, ${input.fileSize}, 'awaiting_payment'
      )
      RETURNING *
    `;
    return this.mapSubmission(rows[0], null);
  }

  async updateSubmissionStatus(
    id: number,
    updates: {
      status: SubmissionStatus;
      editorNote?: string;
      volume?: string;
      issue?: string;
      pages?: string;
    }
  ): Promise<JournalSubmission | null> {
    await this.init();
    const current = await this.getSubmissionById(id);
    if (!current) return null;
    const nextNote = updates.editorNote !== undefined ? updates.editorNote : current.editorNote;
    const nextVol = updates.volume !== undefined ? updates.volume : current.volume;
    const nextIssue = updates.issue !== undefined ? updates.issue : current.issue;
    const nextPages = updates.pages !== undefined ? updates.pages : current.pages;
    const nextPublishedAt =
      updates.status === 'published'
        ? current.publishedAt || new Date().toISOString()
        : current.publishedAt;

    const rows = await this.sql`
      UPDATE journal_submissions
      SET status = ${updates.status},
          editor_note = ${nextNote},
          volume = ${nextVol},
          issue = ${nextIssue},
          pages = ${nextPages},
          published_at = ${nextPublishedAt},
          updated_at = NOW()
      WHERE id = ${id}
      RETURNING *
    `;
    return rows[0] ? (await this.hydratePayments(rows))[0] : null;
  }

  async createPayment(input: {
    submissionId: number;
    userId: number;
    reference: string;
    currency: PaymentCurrency;
    amountMinor: number;
    authorEmail: string;
  }): Promise<PaymentRecord> {
    await this.init();
    const rows = await this.sql`
      INSERT INTO payments (submission_id, user_id, reference, currency, amount_minor, status, author_email)
      VALUES (
        ${input.submissionId}, ${input.userId}, ${input.reference},
        ${input.currency}, ${input.amountMinor}, 'pending', ${input.authorEmail}
      )
      RETURNING *
    `;
    return this.mapPayment(rows[0]);
  }

  async getPaymentByReference(reference: string): Promise<PaymentRecord | null> {
    await this.init();
    const rows = await this.sql`SELECT * FROM payments WHERE reference = ${reference} LIMIT 1`;
    return rows[0] ? this.mapPayment(rows[0]) : null;
  }

  async markPaymentPaid(
    reference: string,
    channel: string
  ): Promise<{ payment: PaymentRecord; submission: JournalSubmission | null } | null> {
    await this.init();
    const existing = await this.getPaymentByReference(reference);
    if (!existing) return null;

    const paidRows = await this.sql`
      UPDATE payments
      SET status = 'paid',
          channel = COALESCE(NULLIF(${channel}, ''), channel, 'card'),
          paid_at = COALESCE(paid_at, NOW())
      WHERE reference = ${reference}
      RETURNING *
    `;
    const payment = this.mapPayment(paidRows[0]);

    await this.sql`
      UPDATE journal_submissions
      SET status = CASE WHEN status = 'awaiting_payment' THEN 'under_review' ELSE status END,
          updated_at = NOW()
      WHERE id = ${payment.submissionId}
    `;
    const submission = await this.getSubmissionById(payment.submissionId);
    return { payment, submission };
  }
}

let storeInstance: NeonPostgresStore | PreviewMemoryStore | null = null;

export function getDb() {
  if (!storeInstance) {
    const { databaseUrl } = getEnvConfig();
    storeInstance = databaseUrl
      ? new NeonPostgresStore(databaseUrl)
      : new PreviewMemoryStore();
  }
  return storeInstance;
}
