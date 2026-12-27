import crypto from 'crypto';
import type { Request, Response } from 'express';
import type { PaymentCurrency } from '../src/types.ts';
import { FEE_SCHEDULE, getEnvConfig } from './config.ts';
import { getDb } from './db.ts';

export function computeFee(articleType: keyof typeof FEE_SCHEDULE, currency: PaymentCurrency) {
  const entry = FEE_SCHEDULE[articleType];
  if (!entry) return null;
  return {
    currency,
    amountMinor: currency === 'NGN' ? entry.ngnMinor : entry.usdMinor,
    display: currency === 'NGN' ? entry.ngnDisplay : entry.usdDisplay,
  };
}

export async function initializePaystackTransaction(params: {
  submissionId: number;
  userId: number;
  email: string;
  currency: PaymentCurrency;
  articleType: keyof typeof FEE_SCHEDULE;
  accessionCode: string;
}) {
  const fee = computeFee(params.articleType, params.currency);
  if (!fee) {
    throw new Error('Unsupported article type for fee computation.');
  }

  const reference = `EJPHCM-${Date.now()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const db = getDb();
  const payment = await db.createPayment({
    submissionId: params.submissionId,
    userId: params.userId,
    reference,
    currency: fee.currency,
    amountMinor: fee.amountMinor,
    authorEmail: params.email,
  });

  const cfg = getEnvConfig();
  if (!cfg.paystackSecretKey) {
    return {
      mode: 'preview' as const,
      reference: payment.reference,
      currency: fee.currency,
      amountMinor: fee.amountMinor,
      displayAmount: fee.display,
      authorizationUrl: null,
    };
  }

  const callbackUrl = `${cfg.appUrl}/?view=journal&tab=submissions&paystack_ref=${encodeURIComponent(
    payment.reference
  )}`;

  const response = await fetch('https://api.paystack.co/transaction/initialize', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.paystackSecretKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: params.email,
      amount: fee.amountMinor,
      currency: fee.currency,
      reference: payment.reference,
      callback_url: callbackUrl,
      metadata: {
        submissionId: params.submissionId,
        accessionCode: params.accessionCode,
        articleType: params.articleType,
      },
    }),
  });

  const json = (await response.json()) as {
    status?: boolean;
    message?: string;
    data?: { authorization_url?: string; reference?: string };
  };

  if (!response.ok || !json.status || !json.data?.authorization_url) {
    throw new Error(json.message || 'Unable to initialize Paystack checkout.');
  }

  return {
    mode: 'paystack' as const,
    reference: payment.reference,
    currency: fee.currency,
    amountMinor: fee.amountMinor,
    displayAmount: fee.display,
    authorizationUrl: json.data.authorization_url,
  };
}

export async function verifyPaystackTransaction(reference: string) {
  const db = getDb();
  const payment = await db.getPaymentByReference(reference);
  if (!payment) {
    return { ok: false as const, error: 'Payment reference not found.' };
  }

  if (payment.status === 'paid') {
    const submission = await db.getSubmissionById(payment.submissionId);
    return { ok: true as const, payment, submission };
  }

  const cfg = getEnvConfig();
  if (!cfg.paystackSecretKey) {
    return {
      ok: false as const,
      error: 'Payment has not been completed yet.',
    };
  }

  const response = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
    {
      headers: {
        Authorization: `Bearer ${cfg.paystackSecretKey}`,
      },
    }
  );

  const json = (await response.json()) as {
    status?: boolean;
    message?: string;
    data?: {
      status?: string;
      amount?: number;
      currency?: string;
      channel?: string;
    };
  };

  if (!response.ok || !json.status || !json.data) {
    return { ok: false as const, error: json.message || 'Paystack verification failed.' };
  }

  if (json.data.status !== 'success') {
    return { ok: false as const, error: `Transaction status is ${json.data.status || 'incomplete'}.` };
  }

  if (
    Number(json.data.amount) < payment.amountMinor ||
    String(json.data.currency || '').toUpperCase() !== payment.currency
  ) {
    return { ok: false as const, error: 'Verified payment amount or currency mismatch.' };
  }

  const fulfilled = await db.markPaymentPaid(reference, json.data.channel || 'card');
  if (!fulfilled) {
    return { ok: false as const, error: 'Could not update payment status.' };
  }

  return {
    ok: true as const,
    payment: fulfilled.payment,
    submission: fulfilled.submission,
  };
}

export async function handlePaystackWebhook(req: Request, res: Response) {
  const cfg = getEnvConfig();
  if (!cfg.paystackWebhookSecret) {
    return res.status(503).json({ error: 'Paystack webhook secret is not configured.' });
  }

  const signature = req.headers['x-paystack-signature'];
  if (typeof signature !== 'string' || !signature) {
    return res.status(400).json({ error: 'Missing Paystack signature header.' });
  }

  const rawBody = Buffer.isBuffer(req.body)
    ? req.body
    : Buffer.from(typeof req.body === 'string' ? req.body : '');

  const expectedHash = crypto
    .createHmac('sha512', cfg.paystackWebhookSecret)
    .update(rawBody)
    .digest('hex');

  const sigBuf = Buffer.from(signature, 'utf8');
  const expBuf = Buffer.from(expectedHash, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return res.status(400).json({ error: 'Invalid Paystack webhook signature.' });
  }

  // Acknowledge receipt immediately before database processing
  res.sendStatus(200);

  try {
    const event = JSON.parse(rawBody.toString('utf8')) as {
      event?: string;
      data?: {
        reference?: string;
        amount?: number;
        currency?: string;
        channel?: string;
      };
    };

    if (event.event === 'charge.success' && event.data?.reference) {
      const db = getDb();
      const existing = await db.getPaymentByReference(event.data.reference);
      if (
        existing &&
        existing.status !== 'paid' &&
        Number(event.data.amount) >= existing.amountMinor &&
        String(event.data.currency || '').toUpperCase() === existing.currency
      ) {
        await db.markPaymentPaid(event.data.reference, event.data.channel || 'card');
      }
    }
  } catch (err) {
    console.error('Error processing Paystack webhook:', err);
  }
}
