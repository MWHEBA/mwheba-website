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
  per_customer_limit: number | null;
  starts_at: string | null;
  expires_at: string | null;
  eligible_item_types: Array<'physical' | 'service'> | null;
  eligible_product_ids: Array<number | string> | null;
  eligible_category_ids: Array<number | string> | null;
}

export type CouponEvaluationIssue =
  | 'COUPON_NOT_FOUND'
  | 'COUPON_INACTIVE'
  | 'COUPON_NOT_STARTED'
  | 'COUPON_EXPIRED'
  | 'COUPON_USAGE_LIMIT_REACHED'
  | 'COUPON_CUSTOMER_LIMIT_REACHED'
  | 'COUPON_MIN_SUBTOTAL_NOT_MET'
  | 'COUPON_NO_ELIGIBLE_ITEMS';

export interface CouponLineInput {
  lineId?: string;
  itemType: 'physical' | 'service';
  lineTotal: number;
  productId?: number | string | null;
  categoryId?: number | string | null;
}

export interface CouponLineAllocation {
  lineId: string;
  discountAmount: number;
  discountPiastres: number;
}

export interface CouponEvaluationResult {
  valid: boolean;
  couponId: number | null;
  code: string;
  discountAmount: number;
  discountPiastres: number;
  lineAllocations: CouponLineAllocation[];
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

/**
 * Deterministically distributes a total minor-unit discount across eligible lines
 * using largest-remainder allocation so summed line discounts exactly equal totalDiscountPiastres.
 */
export function allocateCouponDiscountAcrossLines(
  eligibleLines: Array<{ lineId: string; lineTotalPiastres: number }>,
  totalDiscountPiastres: number
): CouponLineAllocation[] {
  const positiveLines = eligibleLines.filter((l) => l.lineTotalPiastres > 0);
  if (positiveLines.length === 0 || totalDiscountPiastres <= 0) return [];

  const totalEligiblePiastres = positiveLines.reduce((sum, l) => sum + l.lineTotalPiastres, 0);
  const target = Math.min(totalDiscountPiastres, totalEligiblePiastres);
  if (target <= 0) return [];

  const rawAllocations = positiveLines.map((line, index) => {
    const exact = (target * line.lineTotalPiastres) / totalEligiblePiastres;
    const base = Math.min(line.lineTotalPiastres, Math.floor(exact));
    return {
      index,
      lineId: line.lineId,
      lineTotalPiastres: line.lineTotalPiastres,
      piastres: base,
      remainder: exact - Math.floor(exact),
    };
  });

  let remaining = target - rawAllocations.reduce((sum, a) => sum + a.piastres, 0);
  const byRemainder = [...rawAllocations].sort((a, b) =>
    b.remainder !== a.remainder ? b.remainder - a.remainder : a.index - b.index
  );

  for (const item of byRemainder) {
    if (remaining <= 0) break;
    if (item.piastres < item.lineTotalPiastres) {
      item.piastres += 1;
      remaining -= 1;
    }
  }

  return rawAllocations.map((a) => ({
    lineId: a.lineId,
    discountPiastres: a.piastres,
    discountAmount: Math.round(a.piastres) / 100,
  }));
}

function toNumericSet(raw: Array<number | string> | null | undefined): Set<number> | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const nums = raw.map((v) => Number(v)).filter((n) => Number.isInteger(n) && n > 0);
  return nums.length > 0 ? new Set(nums) : null;
}

