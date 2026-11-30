import { describe, it, expect, beforeAll } from 'vitest';
import { getPayload, type Payload } from 'payload';
import configPromise from '@/payload.config';
import { getMerchantProfile } from '@/modules/identity/services/merchantProfile';
import { getDeploymentOrigin } from '@/shared/lib/deploymentOrigin';
import { dispatchInquiryNotification } from '@/modules/content/lib/leadNotifications';
import { buildLeadNotificationEmail, buildOrderConfirmationEmail } from '@/shared/lib/emailTemplates';
import { generateOrganizationSchema, generateProductSchema } from '@/shared/lib/schemaGenerator';
import { buildBilingualMetadata } from '@/shared/lib/seo';
import type { PublicMerchantProfile } from '@/modules/identity/services/merchantProfile';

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

  it('prevents MWHEBA branding leakage in schema, SEO metadata, and emails when a custom MerchantProfile is supplied', () => {
    const customProfile: PublicMerchantProfile = {
      isConfigured: true,
      storeNameAr: 'متجر النخبة',
      storeNameEn: 'Elite Commerce',
      legalNameAr: 'شركة النخبة للتجارة',
      legalNameEn: 'Elite Commerce LLC',
      taglineAr: 'جودة مضمونة',
      taglineEn: 'Guaranteed Quality',
      descriptionAr: 'متجر متخصص في المستلزمات المكتبية.',
      descriptionEn: 'Specialized office supplies store.',
      logoUrl: null,
      faviconUrl: null,
      brandPrimary: '#112233',
      brandPrimaryDark: '#0a1520',
      brandPrimaryLight: '#224466',
      brandAccent: '#cc3300',
      supportEmail: 'support@elite.example',
      supportPhone: '+201099999999',
      whatsappNumber: '+201099999999',
      addressAr: 'القاهرة، مصر',
      addressEn: 'Cairo, Egypt',
      enableCustomArtwork: false,
      enableFixedServices: false,
    };

    const orgSchema = generateOrganizationSchema('en', customProfile);
    expect(orgSchema.name).toBe('Elite Commerce');
    expect(orgSchema.email).toBe('support@elite.example');
    expect(orgSchema.sameAs).toBeUndefined();
    expect(JSON.stringify(orgSchema).toLowerCase()).not.toContain('mwheba');

    const prodSchema = generateProductSchema({ name: 'Desk Lamp', slug: 'desk-lamp', priceEgp: 500 }, 'en', customProfile);
    expect(prodSchema.offers.seller.name).toBe('Elite Commerce');

    const meta = buildBilingualMetadata({
      title: 'Storefront',
      description: 'Browse products',
      path: '/store',
      locale: 'en',
      brandName: customProfile.storeNameEn,
      siteName: customProfile.legalNameEn,
    });
    expect(String(meta.title)).toBe('Storefront | Elite Commerce');
    expect(meta.openGraph?.siteName).toBe('Elite Commerce LLC');
    expect(JSON.stringify(meta).toLowerCase()).not.toContain('mwheba');

    const leadEmail = buildLeadNotificationEmail({
      fullName: 'Omar Hassan',
      email: 'omar@client.example',
      phone: '01000000001',
      serviceInterest: 'general',
      projectDetails: 'Need catalog quote',
      brandName: customProfile.storeNameEn,
      brandTagline: customProfile.taglineEn,
      legalName: customProfile.legalNameEn,
    });
    expect(leadEmail.subject).toContain('[Elite Commerce Lead]');
    expect(leadEmail.html.toLowerCase()).not.toContain('mwheba');
    expect(leadEmail.html).not.toContain('موهبة');
  });
});
