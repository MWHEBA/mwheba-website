import { NextRequest, NextResponse } from 'next/server';
import { getPayload } from 'payload';
import { sql } from '@payloadcms/db-postgres';
import configPromise from '@/payload.config';
import { hasRole } from '@/modules/identity/access/roles';
import { listActiveShippingZones } from '@/modules/orders/services/shippingZones';

export async function GET(request: NextRequest) {
  const payload = await getPayload({ config: configPromise });
  const { user } = await payload.auth({ headers: request.headers });
  if (!hasRole(user, ['super_admin', 'operations'])) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }
  const zones = await listActiveShippingZones(payload);
  return NextResponse.json({ zones });
}

export async function POST(request: NextRequest) {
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

  const code = body.code?.trim().toLowerCase();
  if (!code || !body.nameAr?.trim() || !body.nameEn?.trim()) {
    return NextResponse.json({ error: 'MISSING_ZONE_FIELDS' }, { status: 400 });
  }

  const drizzle = (payload.db as { drizzle?: { execute: (q: unknown) => Promise<{ rows?: unknown[] }> } })?.drizzle;
  if (!drizzle) return NextResponse.json({ error: 'DB_UNAVAILABLE' }, { status: 503 });

  const priority = Number.isInteger(body.priority) ? Number(body.priority) : 100;
  const isActive = body.isActive !== false;
  const regionCodesJson = JSON.stringify(Array.isArray(body.regionCodes) ? body.regionCodes : []);
  const methodsJson = JSON.stringify(Array.isArray(body.methods) ? body.methods : []);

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