export async function evaluateCoupon(
  payload: Payload,
  input: {
    code: string;
    lines: CouponLineInput[];
    subtotal: number;
    customerId?: number | null;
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
    lineAllocations: [],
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

  if (coupon.per_customer_limit != null && input.customerId != null && Number(input.customerId) > 0) {
    const custRes = (await drizzle.execute(sql`
      SELECT count(*)::int AS cnt
      FROM "coupon_redemptions"
      WHERE "coupon_id" = ${coupon.id}
        AND "customer_id" = ${Number(input.customerId)}
        AND "status" = 'redeemed';
    `)) as unknown as { rows?: Array<{ cnt: number }> };
    const custUsed = Number(custRes?.rows?.[0]?.cnt ?? 0);
    if (custUsed >= Number(coupon.per_customer_limit)) {
      return fail('COUPON_CUSTOMER_LIMIT_REACHED', coupon.id);
    }
  }

  const eligibleTypes =
    Array.isArray(coupon.eligible_item_types) && coupon.eligible_item_types.length > 0
      ? coupon.eligible_item_types
      : null;
  const eligibleProducts = toNumericSet(coupon.eligible_product_ids);
  const eligibleCategories = toNumericSet(coupon.eligible_category_ids);

  const hasAnyRestriction = Boolean(eligibleTypes || eligibleProducts || eligibleCategories);
  const eligibleLines = hasAnyRestriction
    ? input.lines.filter((line) => {
        if (eligibleTypes && !eligibleTypes.includes(line.itemType)) return false;
        if (eligibleProducts && !eligibleProducts.has(Number(line.productId))) return false;
        if (eligibleCategories && !eligibleCategories.has(Number(line.categoryId))) return false;
        return true;
      })
    : input.lines;

  const eligibleSubtotal = hasAnyRestriction
    ? eligibleLines.reduce((sum, line) => sum + Number(line.lineTotal || 0), 0)
    : input.subtotal;

  if (eligibleLines.length === 0 || eligibleSubtotal <= 0) {
    return fail('COUPON_NO_ELIGIBLE_ITEMS', coupon.id);
  }
  if (eligibleSubtotal < Number(coupon.min_subtotal || 0)) {
    return fail('COUPON_MIN_SUBTOTAL_NOT_MET', coupon.id);
  }

  const { discountAmount, discountPiastres } = computeCouponDiscount(coupon, eligibleSubtotal);
  const lineAllocations = allocateCouponDiscountAcrossLines(
    eligibleLines.map((l, idx) => ({
      lineId: l.lineId || `line-${idx}`,
      lineTotalPiastres: Math.max(0, Math.round(Number(l.lineTotal || 0) * 100)),
    })),
    discountPiastres
  );

  return {
    valid: true,
    couponId: coupon.id,
    code: coupon.code,
    discountAmount,
    discountPiastres,
    lineAllocations,
    issue: null,
  };
}

/**
 * Atomically locks and redeems one coupon use inside the order PostgreSQL transaction.
 * Prevents concurrent oversubscription of max_uses/per_customer_limit and ensures idempotent replay per order_id.
 */
export async function redeemCouponTx(
  tx: { execute: (query: ReturnType<typeof sql>) => Promise<{ rows?: Array<Record<string, unknown>> }> },
  input: {
    couponId: number;
    orderId: number;
    customerId?: number | null;
    discountAmount: number;
    discountPiastres: number;
    lineAllocations?: CouponLineAllocation[];
  }
): Promise<void> {
  const lockedRes = await tx.execute(sql`
    SELECT "id", "is_active", "max_uses", "used_count", "per_customer_limit"
    FROM "coupons"
    WHERE "id" = ${input.couponId}
    FOR UPDATE;
  `);
  const coupon = lockedRes?.rows?.[0] as
    | { id: number; is_active: boolean; max_uses: number | null; used_count: number; per_customer_limit: number | null }
    | undefined;

  if (!coupon || !coupon.is_active) {
    throw new Error('COUPON_INACTIVE');
  }
  if (coupon.max_uses != null && Number(coupon.used_count) >= Number(coupon.max_uses)) {
    throw new Error('COUPON_USAGE_LIMIT_REACHED');
  }

  if (coupon.per_customer_limit != null && input.customerId != null && Number(input.customerId) > 0) {
    const existingForOrder = await tx.execute(sql`
      SELECT "id" FROM "coupon_redemptions"
      WHERE "coupon_id" = ${input.couponId} AND "order_id" = ${input.orderId}
      LIMIT 1;
    `);
    if (!existingForOrder?.rows?.length) {
      const custRes = await tx.execute(sql`
        SELECT count(*)::int AS cnt
        FROM "coupon_redemptions"
        WHERE "coupon_id" = ${input.couponId}
          AND "customer_id" = ${Number(input.customerId)}
          AND "status" = 'redeemed';
      `);
      const custUsed = Number((custRes?.rows?.[0]?.cnt as number | undefined) ?? 0);
      if (custUsed >= Number(coupon.per_customer_limit)) {
        throw new Error('COUPON_CUSTOMER_LIMIT_REACHED');
      }
    }
  }

  const allocationsJson = input.lineAllocations ? JSON.stringify(input.lineAllocations) : null;
  const insertRes = await tx.execute(sql`
    INSERT INTO "coupon_redemptions" (
      "coupon_id", "order_id", "customer_id", "discount_amount", "discount_piastres", "line_allocations", "status", "created_at", "updated_at"
    )
    VALUES (
      ${input.couponId},
      ${input.orderId},
      ${input.customerId != null && Number(input.customerId) > 0 ? Number(input.customerId) : null},
      ${input.discountAmount},
      ${input.discountPiastres},
      ${allocationsJson}::jsonb,
      'redeemed',
      now(),
      now()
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
