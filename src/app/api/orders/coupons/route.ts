import { NextRequest, NextResponse } from 'next/server';
import { getPayload } from 'payload';
import { sql } from '@payloadcms/db-postgres';
import configPromise from '@/payload.config';
import { hasRole, type UserRole } from '@/modules/identity/access/roles';
import { sameAccountOrigin } from '@/modules/identity/services/customerMail';
import { normalizeCouponCode } from '@/modules/orders/services/couponEngine';

const ALLOWED_COUPON_ROLES: UserRole[] = ['super_admin', 'operations', 'finance', 'marketer'];

export async function GET(request: NextRequest) {
  const payload = await getPayload({ config: configPromise });
  const { user } = await payload.auth({ headers: request.headers });
  if (!hasRole(user, ALLOWED_COUPON_ROLES)) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }
  const drizzle = (payload.db as { drizzle?: { execute: (q: unknown) => Promise<{ rows?: unknown[] }> } })?.drizzle;
  if (!drizzle) return NextResponse.json({ error: 'DB_UNAVAILABLE' }, { status: 503 });

  const res = await drizzle.execute(sql`SELECT * FROM "coupons" ORDER BY "created_at" DESC LIMIT 100;`);
  return NextResponse.json({ coupons: res.rows ?? [] });
}

export async function POST(request: NextRequest) {
  if (!sameAccountOrigin(request)) {
    return NextResponse.json({ error: 'FORBIDDEN_ORIGIN' }, { status: 403 });
  }

  const payload = await getPayload({ config: configPromise });
  const { user } = await payload.auth({ headers: request.headers });
  if (!hasRole(user, ALLOWED_COUPON_ROLES)) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  let body: {
    code?: string;
    isActive?: boolean;
    discountType?: 'fixed' | 'percentage';
    discountValue?: number;
    minSubtotal?: number;
    maxUses?: number | null;
    perCustomerLimit?: number | null;
    startsAt?: string | null;
    expiresAt?: string | null;
    eligibleItemTypes?: Array<'physical' | 'service'> | null;
    eligibleProductIds?: Array<number | string> | null;
    eligibleCategoryIds?: Array<number | string> | null;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'INVALID_BODY' }, { status: 400 });
  }

  const code = typeof body.code === 'string' ? normalizeCouponCode(body.code) : '';
  const discountType = body.discountType;
  const discountValue = Number(body.discountValue);
  if (!code || (discountType !== 'fixed' && discountType !== 'percentage') || !Number.isFinite(discountValue) || discountValue <= 0) {
    return NextResponse.json({ error: 'INVALID_COUPON_DATA' }, { status: 400 });
  }
  if (discountType === 'percentage' && discountValue > 100) {
    return NextResponse.json({ error: 'INVALID_PERCENTAGE_DISCOUNT' }, { status: 400 });
  }

  const minSubtotal = body.minSubtotal === undefined || body.minSubtotal === null ? 0 : Number(body.minSubtotal);
  if (!Number.isFinite(minSubtotal) || minSubtotal < 0) {
    return NextResponse.json({ error: 'INVALID_MIN_SUBTOTAL' }, { status: 400 });
  }

  let maxUses: number | null = null;
  if (body.maxUses !== undefined && body.maxUses !== null) {
    const parsed = Number(body.maxUses);
    if (!Number.isInteger(parsed) || parsed < 1) {
      return NextResponse.json({ error: 'INVALID_MAX_USES' }, { status: 400 });
    }
    maxUses = parsed;
  }

  let perCustomerLimit: number | null = null;
  if (body.perCustomerLimit !== undefined && body.perCustomerLimit !== null) {
    const parsed = Number(body.perCustomerLimit);
    if (!Number.isInteger(parsed) || parsed < 1) {
      return NextResponse.json({ error: 'INVALID_PER_CUSTOMER_LIMIT' }, { status: 400 });
    }
    perCustomerLimit = parsed;
  }

  if (body.eligibleItemTypes !== undefined && body.eligibleItemTypes !== null) {
    if (!Array.isArray(body.eligibleItemTypes) || body.eligibleItemTypes.some((t) => t !== 'physical' && t !== 'service')) {
      return NextResponse.json({ error: 'INVALID_ELIGIBLE_ITEM_TYPES' }, { status: 400 });
    }
  }
  if (body.eligibleProductIds !== undefined && body.eligibleProductIds !== null && !Array.isArray(body.eligibleProductIds)) {
    return NextResponse.json({ error: 'INVALID_ELIGIBLE_PRODUCT_IDS' }, { status: 400 });
  }
  if (body.eligibleCategoryIds !== undefined && body.eligibleCategoryIds !== null && !Array.isArray(body.eligibleCategoryIds)) {
    return NextResponse.json({ error: 'INVALID_ELIGIBLE_CATEGORY_IDS' }, { status: 400 });
  }

  const drizzle = (payload.db as { drizzle?: { execute: (q: unknown) => Promise<{ rows?: unknown[] }> } })?.drizzle;
  if (!drizzle) return NextResponse.json({ error: 'DB_UNAVAILABLE' }, { status: 503 });

  const isActive = body.isActive !== false;
  const eligibleItemTypesJson = body.eligibleItemTypes ? JSON.stringify(body.eligibleItemTypes) : null;
  const eligibleProductIdsJson = body.eligibleProductIds ? JSON.stringify(body.eligibleProductIds) : null;
  const eligibleCategoryIdsJson = body.eligibleCategoryIds ? JSON.stringify(body.eligibleCategoryIds) : null;

  const res = await drizzle.execute(sql`
    INSERT INTO "coupons" (
      "code", "is_active", "discount_type", "discount_value", "min_subtotal",
      "max_uses", "per_customer_limit", "starts_at", "expires_at",
      "eligible_item_types", "eligible_product_ids", "eligible_category_ids"
    )
    VALUES (
      ${code}, ${isActive}, ${discountType}, ${discountValue}, ${minSubtotal},
      ${maxUses}, ${perCustomerLimit}, ${body.startsAt ?? null}, ${body.expiresAt ?? null},
      ${eligibleItemTypesJson}::jsonb, ${eligibleProductIdsJson}::jsonb, ${eligibleCategoryIdsJson}::jsonb
    )
    ON CONFLICT ("code") DO UPDATE SET
      "is_active" = EXCLUDED."is_active",
      "discount_type" = EXCLUDED."discount_type",
      "discount_value" = EXCLUDED."discount_value",
      "min_subtotal" = EXCLUDED."min_subtotal",
      "max_uses" = EXCLUDED."max_uses",
      "per_customer_limit" = EXCLUDED."per_customer_limit",
      "starts_at" = EXCLUDED."starts_at",
      "expires_at" = EXCLUDED."expires_at",
      "eligible_item_types" = EXCLUDED."eligible_item_types",
      "eligible_product_ids" = EXCLUDED."eligible_product_ids",
      "eligible_category_ids" = EXCLUDED."eligible_category_ids",
      "updated_at" = now()
    RETURNING *;
  `);

  return NextResponse.json({ coupon: res.rows?.[0] }, { status: 201 });
}
