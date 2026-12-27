import { createClerkClient, verifyToken, type WebhookEvent } from '@clerk/backend';
import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { Webhook } from 'svix';
import type { DbUser } from '../src/types.ts';
import { getEnvConfig } from './config.ts';
import { getDb } from './db.ts';

export interface AuthenticatedRequest extends Request {
  authUser?: DbUser;
}

interface PreviewTokenPayload {
  clerkUserId: string;
  email: string;
  fullName: string;
  affiliation: string;
  isAdmin: boolean;
  exp: number;
}

export function signPreviewToken(payload: Omit<PreviewTokenPayload, 'exp'>): string {
  const { sessionSecret } = getEnvConfig();
  const fullPayload: PreviewTokenPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', sessionSecret).update(encoded).digest('base64url');
  return `preview.${encoded}.${sig}`;
}

function verifyPreviewToken(token: string): PreviewTokenPayload | null {
  if (!token.startsWith('preview.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, encoded, sig] = parts;
  const { sessionSecret } = getEnvConfig();
  const expected = crypto.createHmac('sha256', sessionSecret).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as PreviewTokenPayload;
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function resolveAuthUser(req: Request): Promise<DbUser | null> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;

  const cfg = getEnvConfig();
  const db = getDb();

  // Live Clerk mode when CLERK_SECRET_KEY is configured
  if (cfg.clerkSecretKey) {
    try {
      const payload = await verifyToken(token, { secretKey: cfg.clerkSecretKey });
      const clerkUserId = payload.sub;
      if (!clerkUserId) return null;

      let existing = await db.getUserByClerkId(clerkUserId);
      const clerkClient = createClerkClient({ secretKey: cfg.clerkSecretKey });
      const clerkUser = await clerkClient.users.getUser(clerkUserId);

      const primaryEmail =
        clerkUser.emailAddresses.find((e) => e.id === clerkUser.primaryEmailAddressId)
          ?.emailAddress ||
        clerkUser.emailAddresses[0]?.emailAddress ||
        '';

      const fullName =
        [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ').trim() ||
        clerkUser.username ||
        primaryEmail.split('@')[0] ||
        'EJPHCM Author';

      // Admin created in Clerk Dashboard: recognized via publicMetadata.role === 'admin',
      // ADMIN_EMAILS env list, or existing DB is_admin flag (no Clerk Pro Organization Roles needed)
      const metaRole = (clerkUser.publicMetadata as Record<string, unknown> | undefined)?.role;
      const isAdmin =
        metaRole === 'admin' ||
        cfg.adminEmails.includes(primaryEmail.toLowerCase()) ||
        Boolean(existing?.isAdmin);

      existing = await db.upsertUser({
        clerkUserId,
        email: primaryEmail,
        fullName,
        avatarUrl: clerkUser.imageUrl || '',
        isAdmin,
      });

      return existing;
    } catch {
      return null;
    }
  }

  // Preview mode fallback (only active when CLERK_SECRET_KEY is unset)
  const preview = verifyPreviewToken(token);
  if (!preview) return null;
  const user = await db.upsertUser({
    clerkUserId: preview.clerkUserId,
    email: preview.email,
    fullName: preview.fullName,
    affiliation: preview.affiliation,
    isAdmin: preview.isAdmin,
  });
  return user;
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  const user = await resolveAuthUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Authentication required. Please click Become An Author to sign in.' });
  }
  req.authUser = user;
  next();
}

export async function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  const user = await resolveAuthUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  if (!user.isAdmin) {
    return res.status(403).json({ error: 'Editorial admin access required.' });
  }
  req.authUser = user;
  next();
}

export async function handleClerkWebhook(req: Request, res: Response) {
  const cfg = getEnvConfig();
  if (!cfg.clerkWebhookSecret) {
    return res.status(503).json({ error: 'CLERK_WEBHOOK_SECRET is not configured on the server.' });
  }

  const svixId = req.headers['svix-id'];
  const svixTimestamp = req.headers['svix-timestamp'];
  const svixSignature = req.headers['svix-signature'];

  if (
    typeof svixId !== 'string' ||
    typeof svixTimestamp !== 'string' ||
    typeof svixSignature !== 'string'
  ) {
    return res.status(400).json({ error: 'Missing Svix webhook verification headers.' });
  }

  const rawBody = Buffer.isBuffer(req.body)
    ? req.body.toString('utf8')
    : typeof req.body === 'string'
      ? req.body
      : '';

  let evt: WebhookEvent;
  try {
    const wh = new Webhook(cfg.clerkWebhookSecret);
    wh.verify(rawBody, {
      'svix-id': svixId,
      'svix-timestamp': svixTimestamp,
      'svix-signature': svixSignature,
    });
    evt = JSON.parse(rawBody) as WebhookEvent;
  } catch {
    return res.status(400).json({ error: 'Invalid Clerk webhook signature.' });
  }

  const db = getDb();

  if (evt.type === 'user.created' || evt.type === 'user.updated') {
    const data = evt.data;
    const primaryEmail =
      data.email_addresses?.find((e) => e.id === data.primary_email_address_id)
        ?.email_address ||
      data.email_addresses?.[0]?.email_address ||
      '';
    const fullName =
      [data.first_name, data.last_name].filter(Boolean).join(' ').trim() ||
      data.username ||
      primaryEmail.split('@')[0] ||
      'EJPHCM Author';
    const metaRole = (data.public_metadata as Record<string, unknown> | undefined)?.role;
    const isAdmin =
      metaRole === 'admin' || cfg.adminEmails.includes(primaryEmail.toLowerCase());

    await db.upsertUser({
      clerkUserId: data.id,
      email: primaryEmail,
      fullName,
      avatarUrl: data.image_url || '',
      isAdmin,
    });
  } else if (evt.type === 'user.deleted' && evt.data.id) {
    await db.deleteUserByClerkId(evt.data.id);
  }

  return res.status(200).json({ received: true });
}
