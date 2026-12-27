export type BlogSection = 'dialogue' | 'lectures' | 'health_days';

export type DialoguePillar =
  | 'community_engagement'
  | 'advocacy'
  | 'dialogue'
  | 'community_mobilization';

export type ArticleType =
  | 'Original Research'
  | 'Field Report'
  | 'Commentary'
  | 'Review';

export type SubmissionStatus =
  | 'awaiting_payment'
  | 'under_review'
  | 'revision_requested'
  | 'published';

export type PaymentCurrency = 'NGN' | 'USD';

export interface JournalMasthead {
  journalName: string;
  shortName: string;
  tagline: string;
  address: string;
  editorInChief: string;
  phone: string;
  nmaTvUrl: string;
  nmaWebsiteUrl: string;
}

export const EJPHCM_MASTHEAD: JournalMasthead = {
  journalName: 'El Roi Journal of Public Health and Community Medicine (EJPHCM)',
  shortName: 'EJPHCM',
  tagline: 'A journal of Public Health Dialogue and voices.',
  address: 'Department of Public Health and Community Medicine, ISTH',
  editorInChief: 'John Doe',
  phone: '+2348033546812',
  nmaTvUrl: 'https://www.youtube.com/@NigerianMedicalAssociationtv',
  nmaWebsiteUrl: 'https://thenma.ng/',
};

export interface IntegrationStatus {
  clerkEnabled: boolean;
  clerkPublishableKey: string;
  neonEnabled: boolean;
  r2Enabled: boolean;
  paystackEnabled: boolean;
  paystackPublicKey: string;
}

export interface DbUser {
  id: number;
  clerkUserId: string;
  email: string;
  fullName: string;
  affiliation: string;
  avatarUrl: string;
  isAdmin: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EditorialPost {
  id: number;
  slug: string;
  title: string;
  section: BlogSection;
  subPillar: DialoguePillar | null;
  excerpt: string;
  bodyParagraphs: string[];
  pullQuote: string | null;
  authorName: string;
  authorCredentials: string;
  imageUrl: string | null;
  imageCaption: string | null;
  readingTime: string;
  featured: boolean;
  publishedAt: string;
}

export interface NmaVideo {
  id: number;
  title: string;
  description: string;
  series: string;
  duration: string;
  airedAt: string;
  thumbnailUrl: string | null;
  videoUrl: string;
}

export interface PaymentRecord {
  id: number;
  submissionId: number;
  userId: number;
  reference: string;
  currency: PaymentCurrency;
  amountMinor: number;
  status: 'pending' | 'paid' | 'failed';
  channel: string;
  authorEmail: string;
  paidAt: string | null;
  createdAt: string;
}

export interface JournalSubmission {
  id: number;
  accessionCode: string;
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
  status: SubmissionStatus;
  editorNote: string;
  volume: string;
  issue: string;
  pages: string;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  latestPayment?: PaymentRecord | null;
}

export interface FeeScheduleEntry {
  articleType: ArticleType;
  ngnMinor: number;
  usdMinor: number;
  ngnDisplay: string;
  usdDisplay: string;
}

export const PILLAR_LABELS: Record<DialoguePillar, string> = {
  community_engagement: 'Community Engagement',
  advocacy: 'Advocacy',
  dialogue: 'Dialogue',
  community_mobilization: 'Community Mobilization',
};

export const SECTION_LABELS: Record<BlogSection, string> = {
  dialogue: 'Public Health Dialogue',
  lectures: 'Public Health Lectures',
  health_days: 'Celebration of Public Health Days',
};
