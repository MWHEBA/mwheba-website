import { sql } from '@payloadcms/db-postgres';
import type { Payload } from 'payload';
import { buildOrderConfirmationEmail } from '@/shared/lib/emailTemplates';
import { logger } from '@/shared/lib/logger';
import { customerSiteOrigin, hasTransactionalEmail } from '@/modules/identity/services/customerMail';
import { getMerchantProfile } from '@/modules/identity/services/merchantProfile';

export type OrderNotificationStatus =
  | 'pending'
  | 'sending'
  | 'sent'
  | 'failed_permanent'
  | 'uncertain_delivery'
  | 'skipped_review_mode';

export type SmtpFailureBucket = 'transient_pre_data' | 'failed_permanent' | 'uncertain_delivery';

export interface OutboxRow {
  id: number;
  order_id: number;
  order_number: string;
  kind: string;
  recipient_email: string;
  locale: string;
  message_id: string;
  status: OrderNotificationStatus;
  attempts: number;
  max_attempts: number;
  lease_expires_at: string | null;
  next_retry_at: string | null;
  last_error: string | null;
  smtp_response: string | null;
  sent_at: string | null;
}

const PRE_DATA_COMMANDS = new Set(['CONN', 'EHLO', 'HELO', 'STARTTLS', 'AUTH', 'MAIL FROM', 'RCPT TO']);
const AMBIGUOUS_NETWORK_CODES = new Set(['ETIMEDOUT', 'ECONNRESET', 'EPIPE', 'ESOCKET', 'ECONNABORTED']);
const PRE_DATA_CONNECT_CODES = new Set(['ENOTFOUND', 'EAI_AGAIN', 'ECONNREFUSED', 'EHOSTUNREACH', 'ENETUNREACH']);

function resolveMessageIdHost(): string {
  const origin = customerSiteOrigin();
  if (origin) {
    try {
      return new URL(origin).hostname;
    } catch {
      // Fallback below
    }
  }
  return 'mwheba.local';
}

export function buildOrderConfirmationMessageId(orderId: number | string): string {
  return `<order-${orderId}-confirm@${resolveMessageIdHost()}>`;
}

/**
 * Classifies SMTP failures per RFC 5321 §4.2.1 and §4.5.3.2.6:
 * - transient_pre_data: ONLY confirmed pre-DATA connect/TLS failures or explicit 4xx before DATA.
 * - failed_permanent: explicit 5xx permanent rejections or auth/config errors (no auto-retry).
 * - uncertain_delivery: any connection drop, timeout, or ambiguous error during/after DATA (no auto-retry).
 */
export function classifySmtpFailure(error: unknown): {
  bucket: SmtpFailureBucket;
  reason: string;
} {
  const err = (error ?? {}) as {
    code?: string;
    command?: string;
    responseCode?: number;
    response?: string;
    message?: string;
  };
  const code = typeof err.code === 'string' ? err.code.toUpperCase() : '';
  const command = typeof err.command === 'string' ? err.command.toUpperCase() : '';
  const responseCode = typeof err.responseCode === 'number' ? err.responseCode : undefined;
  const message = typeof err.message === 'string' ? err.message : String(error ?? 'UNKNOWN_SMTP_ERROR');

  // 1. Explicit 5xx is always a permanent rejection (RFC 5321 §4.2.1) — never auto-retry
  if (responseCode !== undefined && responseCode >= 500 && responseCode < 600) {
    return { bucket: 'failed_permanent', reason: `SMTP_${responseCode}: ${message}` };
  }
  if (code === 'EAUTH') {
    return { bucket: 'failed_permanent', reason: `SMTP_AUTH_FAILED: ${message}` };
  }

  // 2. Any ambiguous drop/timeout during or after DATA (RFC 5321 §4.5.3.2.6) -> manual review
  if (
    command === 'DATA' ||
    command === 'EOM' ||
    (AMBIGUOUS_NETWORK_CODES.has(code) && !PRE_DATA_COMMANDS.has(command))
  ) {
    return {
      bucket: 'uncertain_delivery',
      reason: `AMBIGUOUS_POST_DATA_${code || command || 'DROP'}: ${message}`,
    };
  }

  // 3. Explicit transient 4xx before DATA termination -> safe to auto-retry
  if (responseCode !== undefined && responseCode >= 400 && responseCode < 500) {
    return { bucket: 'transient_pre_data', reason: `SMTP_${responseCode}: ${message}` };
  }

  // 4. Confirmed pre-DATA connection/DNS/TLS errors -> safe to auto-retry
  if (PRE_DATA_CONNECT_CODES.has(code) || PRE_DATA_COMMANDS.has(command)) {
    return { bucket: 'transient_pre_data', reason: `PRE_DATA_${code || command}: ${message}` };
  }

  // Default fail-safe: ambiguous unknown error -> manual review rather than risking duplicates
  return { bucket: 'uncertain_delivery', reason: `AMBIGUOUS_SMTP_ERROR: ${message}` };
}

