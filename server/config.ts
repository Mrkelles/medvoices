import crypto from 'crypto';
import type { ArticleType, FeeScheduleEntry, IntegrationStatus } from '../src/types.ts';

// Ephemeral fallback key for preview-mode HMAC session signing when env is unset
const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

export function getEnvConfig() {
  const databaseUrl = (process.env.DATABASE_URL || '').trim();
  const clerkSecretKey = (process.env.CLERK_SECRET_KEY || '').trim();
  const clerkWebhookSecret = (process.env.CLERK_WEBHOOK_SECRET || '').trim();
  const clerkPublishableKey = (process.env.VITE_CLERK_PUBLISHABLE_KEY || '').trim();
  const r2AccountId = (process.env.R2_ACCOUNT_ID || '').trim();
  const r2AccessKeyId = (process.env.R2_ACCESS_KEY_ID || '').trim();
  const r2SecretAccessKey = (process.env.R2_SECRET_ACCESS_KEY || '').trim();
  const r2BucketName = (process.env.R2_BUCKET_NAME || '').trim();
  const r2PublicUrl = (process.env.R2_PUBLIC_URL || '').trim();
  const paystackSecretKey = (process.env.PAYSTACK_SECRET_KEY || '').trim();
  const paystackWebhookSecret = (
    process.env.PAYSTACK_WEBHOOK_SECRET ||
    paystackSecretKey
  ).trim();
  const paystackPublicKey = (process.env.VITE_PAYSTACK_PUBLIC_KEY || '').trim();
  const appUrl = (process.env.APP_URL || 'http://localhost:3000').trim().replace(/\/+$/, '');
  const adminEmails = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  return {
    databaseUrl,
    clerkSecretKey,
    clerkWebhookSecret,
    clerkPublishableKey,
    r2AccountId,
    r2AccessKeyId,
    r2SecretAccessKey,
    r2BucketName,
    r2PublicUrl,
    paystackSecretKey,
    paystackWebhookSecret,
    paystackPublicKey,
    appUrl,
    adminEmails,
    sessionSecret: clerkSecretKey || EPHEMERAL_SESSION_SECRET,
  };
}

export function getIntegrationStatus(): IntegrationStatus {
  const cfg = getEnvConfig();
  return {
    clerkEnabled: Boolean(cfg.clerkSecretKey && cfg.clerkPublishableKey),
    clerkPublishableKey: cfg.clerkPublishableKey,
    neonEnabled: Boolean(cfg.databaseUrl),
    r2Enabled: Boolean(
      cfg.r2AccountId && cfg.r2AccessKeyId && cfg.r2SecretAccessKey && cfg.r2BucketName
    ),
    paystackEnabled: Boolean(cfg.paystackSecretKey),
    paystackPublicKey: cfg.paystackPublicKey,
  };
}

export const FEE_SCHEDULE: Record<ArticleType, FeeScheduleEntry> = {
  'Original Research': {
    articleType: 'Original Research',
    ngnMinor: 3500000, // NGN 35,000
    usdMinor: 2500, // USD 25.00
    ngnDisplay: '₦35,000',
    usdDisplay: '$25',
  },
  Review: {
    articleType: 'Review',
    ngnMinor: 3000000, // NGN 30,000
    usdMinor: 2200, // USD 22.00
    ngnDisplay: '₦30,000',
    usdDisplay: '$22',
  },
  'Field Report': {
    articleType: 'Field Report',
    ngnMinor: 2000000, // NGN 20,000
    usdMinor: 1500, // USD 15.00
    ngnDisplay: '₦20,000',
    usdDisplay: '$15',
  },
  Commentary: {
    articleType: 'Commentary',
    ngnMinor: 2000000, // NGN 20,000
    usdMinor: 1500, // USD 15.00
    ngnDisplay: '₦20,000',
    usdDisplay: '$15',
  },
};
