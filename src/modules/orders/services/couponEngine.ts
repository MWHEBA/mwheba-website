import { sql } from '@payloadcms/db-postgres';
import type { Payload } from 'payload';

export interface CouponRecord {
  id: number;
  code: string;
  is_active: boolean;
  discount_type: 'fixed' | 'percentage';
  discount_value: string | number;
  currency: string;
  min_subtotal: string | number;
  max_uses: number | null;
  used_count: number;
  starts_at: string | null;
  expires_at: string | null;
  eligible_item_types: Array<'physical' | 'service'> | null;
}

export type CouponEvaluationIssue =
  | 'COUPON_NOT_FOUND'
  | 'COUPON_INACTIVE'
  | 'COUPON_NOT_STARTED'
  | 'COUPON_EXPIRED'
  | 'COUPON_USAGE_LIMIT_REACHED'
  | 'COUPON_MIN_SUBTOTAL_NOT_MET'
  | 'COUPON_NO_ELIGIBLE_ITEMS';

export interface CouponEvaluationResult {
  valid: boolean;
  couponId: number | null;
  code: string;
  discountAmount: number;
  discountPiastres: number;
  issue: CouponEvaluationIssue | null;
}

export function normalizeCouponCode(code: string): string {
  return code.trim().toUpperCase();
}

export function computeCouponDiscount(
  coupon: Pick<CouponRecord, 'discount_type' | 'discount_value'>,
  eligibleSubtotal: number
): { discountAmount: number; discountPiastres: number } {
  const eligiblePiastres = Math.max(0, Math.round(eligibleSubtotal * 100));
  const rawVal = Number(coupon.discount_value);
  if (!Number.isFinite(rawVal) || rawVal <= 0 || eligiblePiastres <= 0) {
    return { discountAmount: 0, discountPiastres: 0 };
  }

  const rawDiscountPiastres =
    coupon.discount_type === 'percentage'
      ? Math.round((eligiblePiastres * Math.min(100, rawVal)) / 100)
      : Math.round(rawVal * 100);

  const cappedPiastres = Math.max(0, Math.min(eligiblePiastres, rawDiscountPiastres));
  return {
    discountAmount: Math.round(cappedPiastres) / 100,
    discountPiastres: cappedPiastres,
  };
}

export async function evaluateCoupon(
  payload: Payload,
  input: {
    code: string;
    lines: Array<{ itemType: 'physical' | 'service'; lineTotal: number }>;
    subtotal: number;
    now?: Date;
  }
): Promise<CouponEvaluationResult> {
  const normalizedCode = normalizeCouponCode(input.code);
  const fail = (issue: CouponEvaluationIssue, couponId: number | null = null): CouponEvaluationResult => ({
    valid: false,
    couponId,
    code: normalizedCode,
    discountAmount: 0,
    discountPiastres: 0,
    issue,
  });

  const drizzle = (payload.db as { drizzle?: { execute: (q: unknown) => Promise<{ rows?: CouponRecord[] }> } })
    ?.drizzle;
  if (!drizzle || !normalizedCode) return fail('COUPON_NOT_FOUND');

  const res = await drizzle.execute(sql`
    SELECT * FROM "coupons" WHERE "code" = ${normalizedCode} LIMIT 1;
  `);
  const coupon = res?.rows?.[0];
  if (!coupon) return fail('COUPON_NOT_FOUND');
  if (!coupon.is_active) return fail('COUPON_INACTIVE', coupon.id);

  const nowMs = (input.now ?? new Date()).getTime();
  if (coupon.starts_at && new Date(coupon.starts_at).getTime() > nowMs) {
    return fail('COUPON_NOT_STARTED', coupon.id);
  }
  if (coupon.expires_at && new Date(coupon.expires_at).getTime() < nowMs) {
    return fail('COUPON_EXPIRED', coupon.id);
  }
  if (coupon.max_uses != null && Number(coupon.used_count) >= Number(coupon.max_uses)) {
    return fail('COUPON_USAGE_LIMIT_REACHED', coupon.id);
  }

  const eligibleTypes =
    Array.isArray(coupon.eligible_item_types) && coupon.eligible_item_types.length > 0
      ? coupon.eligible_item_types
      : null;

  const eligibleSubtotal = eligibleTypes
    ? input.lines
        .filter((line) => eligibleTypes.includes(line.itemType))
        .reduce((sum, line) => sum + Number(line.lineTotal || 0), 0)
    : input.subtotal;

  if (eligibleSubtotal <= 0) {
    return fail('COUPON_NO_ELIGIBLE_ITEMS', coupon.id);
  }
  if (eligibleSubtotal < Number(coupon.min_subtotal || 0)) {
    return fail('COUPON_MIN_SUBTOTAL_NOT_MET', coupon.id);
  }

  const { discountAmount, discountPiastres } = computeCouponDiscount(coupon, eligibleSubtotal);
  return {
    valid: true,
    couponId: coupon.id,
    code: coupon.code,
    discountAmount,
    discountPiastres,
    issue: null,
  };
}