/**
 * Atomically inserts a pending order-confirmation notification row inside the
 * active order creation PostgreSQL transaction.
 */
export async function enqueueOrderConfirmationTx(
  tx: { execute: (query: ReturnType<typeof sql>) => Promise<unknown> },
  input: {
    orderId: number;
    orderNumber: string;
    recipientEmail: string;
    locale?: string;
  }
): Promise<void> {
  const messageId = buildOrderConfirmationMessageId(input.orderId);
  const locale = input.locale === 'en' ? 'en' : 'ar';

  await tx.execute(sql`
    INSERT INTO "order_notification_outbox" (
      "order_id",
      "order_number",
      "kind",
      "recipient_email",
      "locale",
      "message_id",
      "status",
      "attempts",
      "max_attempts",
      "created_at",
      "updated_at"
    )
    VALUES (
      ${input.orderId},
      ${input.orderNumber},
      'order_confirmation',
      ${input.recipientEmail},
      ${locale},
      ${messageId},
      'pending',
      0,
      3,
      now(),
      now()
    )
    ON CONFLICT ("order_id", "kind") DO NOTHING;
  `);
}

/**
 * Transitions expired 'sending' leases to 'uncertain_delivery' so crashed workers
 * after potential SMTP 250 OK acceptance never trigger duplicate auto-retries.
 */
export async function reconcileExpiredOrderNotificationLeases(payload: Payload): Promise<number> {
  const drizzle = (payload.db as { drizzle?: { execute: (q: unknown) => Promise<{ rowCount?: number; rows?: unknown[] }> } })?.drizzle;
  if (!drizzle) return 0;

  const res = await drizzle.execute(sql`
    UPDATE "order_notification_outbox"
    SET
      "status" = 'uncertain_delivery',
      "lease_expires_at" = NULL,
      "last_error" = 'LEASE_EXPIRED_UNCERTAIN_SMTP_OUTCOME',
      "updated_at" = now()
    WHERE "status" = 'sending'
      AND "lease_expires_at" IS NOT NULL
      AND "lease_expires_at" < now()
    RETURNING "id";
  `);

  return Array.isArray(res?.rows) ? res.rows.length : Number(res?.rowCount ?? 0);
}

