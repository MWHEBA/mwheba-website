import { NextRequest, NextResponse } from 'next/server';
import { getPayload } from 'payload';
import { sql } from '@payloadcms/db-postgres';
import configPromise from '@/payload.config';
import { hasRole } from '@/modules/identity/access/roles';
import { normalizeCouponCode } from '@/modules/orders/services/couponEngine';

export async function GET(request: NextRequest) {
  const payload = await getPayload({ config: configPromise });
  const { user } = await payload.auth({ headers: request.headers });
  if (!hasRole(user, ['super_admin', 'marketer', 'finance'])) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }
  const drizzle = (payload.db as { drizzle?: { execute: (q: unknown) => Promise<{ rows?: unknown[] }> } })?.drizzle;
  if (!drizzle) return NextResponse.json({ error: 'DB_UNAVAILABLE' }, { status: 503 });

  const res = await drizzle.execute(sql`SELECT * FROM "coupons" ORDER BY "created_at" DESC LIMIT 100;`);
  return NextResponse.json({ coupons: res.rows ?? [] });
}

export async function POST(request: NextRequest) {
  const payload = await getPayload({ config: configPromise });
  const { user } = await payload.auth({ headers: request.headers });
  if (!hasRole(user, ['super_admin', 'marketer', 'finance'])) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  let body: {
    code?: string;
    isActive?: boolean;
    discountType?: 'fixed' | 'percentage';
    discountValue?: number;
    minSubtotal?: number;
    maxUses?: number | null;
    startsAt?: string | null;
    expiresAt?: string | null;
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

  const drizzle = (payload.db as { drizzle?: { execute: (q: unknown) => Promise<{ rows?: unknown[] }> } })?.drizzle;
  if (!drizzle) return NextResponse.json({ error: 'DB_UNAVAILABLE' }, { status: 503 });

  const isActive = body.isActive !== false;
  const minSubtotal = Number.isFinite(Number(body.minSubtotal)) ? Number(body.minSubtotal) : 0;
  const maxUses = body.maxUses != null ? Number(body.maxUses) : null;

  const res = await drizzle.execute(sql`
    INSERT INTO "coupons" ("code", "is_active", "discount_type", "discount_value", "min_subtotal", "max_uses", "starts_at", "expires_at")
    VALUES (${code}, ${isActive}, ${discountType}, ${discountValue}, ${minSubtotal}, ${maxUses}, ${body.startsAt ?? null}, ${body.expiresAt ?? null})
    ON CONFLICT ("code") DO UPDATE SET
      "is_active" = EXCLUDED."is_active",
      "discount_type" = EXCLUDED."discount_type",
      "discount_value" = EXCLUDED."discount_value",
      "min_subtotal" = EXCLUDED."min_subtotal",
      "max_uses" = EXCLUDED."max_uses",
      "starts_at" = EXCLUDED."starts_at",
      "expires_at" = EXCLUDED."expires_at",
      "updated_at" = now()
    RETURNING *;
  `);

  return NextResponse.json({ coupon: res.rows?.[0] }, { status: 201 });
}
