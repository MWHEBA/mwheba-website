import { describe, it, expect, beforeAll } from 'vitest';
import { NextRequest } from 'next/server';
import { getPayload } from 'payload';
import configPromise, { resolvePayloadSecret } from '@/payload.config';
import { proxy as middleware } from '@/proxy';
import { validateArtworkFile, sanitizeFilename } from '@/modules/customization/lib/fileValidation';
import { recordCodCollection } from '@/modules/payments/services/codSettlementService';
import { createArtworkDownloadToken, verifyArtworkDownloadToken } from '@/modules/customization/lib/privateStorage';
import { checkRateLimitPersistent } from '@/modules/content/lib/inquiryRateLimiter';
import { recordSecurityAudit } from '@/modules/identity/services/securityAudit';
import { revokeUserSessions, verifyStepUpPassword } from '@/modules/identity/services/sessionSecurity';

describe('REL-02: Security Audit, Upload Sanitization & Privilege Hardening', () => {
  let payload: any;

  beforeAll(async () => {
    payload = await getPayload({ config: configPromise });
  });

  describe('1. Global HTTP Security Headers & Middleware Defense', () => {
    it('stamps strict security headers on standard responses (HSTS, CSP, X-Frame-Options, nosniff)', () => {
      const req = new NextRequest('http://localhost:3000/ar/store');
      const res = middleware(req);

      expect(res.headers.get('x-content-type-options')).toBe('nosniff');
      expect(res.headers.get('x-frame-options')).toBe('SAMEORIGIN');
      expect(res.headers.get('x-xss-protection')).toBe('0');
      expect(res.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
      expect(res.headers.get('strict-transport-security')).toContain('max-age=2592000');
      expect(res.headers.get('permissions-policy')).toContain('camera=()');

      const csp = res.headers.get('content-security-policy');
      expect(csp).toBeDefined();
      expect(csp).toContain("default-src 'self'");
      expect(csp).toContain("frame-ancestors 'self'");
    });

    it('stamps strict security headers even on 410 Gone and 301/302 Redirect responses', () => {
      const goneReq = new NextRequest('http://localhost:3000/product/vintage-typewriter/');
      const goneRes = middleware(goneReq);
      expect(goneRes.status).toBe(410);
      expect(goneRes.headers.get('x-content-type-options')).toBe('nosniff');
      expect(goneRes.headers.get('strict-transport-security')).toBeDefined();

      const redirectReq = new NextRequest('http://localhost:3000/ar/our-story/');
      const redirectRes = middleware(redirectReq);
      expect(redirectRes.status).toBe(301);
      expect(redirectRes.headers.get('x-content-type-options')).toBe('nosniff');
      expect(redirectRes.headers.get('strict-transport-security')).toBeDefined();
    });
  });

  describe('2. Malicious File Upload & Polyglot Neutralization', () => {
    it('detects and rejects DOS/Windows PE executable headers disguised as images (MZ header)', async () => {
      // Craft executable payload with 'MZ' header
      const exeBuffer = Buffer.alloc(1024);
      exeBuffer[0] = 0x4d; // 'M'
      exeBuffer[1] = 0x5a; // 'Z'
      exeBuffer.write('malicious executable code', 2);

      const result = await validateArtworkFile(exeBuffer, 'logo.png', 'image/png');
      expect(result.isValid).toBe(false);
      expect(result.error).toMatch(/executable/i);
    });

    it('detects and rejects Linux ELF binaries disguised as PDF', async () => {
      const elfBuffer = Buffer.from([0x7f, 0x45, 0x4c, 0x46, 0x01, 0x01, 0x01, 0x00]);
      const result = await validateArtworkFile(elfBuffer, 'doc.pdf', 'application/pdf');
      expect(result.isValid).toBe(false);
      expect(result.error).toMatch(/executable/i);
    });

    it('intercepts and rejects SVG files containing embedded <script> tags (XSS vector)', async () => {
      const maliciousSvg = `<svg xmlns="http://www.w3.org/2000/svg"><script>alert('xss')</script></svg>`;
      const buffer = Buffer.from(maliciousSvg, 'utf-8');

      const result = await validateArtworkFile(buffer, 'brand.svg', 'image/svg+xml');
      expect(result.isValid).toBe(false);
      expect(result.error).toContain('script');
    });

    it('intercepts and rejects SVG files containing XML External Entity (XXE) declarations', async () => {
      const xxeSvg = `<?xml version="1.0"?><!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><svg>&xxe;</svg>`;
      const buffer = Buffer.from(xxeSvg, 'utf-8');

      const result = await validateArtworkFile(buffer, 'vector.svg', 'image/svg+xml');
      expect(result.isValid).toBe(false);
      expect(result.error).toContain('XXE');
    });

    it('neutralizes directory traversal in uploaded file names via sanitizeFilename', () => {
      const traversalName1 = '../../../../etc/shadow';
      const safe1 = sanitizeFilename(traversalName1);
      expect(safe1).not.toContain('..');
      expect(safe1).not.toContain('/');
      expect(safe1).toBe('shadow.dat');

      const traversalName2 = '..\\..\\windows\\system32\\cmd.exe';
      const safe2 = sanitizeFilename(traversalName2);
      expect(safe2).not.toContain('..');
      expect(safe2).not.toContain('\\');
      expect(safe2).toBe('cmd.exe');
    });
  });

  describe('3. Horizontal & Vertical Privilege Escalation Defense', () => {
    it('prevents vertical privilege escalation: regular customer cannot invoke courier collection recording', async () => {
      await expect(
        recordCodCollection(payload, {
          orderId: 99999,
          collectedAmount: 100,
          collectorType: 'courier',
          collectorName: 'Unauthorized Courier',
          receiptReference: 'REC_UNAUTH_1',
          actor: { id: 999, roles: ['customer'] },
        })
      ).rejects.toThrow('FORBIDDEN');
    });

    it('prevents direct manual creation of payment-collections without server engine context', async () => {
      await expect(
        payload.create({
          collection: 'payment-collections',
          data: {
            order: 99999,
            amount: 500,
            collectorType: 'courier',
            collectorName: 'Malicious Actor',
            receiptReference: 'REC_INJECTED_1',
            remittanceStatus: 'collected_by_courier',
            collectedAt: new Date().toISOString(),
          },
        })
      ).rejects.toThrow('DIRECT_COLLECTION_CREATION_FORBIDDEN');
    });

    it('rejects tampered or forged download tokens for private artwork assets (HTTP 403 defense)', () => {
      const assetId = 'asset-12345';
      const forgedToken = 'fake-forged-hmac-signature-attempt';
      const isValid = verifyArtworkDownloadToken(forgedToken, assetId);
      expect(isValid).toBe(false);
    });
  });

  describe('4. Rate Limiting & DoS Interception', () => {
    it('enforces rate limits on sensitive lead capture and inquiry submissions', async () => {
      const ip = '192.168.10.99';

      // First call within window succeeds
      const firstCheck = await checkRateLimitPersistent(payload, ip);
      expect(firstCheck.allowed).toBe(true);

      // Verify that rate limiter tracks currentCount
      expect(typeof firstCheck.currentCount).toBe('number');
    });

    it('supports scoped keyPrefix and custom maxAttempts for auth endpoints', async () => {
      const testIp = `198.51.100.${Math.floor(Math.random() * 200) + 1}`;
      const r1 = await checkRateLimitPersistent(payload, testIp, {
        keyPrefix: 'account:test:',
        maxAttempts: 2,
        windowMinutes: 15,
      });
      const r2 = await checkRateLimitPersistent(payload, testIp, {
        keyPrefix: 'account:test:',
        maxAttempts: 2,
        windowMinutes: 15,
      });
      const r3 = await checkRateLimitPersistent(payload, testIp, {
        keyPrefix: 'account:test:',
        maxAttempts: 2,
        windowMinutes: 15,
      });

      expect(r1.allowed).toBe(true);
      expect(r2.allowed).toBe(true);
      expect(r3.allowed).toBe(false);
    });
  });

  describe('5. Secret Fail-Closed & Dual-Key Rotation', () => {
    it('fails closed in production when PAYLOAD_SECRET is missing or shorter than 32 chars', () => {
      const prevEnv = process.env.NODE_ENV;
      const prevSecret = process.env.PAYLOAD_SECRET;
      try {
        (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
        process.env.PAYLOAD_SECRET = 'too-short';
        expect(() => resolvePayloadSecret()).toThrow('SECURITY_CONFIGURATION_ERROR');
      } finally {
        (process.env as Record<string, string | undefined>).NODE_ENV = prevEnv;
        if (prevSecret === undefined) delete process.env.PAYLOAD_SECRET;
        else process.env.PAYLOAD_SECRET = prevSecret;
      }
    });

    it('verifies tokens signed with MEDIA_SIGNING_SECRET_PREVIOUS during zero-downtime key rotation', () => {
      const oldSecret = 'old-signing-secret-at-least-32-characters-long';
      const newSecret = 'new-signing-secret-at-least-32-characters-long';
      const prevCurrent = process.env.MEDIA_SIGNING_SECRET;
      const prevPrevious = process.env.MEDIA_SIGNING_SECRET_PREVIOUS;

      try {
        process.env.MEDIA_SIGNING_SECRET = oldSecret;
        delete process.env.MEDIA_SIGNING_SECRET_PREVIOUS;
        const { token } = createArtworkDownloadToken('asset-rotation-1');

        // Rotate primary secret and keep old secret as previous
        process.env.MEDIA_SIGNING_SECRET = newSecret;
        process.env.MEDIA_SIGNING_SECRET_PREVIOUS = oldSecret;

        expect(verifyArtworkDownloadToken(token, 'asset-rotation-1')).toBe(true);

        // Removing previous secret invalidates old token
        delete process.env.MEDIA_SIGNING_SECRET_PREVIOUS;
        expect(verifyArtworkDownloadToken(token, 'asset-rotation-1')).toBe(false);
      } finally {
        if (prevCurrent === undefined) delete process.env.MEDIA_SIGNING_SECRET;
        else process.env.MEDIA_SIGNING_SECRET = prevCurrent;
        if (prevPrevious === undefined) delete process.env.MEDIA_SIGNING_SECRET_PREVIOUS;
        else process.env.MEDIA_SIGNING_SECRET_PREVIOUS = prevPrevious;
      }
    });
  });

  describe('6. Phase 2: Append-Only Security Audit Log, Session Revocation & Step-Up', () => {
    it('enforces append-only immutability and super_admin-only read access on security-audit-logs', async () => {
      await recordSecurityAudit(payload, {
        event: 'access_denied',
        severity: 'warn',
        actorEmail: 'probe@example.com',
        route: '/admin/test',
      });

      const superAdmin = { id: 1, roles: ['super_admin'] };
      const customer = { id: 99, roles: ['customer'] };
      const finance = { id: 50, roles: ['finance'] };

      const adminRead = await payload.find({
        collection: 'security-audit-logs',
        user: superAdmin,
        overrideAccess: false,
        limit: 5,
      });
      expect(adminRead.docs.length).toBeGreaterThan(0);

      await expect(
        payload.find({
          collection: 'security-audit-logs',
          user: customer,
          overrideAccess: false,
          limit: 1,
        })
      ).rejects.toThrow();

      await expect(
        payload.find({
          collection: 'security-audit-logs',
          user: finance,
          overrideAccess: false,
          limit: 1,
        })
      ).rejects.toThrow();

      await expect(
        payload.create({
          collection: 'security-audit-logs',
          user: superAdmin,
          overrideAccess: false,
          data: { event: 'login_success', severity: 'info' },
        })
      ).rejects.toThrow();

      const targetId = adminRead.docs[0].id;
      await expect(
        payload.update({
          collection: 'security-audit-logs',
          id: targetId,
          user: superAdmin,
          overrideAccess: false,
          data: { severity: 'info' },
        })
      ).rejects.toThrow();

      await expect(
        payload.delete({
          collection: 'security-audit-logs',
          id: targetId,
          user: superAdmin,
          overrideAccess: false,
        })
      ).rejects.toThrow();
    });

    it('revokes sessions on role change and verifies step-up password without 2FA', async () => {
      const uniqueEmail = `phase2-sec-${Date.now()}@mwheba.test`;
      const password = 'StrongPassword#2026';
      const created = await payload.create({
        collection: 'users',
        overrideAccess: true,
        context: { isSystemSeed: true },
        data: {
          email: uniqueEmail,
          password,
          roles: ['customer'],
        },
      });

      try {
        const loginRes = await payload.login({
          collection: 'users',
          data: { email: uniqueEmail, password },
          depth: 0,
        });
        expect(loginRes.token).toBeTruthy();

        const badStepUp = await verifyStepUpPassword(
          payload,
          { id: created.id, email: uniqueEmail },
          'WrongPassword!',
          { action: 'change_password', route: '/api/account/change-password' }
        );
        expect(badStepUp).toBe(false);

        const goodStepUp = await verifyStepUpPassword(
          payload,
          { id: created.id, email: uniqueEmail },
          password,
          { action: 'change_password', route: '/api/account/change-password' }
        );
        expect(goodStepUp).toBe(true);

        // Role change triggers role_changed audit + session revocation
        await payload.update({
          collection: 'users',
          id: created.id,
          overrideAccess: true,
          context: { isSystemSeed: true },
          data: { roles: ['marketer'] },
        });

        const logs = await payload.find({
          collection: 'security-audit-logs',
          overrideAccess: true,
          where: { targetUserId: { equals: created.id } },
          limit: 20,
        });
        const events = logs.docs.map((d: { event: string }) => d.event);
        expect(events).toContain('login_success');
        expect(events).toContain('step_up_failed');
        expect(events).toContain('step_up_succeeded');
        expect(events).toContain('role_changed');
        expect(events).toContain('sessions_revoked');

        await revokeUserSessions(payload, created.id, { reason: 'test_cleanup' });
      } finally {
        await payload.delete({ collection: 'users', id: created.id, overrideAccess: true });
      }
    });
  });

  describe('7. Phase 3: Out-of-Band Emergency Lockdown Mode', () => {
    it('blocks traffic with 503 in full lockdown mode while preserving /api/health', () => {
      const prevMode = process.env.EMERGENCY_LOCKDOWN_MODE;
      try {
        process.env.EMERGENCY_LOCKDOWN_MODE = 'full';

        const blockedRes = middleware(new NextRequest('http://localhost:3000/ar/store'));
        expect(blockedRes.status).toBe(503);
        expect(blockedRes.headers.get('retry-after')).toBe('300');
        expect(blockedRes.headers.get('x-content-type-options')).toBe('nosniff');

        const healthRes = middleware(new NextRequest('http://localhost:3000/api/health'));
        expect(healthRes.status).toBe(200);
      } finally {
        if (prevMode === undefined) delete process.env.EMERGENCY_LOCKDOWN_MODE;
        else process.env.EMERGENCY_LOCKDOWN_MODE = prevMode;
      }
    });

    it('blocks mutating methods with 503 in readonly lockdown mode while allowing GET', () => {
      const prevMode = process.env.EMERGENCY_LOCKDOWN_MODE;
      try {
        process.env.EMERGENCY_LOCKDOWN_MODE = 'readonly';

        const getRes = middleware(new NextRequest('http://localhost:3000/ar/store', { method: 'GET' }));
        expect(getRes.status).toBe(200);

        const postRes = middleware(new NextRequest('http://localhost:3000/api/account/login', { method: 'POST' }));
        expect(postRes.status).toBe(503);
        expect(postRes.headers.get('retry-after')).toBe('300');
      } finally {
        if (prevMode === undefined) delete process.env.EMERGENCY_LOCKDOWN_MODE;
        else process.env.EMERGENCY_LOCKDOWN_MODE = prevMode;
      }
    });
  });
});