export async function dispatchOrderConfirmation(
  payload: Payload,
  orderId: number,
  options: { manualResend?: boolean } = {}
): Promise<{ status: OrderNotificationStatus; error?: string }> {
  const drizzle = (payload.db as { drizzle?: { execute: (q: unknown) => Promise<{ rows?: OutboxRow[] }> } })?.drizzle;
  if (!drizzle) {
    return { status: 'failed_permanent', error: 'DATABASE_UNAVAILABLE' };
  }

  await reconcileExpiredOrderNotificationLeases(payload);

  // Check if live SMTP dispatch is enabled
  let liveSmtp = false;
  let bankDetails:
    | { bankName: string; accountHolder: string; accountNumber: string; iban: string }
    | undefined;
  try {
    const settings = (await payload.findGlobal({ slug: 'commerce-settings' as never })) as Record<string, unknown> | null;
    liveSmtp = settings?.emailDispatchMode === 'live_smtp' && hasTransactionalEmail(payload);
    if (settings?.bankDetailsStatus === 'active') {
      bankDetails = {
        bankName: String(settings.bankName || ''),
        accountHolder: String(settings.bankAccountHolder || ''),
        accountNumber: String(settings.bankAccountNumber || ''),
        iban: String(settings.bankIban || ''),
      };
    }
  } catch {
    liveSmtp = false;
  }

  if (!liveSmtp) {
    await drizzle.execute(sql`
      UPDATE "order_notification_outbox"
      SET "status" = 'skipped_review_mode', "updated_at" = now()
      WHERE "order_id" = ${orderId}
        AND "kind" = 'order_confirmation'
        AND "status" = 'pending';
    `);
    return { status: 'skipped_review_mode' };
  }

  const claimRes = options.manualResend
    ? await drizzle.execute(sql`
        UPDATE "order_notification_outbox"
        SET
          "status" = 'sending',
          "lease_expires_at" = now() + interval '60 seconds',
          "attempts" = "attempts" + 1,
          "updated_at" = now()
        WHERE "order_id" = ${orderId}
          AND "kind" = 'order_confirmation'
          AND "status" IN ('pending', 'failed_permanent', 'uncertain_delivery', 'skipped_review_mode')
        RETURNING *;
      `)
    : await drizzle.execute(sql`
        UPDATE "order_notification_outbox"
        SET
          "status" = 'sending',
          "lease_expires_at" = now() + interval '60 seconds',
          "attempts" = "attempts" + 1,
          "updated_at" = now()
        WHERE "order_id" = ${orderId}
          AND "kind" = 'order_confirmation'
          AND "status" = 'pending'
          AND ("next_retry_at" IS NULL OR "next_retry_at" <= now())
        RETURNING *;
      `);

  const row = claimRes?.rows?.[0];
  if (!row) {
    const existingRes = await drizzle.execute(sql`
      SELECT "status", "last_error" FROM "order_notification_outbox"
      WHERE "order_id" = ${orderId} AND "kind" = 'order_confirmation'
      LIMIT 1;
    `);
    const existing = existingRes?.rows?.[0];
    return {
      status: existing?.status ?? 'pending',
      error: existing?.last_error ?? undefined,
    };
  }

  try {
    const orderDoc = await payload.findByID({
      collection: 'orders',
      id: orderId,
      depth: 0,
      overrideAccess: true,
    });
    const items = Array.isArray(orderDoc.items) ? orderDoc.items : [];
    const hasPhysicalItems = items.some((item) => item.fulfillmentType === 'physical');
    const hasServices = items.some((item) => item.fulfillmentType === 'service');
    const profile = await getMerchantProfile(payload);
    const email = buildOrderConfirmationEmail({
      orderNumber: row.order_number,
      customerName: String(orderDoc.contactPerson || orderDoc.companyName || row.recipient_email),
      totalEgp: Number(orderDoc.amount || 0),
      paymentMethod: String(orderDoc.paymentMethod || 'cash_on_delivery'),
      hasPhysicalItems,
      hasServices,
      bankDetails,
      brandName: profile.storeNameAr,
    });

    await payload.sendEmail({
      to: row.recipient_email,
      subject: email.subject,
      html: email.html,
      text: email.text,
      headers: {
        'Message-ID': row.message_id,
      },
    });

    await drizzle.execute(sql`
      UPDATE "order_notification_outbox"
      SET
        "status" = 'sent',
        "lease_expires_at" = NULL,
        "next_retry_at" = NULL,
        "last_error" = NULL,
        "smtp_response" = '250 OK',
        "sent_at" = now(),
        "updated_at" = now()
      WHERE "id" = ${row.id};
    `);

    return { status: 'sent' };
  } catch (err) {
    const classified = classifySmtpFailure(err);

    if (classified.bucket === 'transient_pre_data' && row.attempts < row.max_attempts) {
      const backoffSeconds = 60 * Math.pow(2, Math.max(0, row.attempts - 1));
      await drizzle.execute(sql`
        UPDATE "order_notification_outbox"
        SET
          "status" = 'pending',
          "lease_expires_at" = NULL,
          "next_retry_at" = now() + make_interval(secs => ${backoffSeconds}),
          "last_error" = ${classified.reason},
          "updated_at" = now()
        WHERE "id" = ${row.id};
      `);
      logger.warn('Order confirmation email scheduled for transient retry', {
        orderId,
        attempts: row.attempts,
        backoffSeconds,
        reason: classified.reason,
      });
      return { status: 'pending', error: classified.reason };
    }

    const terminalStatus: OrderNotificationStatus =
      classified.bucket === 'uncertain_delivery' ? 'uncertain_delivery' : 'failed_permanent';

    await drizzle.execute(sql`
      UPDATE "order_notification_outbox"
      SET
        "status" = ${terminalStatus},
        "lease_expires_at" = NULL,
        "next_retry_at" = NULL,
        "last_error" = ${classified.reason},
        "updated_at" = now()
      WHERE "id" = ${row.id};
    `);

    logger.error('Order confirmation email requires operator attention', {
      orderId,
      status: terminalStatus,
      reason: classified.reason,
    });
    return { status: terminalStatus, error: classified.reason };
  }
}