/**
 * Atomically locks and redeems one coupon use inside the order PostgreSQL transaction.
 * Prevents concurrent oversubscription of max_uses and ensures idempotent replay per order_id.
 */
export async function redeemCouponTx(
  tx: { execute: (query: ReturnType<typeof sql>) => Promise<{ rows?: Array<Record<string, unknown>> }> },
  input: {
    couponId: number;
    orderId: number;
    discountAmount: number;
    discountPiastres: number;
  }
): Promise<void> {
  const lockedRes = await tx.execute(sql`
    SELECT "id", "is_active", "max_uses", "used_count"
    FROM "coupons"
    WHERE "id" = ${input.couponId}
    FOR UPDATE;
  `);
  const coupon = lockedRes?.rows?.[0] as
    | { id: number; is_active: boolean; max_uses: number | null; used_count: number }
    | undefined;

  if (!coupon || !coupon.is_active) {
    throw new Error('COUPON_INACTIVE');
  }
  if (coupon.max_uses != null && Number(coupon.used_count) >= Number(coupon.max_uses)) {
    throw new Error('COUPON_USAGE_LIMIT_REACHED');
  }

  const insertRes = await tx.execute(sql`
    INSERT INTO "coupon_redemptions" (
      "coupon_id", "order_id", "discount_amount", "discount_piastres", "status", "created_at", "updated_at"
    )
    VALUES (
      ${input.couponId}, ${input.orderId}, ${input.discountAmount}, ${input.discountPiastres}, 'redeemed', now(), now()
    )
    ON CONFLICT ("coupon_id", "order_id") DO NOTHING
    RETURNING "id";
  `);

  if (Array.isArray(insertRes?.rows) && insertRes.rows.length > 0) {
    await tx.execute(sql`
      UPDATE "coupons"
      SET "used_count" = "used_count" + 1, "updated_at" = now()
      WHERE "id" = ${input.couponId};
    `);
  }
}

/**
 * Releases a redeemed coupon once when an order is cancelled prior to fulfillment.
 */
export async function releaseCouponRedemptionTx(
  tx: { execute: (query: ReturnType<typeof sql>) => Promise<{ rows?: Array<{ id: number; coupon_id: number }> }> },
  orderId: number
): Promise<void> {
  const released = await tx.execute(sql`
    UPDATE "coupon_redemptions"
    SET "status" = 'released', "updated_at" = now()
    WHERE "order_id" = ${orderId} AND "status" = 'redeemed'
    RETURNING "id", "coupon_id";
  `);

  for (const row of released?.rows ?? []) {
    await tx.execute(sql`
      UPDATE "coupons"
      SET "used_count" = GREATEST(0, "used_count" - 1), "updated_at" = now()
      WHERE "id" = ${row.coupon_id};
    `);
  }
}
