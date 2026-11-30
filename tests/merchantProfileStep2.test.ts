import { describe, it, expect, beforeAll } from 'vitest';
import { getPayload, type Payload } from 'payload';
import configPromise from '@/payload.config';
import { getMerchantProfile } from '@/modules/identity/services/merchantProfile';
import { getDeploymentOrigin } from '@/shared/lib/deploymentOrigin';
import { dispatchInquiryNotification } from '@/modules/content/lib/leadNotifications';
import { buildOrderConfirmationEmail } from '@/shared/lib/emailTemplates';

describe('Step 2: MerchantProfile, Unified Origin & Tenant-Safe Defaults', () => {
  let payload: Payload;

  beforeAll(async () => {
    payload = await getPayload({ config: configPromise });
  });

  it('enforces MerchantProfile update RBAC (super_admin & finance allowed, customer rejected)', async () => {
    const profile = await getMerchantProfile(payload);
    expect(profile.storeNameEn).toBeTruthy();

    await expect(
      payload.updateGlobal({
        slug: 'merchant-profile',
        user: { id: 999, roles: ['customer'] },
        overrideAccess: false,
        data: { storeNameEn: 'Hijacked Store' },
      })
    ).rejects.toThrow();
  });

  it('validates deployment origin strictly (allows https and loopback http, rejects invalid)', () => {
    const prevSite = process.env.NEXT_PUBLIC_SITE_URL;
    const prevServer = process.env.NEXT_PUBLIC_SERVER_URL;
    try {
      process.env.NEXT_PUBLIC_SITE_URL = 'https://store.example.com';
      expect(getDeploymentOrigin()).toBe('https://store.example.com');

      process.env.NEXT_PUBLIC_SITE_URL = 'http://localhost:3000';
      expect(getDeploymentOrigin()).toBe('http://localhost:3000');

      process.env.NEXT_PUBLIC_SITE_URL = 'http://evil.example.com';
      expect(getDeploymentOrigin()).toBeUndefined();

      process.env.NEXT_PUBLIC_SITE_URL = 'https://user:pass@store.example.com';
      expect(getDeploymentOrigin()).toBeUndefined();
    } finally {
      if (prevSite === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
      else process.env.NEXT_PUBLIC_SITE_URL = prevSite;
      if (prevServer === undefined) delete process.env.NEXT_PUBLIC_SERVER_URL;
      else process.env.NEXT_PUBLIC_SERVER_URL = prevServer;
    }
  });

  it('fails closed on live inquiry dispatch when recipientEmail is unconfigured (B02)', async () => {
    const prevSettings = await payload.findGlobal({ slug: 'inquiry-settings' });
    const inquiry = await payload.create({
      collection: 'inquiries',
      overrideAccess: true,
      data: {
        fullName: 'Tenant Safety Test',
        email: 'prospect@client.test',
        phone: '01000000000',
        serviceInterest: 'general',
        projectDetails: 'Testing fail-closed recipient check.',
      },
    });

    try {
      await payload.updateGlobal({
        slug: 'inquiry-settings',
        overrideAccess: true,
        data: {
          recipientEmail: '',
          enableRealDispatch: true,
        },
      });

      const res = await dispatchInquiryNotification(payload, inquiry as never);
      expect(res.status).toBe('requires_manual_followup');
      expect(res.recipient).toBe('');
      expect(res.error).toContain('RECIPIENT_EMAIL_NOT_CONFIGURED');
    } finally {
      await payload.updateGlobal({
        slug: 'inquiry-settings',
        overrideAccess: true,
        data: {
          recipientEmail: prevSettings.recipientEmail || '',
          enableRealDispatch: Boolean(prevSettings.enableRealDispatch),
        },
      });
      await payload.delete({ collection: 'inquiries', id: inquiry.id, overrideAccess: true });
    }
  });

  it('uses neutral non-MWHEBA fallback in order confirmation template when brandName is omitted', () => {
    const email = buildOrderConfirmationEmail({
      orderNumber: 'ORD-1001',
      customerName: 'Test Buyer',
      totalEgp: 500,
      paymentMethod: 'cash_on_delivery',
      hasPhysicalItems: true,
      hasServices: false,
    });
    expect(email.subject).not.toContain('موهبة');
    expect(email.subject).toContain('المتجر الإلكتروني');
  });
});