export async function listOrderNotificationsNeedingAttention(payload: Payload): Promise<OutboxRow[]> {
  const drizzle = (payload.db as { drizzle?: { execute: (q: unknown) => Promise<{ rows?: OutboxRow[] }> } })?.drizzle;
  if (!drizzle) return [];

  await reconcileExpiredOrderNotificationLeases(payload);

  const res = await drizzle.execute(sql`
    SELECT * FROM "order_notification_outbox"
    WHERE "status" IN ('pending', 'failed_permanent', 'uncertain_delivery')
    ORDER BY "created_at" DESC
    LIMIT 100;
  `);

  return Array.isArray(res?.rows) ? res.rows : [];
}

export interface NotificationBatchResult {
  processed: number;
  sent: number;
  pending: number;
  failedPermanent: number;
  uncertainDelivery: number;
  orderIds: number[];
}

/**
 * Automated batch worker for order notification retries.
 * Reclaims expired sending leases, then dispatches due pending rows in FIFO order.
 */
export async function processPendingOrderNotifications(
  payload: Payload,
  options: { limit?: number } = {}
): Promise<NotificationBatchResult> {
  const summary: NotificationBatchResult = {
    processed: 0,
    sent: 0,
    pending: 0,
    failedPermanent: 0,
    uncertainDelivery: 0,
    orderIds: [],
  };
  const drizzle = (payload.db as { drizzle?: { execute: (q: unknown) => Promise<{ rows?: OutboxRow[] }> } })?.drizzle;
  if (!drizzle) return summary;

  await reconcileExpiredOrderNotificationLeases(payload);

  const safeLimit = Math.min(100, Math.max(1, Math.trunc(options.limit ?? 25)));
  const dueRes = await drizzle.execute(sql`
    SELECT "order_id"
    FROM "order_notification_outbox"
    WHERE "status" = 'pending'
      AND ("next_retry_at" IS NULL OR "next_retry_at" <= now())
    ORDER BY "created_at" ASC
    LIMIT ${safeLimit};
  `);

  const rows = Array.isArray(dueRes?.rows) ? dueRes.rows : [];
  for (const row of rows) {
    const orderId = Number(row.order_id);
    if (!Number.isInteger(orderId) || orderId <= 0) continue;
    const res = await dispatchOrderConfirmation(payload, orderId);
    summary.processed += 1;
    summary.orderIds.push(orderId);
    if (res.status === 'sent') summary.sent += 1;
    else if (res.status === 'pending') summary.pending += 1;
    else if (res.status === 'failed_permanent') summary.failedPermanent += 1;
    else if (res.status === 'uncertain_delivery') summary.uncertainDelivery += 1;
  }

  return summary;
}
