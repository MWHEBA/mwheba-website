import { NextRequest, NextResponse } from 'next/server';
import { getPayload } from 'payload';
import { sql } from '@payloadcms/db-postgres';
import configPromise from '@/payload.config';
import { hasRole } from '@/modules/identity/access/roles';
import { sameAccountOrigin } from '@/modules/identity/services/customerMail';
import { fulfillmentRegions } from '@/modules/orders/logic/fulfillmentRegions';
import { listActiveShippingZones } from '@/modules/orders/services/shippingZones';

const VALID_REGION_CODES = new Set<string>(fulfillmentRegions.map((r) => r.code));

export async function GET(request: NextRequest) {
  const payload = await getPayload({ config: configPromise });
  const { user } = await payload.auth({ headers: request.headers });
  if (!hasRole(user, ['super_admin', 'operations', 'finance'])) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }
  const zones = await listActiveShippingZones(payload);
  return NextResponse.json({ zones });
}

export async function POST(request: NextRequest) {
  if (!sameAccountOrigin(request)) {
    return NextResponse.json({ error: 'FORBIDDEN_ORIGIN' }, { status: 403 });
  }

  const payload = await getPayload({ config: configPromise });
  const { user } = await payload.auth({ headers: request.headers });
  if (!hasRole(user, ['super_admin', 'operations'])) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  let body: {
    code?: string;
    nameAr?: string;
    nameEn?: string;
    isActive?: boolean;
    priority?: number;
    regionCodes?: string[];
    methods?: unknown[];
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'INVALID_BODY' }, { status: 400 });
  }

  const code = typeof body.code === 'string' ? body.code.trim().toLowerCase() : '';
  if (!/^[a-z0-9_-]{2,64}$/.test(code) || !body.nameAr?.trim() || !body.nameEn?.trim()) {
    return NextResponse.json({ error: 'MISSING_OR_INVALID_ZONE_FIELDS' }, { status: 400 });
  }

  if (!Array.isArray(body.regionCodes) || body.regionCodes.length === 0) {
    return NextResponse.json({ error: 'INVALID_REGION_CODES' }, { status: 400 });
  }
  for (const regionCode of body.regionCodes) {
    if (typeof regionCode !== 'string' || !VALID_REGION_CODES.has(regionCode)) {
      return NextResponse.json({ error: 'INVALID_REGION_CODES' }, { status: 400 });
    }
  }

  if (!Array.isArray(body.methods) || body.methods.length === 0) {
    return NextResponse.json({ error: 'INVALID_ZONE_METHODS' }, { status: 400 });
  }
  for (const rawMethod of body.methods) {
    if (!rawMethod || typeof rawMethod !== 'object') {
      return NextResponse.json({ error: 'INVALID_ZONE_METHODS' }, { status: 400 });
    }
    const m = rawMethod as Record<string, unknown>;
    if (typeof m.id !== 'string' || !m.id.trim()) {
      return NextResponse.json({ error: 'INVALID_ZONE_METHODS' }, { status: 400 });
    }
    if (m.method !== 'shipping' && m.method !== 'pickup') {
      return NextResponse.json({ error: 'INVALID_ZONE_METHODS' }, { status: 400 });
    }
    if (typeof m.labelAr !== 'string' || !m.labelAr.trim() || typeof m.labelEn !== 'string' || !m.labelEn.trim()) {
      return NextResponse.json({ error: 'INVALID_ZONE_METHODS' }, { status: 400 });
    }
    if (typeof m.amount !== 'number' || !Number.isFinite(m.amount) || m.amount < 0) {
      return NextResponse.json({ error: 'INVALID_ZONE_METHODS' }, { status: 400 });
    }
    if (typeof m.codAllowed !== 'boolean') {
      return NextResponse.json({ error: 'INVALID_ZONE_METHODS' }, { status: 400 });
    }
  }

  const drizzle = (payload.db as { drizzle?: { execute: (q: unknown) => Promise<{ rows?: unknown[] }> } })?.drizzle;
  if (!drizzle) return NextResponse.json({ error: 'DB_UNAVAILABLE' }, { status: 503 });

  const priority = Number.isInteger(body.priority) ? Number(body.priority) : 100;
  const isActive = body.isActive !== false;
  const regionCodesJson = JSON.stringify(body.regionCodes);
  const methodsJson = JSON.stringify(body.methods);

  const res = await drizzle.execute(sql`
    INSERT INTO "shipping_zones" ("code", "name_ar", "name_en", "is_active", "priority", "region_codes", "methods")
    VALUES (${code}, ${body.nameAr.trim()}, ${body.nameEn.trim()}, ${isActive}, ${priority}, ${regionCodesJson}::jsonb, ${methodsJson}::jsonb)
    ON CONFLICT ("code") DO UPDATE SET
      "name_ar" = EXCLUDED."name_ar",
      "name_en" = EXCLUDED."name_en",
      "is_active" = EXCLUDED."is_active",
      "priority" = EXCLUDED."priority",
      "region_codes" = EXCLUDED."region_codes",
      "methods" = EXCLUDED."methods",
      "updated_at" = now()
    RETURNING *;
  `);

  return NextResponse.json({ zone: res.rows?.[0] }, { status: 201 });
}
