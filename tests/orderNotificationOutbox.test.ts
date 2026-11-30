import { describe, it, expect, beforeAll } from 'vitest';
import { getPayload, type Payload } from 'payload';
import { sql } from '@payloadcms/db-postgres';
import configPromise from '@/payload.config';
import {
  buildOrderConfirmationMessageId,
  classifySmtpFailure,
  processPendingOrderNotifications,
  reconcileExpiredOrderNotificationLeases,
} from '@/modules/orders/services/orderNotificationOutbox';

describe('Step 1 / B10: Order Confirmation Notification Outbox & RFC 5321 Policy', () => {
  let payload: Payload;

  beforeAll(async () => {
    payload = await getPayload({ config: configPromise });
  });

  it('classifies 5xx and EAUTH as failed_permanent (never auto-retried)', () => {
    expect(classifySmtpFailure({ responseCode: 550, message: 'User unknown' }).bucket).toBe('failed_permanent');
    expect(classifySmtpFailure({ responseCode: 535, code: 'EAUTH', message: 'Bad credentials' }).bucket).toBe(
      'failed_permanent'
    );
  });

  it('classifies confirmed pre-DATA 4xx and connect/DNS errors as transient_pre_data', () => {
    expect(classifySmtpFailure({ responseCode: 421, command: 'MAIL FROM', message: 'Try later' }).bucket).toBe(
      'transient_pre_data'
    );
    expect(classifySmtpFailure({ code: 'ECONNREFUSED', command: 'CONN', message: 'Refused' }).bucket).toBe(
      'transient_pre_data'
    );
    expect(classifySmtpFailure({ code: 'ENOTFOUND', message: 'DNS failure' }).bucket).toBe('transient_pre_data');
  });

  it('classifies post-DATA timeouts and connection drops as uncertain_delivery (manual review)', () => {
    expect(classifySmtpFailure({ code: 'ETIMEDOUT', command: 'DATA', message: 'Socket timeout' }).bucket).toBe(
      'uncertain_delivery'
    );
    expect(classifySmtpFailure({ code: 'ECONNRESET', command: 'EOM', message: 'Connection reset' }).bucket).toBe(
      'uncertain_delivery'
    );
    expect(classifySmtpFailure({ code: 'EPIPE', message: 'Broken pipe' }).bucket).toBe('uncertain_delivery');
  });

  it('generates deterministic Message-ID per order', () => {
    const id1 = buildOrderConfirmationMessageId(42);
    const id2 = buildOrderConfirmationMessageId(42);
    expect(id1).toBe(id2);
    expect(id1).toMatch(/^<order-42-confirm@.+>$/);
  });

  it('transitions expired sending leases to uncertain_delivery without auto-retry', async () => {
    const drizzle = (payload.db as unknown as { drizzle?: { execute: (q: unknown) => Promise<{ rows?: unknown[] }> } })
      ?.drizzle;
    expect(drizzle).toBeDefined();
    if (!drizzle) return;

    const existingOrder = await payload.find({ collection: 'orders', limit: 1, depth: 0, overrideAccess: true });
    if (existingOrder.docs.length === 0) return;
    const order = existingOrder.docs[0];

    await drizzle.execute(sql`
      INSERT INTO "order_notification_outbox" (
        "order_id", "order_number", "kind", "recipient_email", "locale",
        "message_id", "status", "attempts", "max_attempts", "lease_expires_at"
      ) VALUES (
        ${order.id}, ${order.orderNumber}, 'test_lease_expiry', 'lease-test@example.com', 'ar',
        '<test-lease@mwheba.local>', 'sending', 1, 3, now() - interval '5 minutes'
      )
      ON CONFLICT ("order_id", "kind") DO UPDATE SET
        "status" = 'sending',
        "lease_expires_at" = now() - interval '5 minutes';
    `);

    try {
      const reconciled = await reconcileExpiredOrderNotificationLeases(payload);
      expect(reconciled).toBeGreaterThanOrEqual(1);

      const check = await drizzle.execute(sql`
        SELECT "status", "last_error" FROM "order_notification_outbox"
        WHERE "order_id" = ${order.id} AND "kind" = 'test_lease_expiry'
        LIMIT 1;
      `);
      const row = check.rows?.[0] as { status?: string; last_error?: string } | undefined;
      expect(row?.status).toBe('uncertain_delivery');
      expect(row?.last_error).toBe('LEASE_EXPIRED_UNCERTAIN_SMTP_OUTCOME');
    } finally {
      await drizzle.execute(sql`
        DELETE FROM "order_notification_outbox"
        WHERE "order_id" = ${order.id} AND "kind" = 'test_lease_expiry';
      `);
    }
  });

  it('processes due pending outbox rows via automated batch runner', async () => {
    const drizzle = (payload.db as { drizzle?: { execute: (q: unknown) => Promise<{ rows?: Array<Record<string, unknown>> }> } })
      ?.drizzle;
    expect(drizzle).toBeDefined();
    if (!drizzle) return;

    const orders = await payload.find({ collection: 'orders', limit: 1, depth: 0, overrideAccess: true });
    if (orders.docs.length === 0) return;
    const order = orders.docs[0];

    await drizzle.execute(sql`
      DELETE FROM "order_notification_outbox" WHERE "order_id" = ${order.id};
    `);
    await drizzle.execute(sql`
      INSERT INTO "order_notification_outbox" (
        "order_id", "order_number", "kind", "recipient_email", "message_id", "status", "attempts", "max_attempts"
      )
      VALUES (
        ${order.id}, ${order.orderNumber}, 'order_confirmation', 'batch-test@example.com',
        ${buildOrderConfirmationMessageId(order.id)}, 'pending', 0, 5
      );
    `);

    try {
      const batch = await processPendingOrderNotifications(payload, { limit: 10 });
      expect(batch.processed).toBeGreaterThanOrEqual(1);
      expect(batch.orderIds).toContain(order.id);
    } finally {
      await drizzle.execute(sql`
        DELETE FROM "order_notification_outbox" WHERE "order_id" = ${order.id};
      `);
    }
  });
});
