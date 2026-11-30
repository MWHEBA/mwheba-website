import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { getPayload, type Payload } from 'payload';
import configPromise from '@/payload.config';
import { isAuthorizedCronRequest } from '@/shared/lib/cronAuth';
import { POST as postCoupons } from '@/app/api/orders/coupons/route';
import { POST as postShippingZones } from '@/app/api/orders/shipping-zones/route';

function walkFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(full));
    } else if (entry.isFile()) {
      files.push(full);
    }
  }
  return files;
}

describe('Re-Review Audit Round 3 Fixes', () => {
  let payload: Payload;

  beforeAll(async () => {
    payload = await getPayload({ config: configPromise });
  });

  it('removes all undefined var(--text-inverse) usages across src/', () => {
    const srcFiles = walkFiles(path.join(process.cwd(), 'src')).filter((f) => /\.(ts|tsx|css)$/.test(f));
    for (const filePath of srcFiles) {
      const content = fs.readFileSync(filePath, 'utf8');
      expect(content, `${path.relative(process.cwd(), filePath)} still references --text-inverse`).not.toContain(
        'var(--text-inverse)'
      );
    }
  });

  it('validates CRON_SECRET with constant-time comparison and rejects missing or mismatched tokens', () => {
    const prevSecret = process.env.CRON_SECRET;
    try {
      process.env.CRON_SECRET = 'round3-cron-secret-value';

      const okReq = new NextRequest('http://localhost:3000/api/orders/notifications', {
        method: 'POST',
        headers: { authorization: 'Bearer round3-cron-secret-value' },
      });
      expect(isAuthorizedCronRequest(okReq)).toBe(true);

      const wrongSameLenReq = new NextRequest('http://localhost:3000/api/orders/notifications', {
        method: 'POST',
        headers: { authorization: 'Bearer round3-cron-secret-Xalue' },
      });
      expect(isAuthorizedCronRequest(wrongSameLenReq)).toBe(false);

      const wrongDiffLenReq = new NextRequest('http://localhost:3000/api/orders/notifications', {
        method: 'POST',
        headers: { authorization: 'Bearer short' },
      });
      expect(isAuthorizedCronRequest(wrongDiffLenReq)).toBe(false);

      const missingHeaderReq = new NextRequest('http://localhost:3000/api/orders/notifications', {
        method: 'POST',
      });
      expect(isAuthorizedCronRequest(missingHeaderReq)).toBe(false);
    } finally {
      if (prevSecret === undefined) delete process.env.CRON_SECRET;
      else process.env.CRON_SECRET = prevSecret;
    }
  });

  it('rejects cross-origin POST on /api/orders/coupons and /api/orders/shipping-zones with 403', async () => {
    const couponCrossReq = new NextRequest('http://localhost:3000/api/orders/coupons', {
      method: 'POST',
      headers: {
        origin: 'https://evil.example',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ code: 'EVIL10', discountType: 'fixed', discountValue: 10 }),
    });
    const couponRes = await postCoupons(couponCrossReq);
    expect(couponRes.status).toBe(403);

    const zoneCrossReq = new NextRequest('http://localhost:3000/api/orders/shipping-zones', {
      method: 'POST',
      headers: {
        origin: 'https://evil.example',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ code: 'evil', nameAr: 'س', nameEn: 'x', regionCodes: ['EG-C'], methods: [] }),
    });
    const zoneRes = await postShippingZones(zoneCrossReq);
    expect(zoneRes.status).toBe(403);
  });

  it('enforces coupon validation (percentage <= 100, minSubtotal >= 0, maxUses >= 1) and marketer RBAC', async () => {
    const email = `marketer-round3-${Date.now()}@example.test`;
    const password = 'TestPassword!123';
    const user = await payload.create({
      collection: 'users',
      overrideAccess: true,
      context: { isSystemSeed: true },
      data: {
        email,
        password,
        name: 'Round3 Marketer',
        roles: ['marketer'],
      },
    });

    try {
      const login = await payload.login({
        collection: 'users',
        data: { email, password },
      });
      expect(login.token).toBeTruthy();

      const authHeaders = {
        'content-type': 'application/json',
        origin: 'http://localhost:3000',
        authorization: `JWT ${login.token}`,
      };

      const pctOver100Res = await postCoupons(
        new NextRequest('http://localhost:3000/api/orders/coupons', {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({ code: 'BADPCT', discountType: 'percentage', discountValue: 150 }),
        })
      );
      expect(pctOver100Res.status).toBe(400);

      const negMinRes = await postCoupons(
        new NextRequest('http://localhost:3000/api/orders/coupons', {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({ code: 'NEGMIN', discountType: 'fixed', discountValue: 20, minSubtotal: -5 }),
        })
      );
      expect(negMinRes.status).toBe(400);

      const badMaxUsesRes = await postCoupons(
        new NextRequest('http://localhost:3000/api/orders/coupons', {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({ code: 'BADUSES', discountType: 'fixed', discountValue: 20, maxUses: 0 }),
        })
      );
      expect(badMaxUsesRes.status).toBe(400);
    } finally {
      await payload.delete({ collection: 'users', id: user.id, overrideAccess: true });
    }
  });

  it('enforces shipping zone validation (regionCodes, non-empty methods, amount >= 0)', async () => {
    const email = `ops-round3-${Date.now()}@example.test`;
    const password = 'TestPassword!123';
    const user = await payload.create({
      collection: 'users',
      overrideAccess: true,
      context: { isSystemSeed: true },
      data: {
        email,
        password,
        name: 'Round3 Ops',
        roles: ['operations'],
      },
    });

    try {
      const login = await payload.login({
        collection: 'users',
        data: { email, password },
      });
      expect(login.token).toBeTruthy();

      const authHeaders = {
        'content-type': 'application/json',
        origin: 'http://localhost:3000',
        authorization: `JWT ${login.token}`,
      };

      const invalidRegionRes = await postShippingZones(
        new NextRequest('http://localhost:3000/api/orders/shipping-zones', {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            code: 'bad-zone',
            nameAr: 'منطقة',
            nameEn: 'Zone',
            regionCodes: ['XX-INVALID'],
            methods: [{ id: 'std', method: 'shipping', labelAr: 'شحن', labelEn: 'Ship', amount: 50, codAllowed: true }],
          }),
        })
      );
      expect(invalidRegionRes.status).toBe(400);

      const emptyMethodsRes = await postShippingZones(
        new NextRequest('http://localhost:3000/api/orders/shipping-zones', {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            code: 'empty-methods',
            nameAr: 'منطقة',
            nameEn: 'Zone',
            regionCodes: ['EG-C'],
            methods: [],
          }),
        })
      );
      expect(emptyMethodsRes.status).toBe(400);

      const negativeAmountRes = await postShippingZones(
        new NextRequest('http://localhost:3000/api/orders/shipping-zones', {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            code: 'neg-amount',
            nameAr: 'منطقة',
            nameEn: 'Zone',
            regionCodes: ['EG-C'],
            methods: [{ id: 'std', method: 'shipping', labelAr: 'شحن', labelEn: 'Ship', amount: -10, codAllowed: true }],
          }),
        })
      );
      expect(negativeAmountRes.status).toBe(400);
    } finally {
      await payload.delete({ collection: 'users', id: user.id, overrideAccess: true });
    }
  });
});
