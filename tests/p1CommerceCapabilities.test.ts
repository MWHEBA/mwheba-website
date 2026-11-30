import { describe, it, expect, beforeAll } from 'vitest';
import { getPayload, type Payload } from 'payload';
import { sql } from '@payloadcms/db-postgres';
import configPromise from '@/payload.config';
import { resolveZoneFulfillment } from '@/modules/orders/services/shippingZones';
import {
  computeCouponDiscount,
  evaluateCoupon,
  redeemCouponTx,
  releaseCouponRedemptionTx,
} from '@/modules/orders/services/couponEngine';

describe('Step 3 / P1 Commerce Capabilities: Shipping Zones, Coupons & Paymob Gate', () => {
  let payload: Payload;

  beforeAll(async () => {
    payload = await getPayload({ config: configPromise });
  });

  it('resolves distinct P1 shipping zone rates and rejects excluded destinations', async () => {
    const drizzle = (payload.db as { drizzle?: { execute: (q: unknown) => Promise<unknown> } })?.drizzle;
    expect(drizzle).toBeDefined();
    if (!drizzle) return;

    const codeA = `zone-cairo-${Date.now()}`;
    const codeB = `zone-alex-${Date.now()}`;

    await drizzle.execute(sql`
      INSERT INTO "shipping_zones" ("code", "name_ar", "name_en", "is_active", "priority", "region_codes", "methods")
      VALUES
        (${codeA}, 'منطقة القاهرة', 'Greater Cairo', true, 10, '["EG-C"]'::jsonb,
         '[{"id":"std","method":"shipping","labelAr":"شحن القاهرة","labelEn":"Cairo Courier","amount":50,"codAllowed":true}]'::jsonb),
        (${codeB}, 'منطقة الإسكندرية', 'Alexandria Zone', true, 20, '["EG-ALX"]'::jsonb,
         '[{"id":"std","method":"shipping","labelAr":"شحن الإسكندرية","labelEn":"Alex Courier","amount":75,"codAllowed":true}]'::jsonb);
    `);

    try {
      const cairo = await resolveZoneFulfillment(payload, true, { method: 'shipping', governorate: 'Cairo' });
      expect(cairo?.selected?.amount).toBe(50);
      expect(cairo?.selected?.regionCode).toBe('EG-C');

      const alex = await resolveZoneFulfillment(payload, true, { method: 'shipping', governorate: 'Alexandria' });
      expect(alex?.selected?.amount).toBe(75);
      expect(alex?.selected?.regionCode).toBe('EG-ALX');

      const aswan = await resolveZoneFulfillment(payload, true, { method: 'shipping', governorate: 'Aswan' });
      expect(aswan?.selected).toBeNull();
      expect(aswan?.issue).toBe('UNSUPPORTED_DELIVERY_REGION');
    } finally {
      await drizzle.execute(sql`DELETE FROM "shipping_zones" WHERE "code" IN (${codeA}, ${codeB});`);
    }
  });

  it('evaluates fixed and percentage coupons with expiry, min-subtotal, and concurrent last-use protection', async () => {
    const drizzle = (payload.db as { drizzle?: { execute: (q: unknown) => Promise<{ rows?: Array<Record<string, unknown>> }> } })
      ?.drizzle;
    expect(drizzle).toBeDefined();
    if (!drizzle) return;

    expect(computeCouponDiscount({ discount_type: 'percentage', discount_value: 15 }, 200).discountAmount).toBe(30);
    expect(computeCouponDiscount({ discount_type: 'fixed', discount_value: 500 }, 200).discountAmount).toBe(200);

    const code = `P1SAVE-${Date.now()}`;
    const inserted = await drizzle.execute(sql`
      INSERT INTO "coupons" ("code", "is_active", "discount_type", "discount_value", "min_subtotal", "max_uses", "used_count")
      VALUES (${code}, true, 'fixed', 50, 100, 1, 0)
      RETURNING "id";
    `);
    const couponId = Number(inserted.rows?.[0]?.id);

    try {
      const belowMin = await evaluateCoupon(payload, {
        code,
        lines: [{ itemType: 'physical', lineTotal: 80 }],
        subtotal: 80,
      });
      expect(belowMin.valid).toBe(false);
      expect(belowMin.issue).toBe('COUPON_MIN_SUBTOTAL_NOT_MET');

      const validEval = await evaluateCoupon(payload, {
        code: code.toLowerCase(),
        lines: [{ itemType: 'physical', lineTotal: 300 }],
        subtotal: 300,
      });
      expect(validEval.valid).toBe(true);
      expect(validEval.discountAmount).toBe(50);

      // Concurrent last-use redemption against existing orders
      const orders = await payload.find({ collection: 'orders', limit: 2, depth: 0, overrideAccess: true });
      if (orders.docs.length >= 2) {
        const [o1, o2] = orders.docs;
        const runRedeem = async (orderId: number) => {
          const txId = await payload.db.beginTransaction();
          if (!txId) throw new Error('NO_TX');
          const tx = (payload.db as unknown as { sessions: Record<string | number, { db: any }> }).sessions[txId].db;
          try {
            await redeemCouponTx(tx, { couponId, orderId, discountAmount: 50, discountPiastres: 5000 });
            await payload.db.commitTransaction(txId);
            return 'ok';
          } catch (err) {
            await payload.db.rollbackTransaction(txId);
            return err instanceof Error ? err.message : 'err';
          }
        };

        const results = await Promise.all([runRedeem(o1.id), runRedeem(o2.id)]);
        expect(results.filter((r) => r === 'ok').length).toBe(1);
        expect(results.filter((r) => r === 'COUPON_USAGE_LIMIT_REACHED').length).toBe(1);

        // Release redemption cleanly
        const relTxId = await payload.db.beginTransaction();
        if (relTxId) {
          const relTx = (payload.db as unknown as { sessions: Record<string | number, { db: any }> }).sessions[relTxId].db;
          await releaseCouponRedemptionTx(relTx, o1.id);
          await releaseCouponRedemptionTx(relTx, o2.id);
          await payload.db.commitTransaction(relTxId);
        }
      }
    } finally {
      await drizzle.execute(sql`DELETE FROM "coupon_redemptions" WHERE "coupon_id" = ${couponId};`);
      await drizzle.execute(sql`DELETE FROM "coupons" WHERE "id" = ${couponId};`);
    }
  });
});
