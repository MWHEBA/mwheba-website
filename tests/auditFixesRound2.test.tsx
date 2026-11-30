import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { getPayload, type Payload } from 'payload';
import configPromise from '@/payload.config';
import { CartProvider } from '@/modules/cart-checkout/context/CartContext';
import { Header } from '@/shared/ui/layout/Header';
import { Footer } from '@/shared/ui/layout/Footer';
import { PaymobRetryPaymentPanel } from '@/modules/payments/ui/PaymobRetryPaymentPanel';
import { buildOrderConfirmationMessageId } from '@/modules/orders/services/orderNotificationOutbox';
import { generateMetadata as generateCheckoutMetadata } from '@/app/(frontend)/[locale]/(portal)/checkout/page';
import { generateMetadata as generateOrderMetadata } from '@/app/(frontend)/[locale]/(portal)/account/orders/[id]/page';
import { generateMetadata as generateBriefMetadata } from '@/app/(frontend)/[locale]/(portal)/account/orders/[id]/brief/page';
import { generateMetadata as generateFinanceMetadata } from '@/app/(frontend)/[locale]/(portal)/finance/verification/page';
import type { PublicMerchantProfile } from '@/shared/types/merchantProfile';

const CUSTOM_MERCHANT_PROFILE: PublicMerchantProfile = {
  isConfigured: true,
  storeNameAr: 'متجر النخبة',
  storeNameEn: 'Elite Storefront',
  legalNameAr: 'شركة النخبة للتجارة',
  legalNameEn: 'Elite Commerce LLC',
  taglineAr: 'حلول متكاملة للأعمال',
  taglineEn: 'Integrated Business Solutions',
  descriptionAr: 'متجر متخصص لتوريد المنتجات المكتبية والهدايا.',
  descriptionEn: 'Specialized supplier for corporate gifts and office supplies.',
  logoUrl: 'https://cdn.elite.example/logo.png',
  faviconUrl: null,
  brandPrimary: '#112233',
  brandPrimaryDark: '#0a1520',
  brandPrimaryLight: '#224466',
  brandAccent: '#cc3300',
  supportEmail: 'hello@elite.example',
  supportPhone: '+201099998888',
  whatsappNumber: '+201099998888',
  addressAr: 'المعادي، القاهرة، مصر',
  addressEn: 'Maadi, Cairo, Egypt',
  enableCustomArtwork: false,
  enableFixedServices: false,
};

describe('Re-Review Audit Round 2 Fixes', () => {
  let payload: Payload;

  beforeAll(async () => {
    payload = await getPayload({ config: configPromise });
  });

  it('exports BACKUP_ENCRYPTION_KEY in backup.sh and restore.sh so openssl reads file-based keys', () => {
    const rootDir = process.cwd();
    const backupScript = fs.readFileSync(path.join(rootDir, 'src', 'scripts', 'ops', 'backup.sh'), 'utf8');
    const restoreScript = fs.readFileSync(path.join(rootDir, 'src', 'scripts', 'ops', 'restore.sh'), 'utf8');

    expect(backupScript).toContain('export BACKUP_ENCRYPTION_KEY');
    expect(restoreScript).toContain('export BACKUP_ENCRYPTION_KEY');
    expect(backupScript.indexOf('export BACKUP_ENCRYPTION_KEY')).toBeLessThan(
      backupScript.indexOf('-pass env:BACKUP_ENCRYPTION_KEY')
    );
    expect(restoreScript.indexOf('export BACKUP_ENCRYPTION_KEY')).toBeLessThan(
      restoreScript.indexOf('-pass env:BACKUP_ENCRYPTION_KEY')
    );
  });

  it('renders PaymobRetryPaymentPanel accurately for paid, cancelled, and unpaid states', () => {
    const paidHtml = renderToString(
      <PaymobRetryPaymentPanel orderId={101} locale="en" paymentStatus="paid" orderStatus="confirmed" />
    );
    expect(paidHtml).toContain('Online Payment Confirmed');
    expect(paidHtml).not.toContain('Retry Online Payment');

    const cancelledHtml = renderToString(
      <PaymobRetryPaymentPanel orderId={102} locale="en" paymentStatus="unpaid" orderStatus="cancelled" />
    );
    expect(cancelledHtml).toContain('cancelled');
    expect(cancelledHtml).not.toContain('Retry Online Payment');

    const unpaidHtml = renderToString(
      <PaymobRetryPaymentPanel orderId={103} locale="en" paymentStatus="unpaid" orderStatus="pending" />
    );
    expect(unpaidHtml).toContain('Retry Online Payment');

    const unpaidArHtml = renderToString(
      <PaymobRetryPaymentPanel orderId={103} locale="ar" paymentStatus="unpaid" orderStatus="pending" />
    );
    expect(unpaidArHtml).toContain('إعادة محاولة الدفع الإلكتروني');
  });

  it('wires PaymobRetryPaymentPanel and coupon discount row in customer order detail page', () => {
    const orderPageSource = fs.readFileSync(
      path.join(process.cwd(), 'src', 'app', '(frontend)', '[locale]', '(portal)', 'account', 'orders', '[id]', 'page.tsx'),
      'utf8'
    );
    expect(orderPageSource).toContain('PaymobRetryPaymentPanel');
    expect(orderPageSource).toContain("order.paymentMethod === 'paymob'");
    expect(orderPageSource).toContain('order.discountTotal');
    expect(orderPageSource).toContain('order.couponCode');
  });

  it('renders custom MerchantProfile branding in Header and Footer without MWHEBA leaks', async () => {
    const headerNode = await Header({ locale: 'en', profile: CUSTOM_MERCHANT_PROFILE });
    const headerHtml = renderToString(<CartProvider>{headerNode}</CartProvider>);

    expect(headerHtml).toContain('Elite Storefront');
    expect(headerHtml).toContain('Maadi, Cairo, Egypt');
    expect(headerHtml).toContain('+201099998888');
    expect(headerHtml).toContain('https://cdn.elite.example/logo.png');
    expect(headerHtml.toLowerCase()).not.toContain('mwheba');

    const footerHtml = renderToString(<Footer locale="en" profile={CUSTOM_MERCHANT_PROFILE} />);
    expect(footerHtml).toContain('Elite Storefront');
    expect(footerHtml).toContain('Elite Commerce LLC');
    expect(footerHtml).toContain('hello@elite.example');
    expect(footerHtml).toContain('+201099998888');
    expect(footerHtml).toContain('Maadi, Cairo, Egypt');
    expect(footerHtml.toLowerCase()).not.toContain('mwheba');
  });

  it('resolves portal page metadata dynamically from MerchantProfile instead of hardcoded MWHEBA strings', async () => {
    const prev = (await payload.findGlobal({ slug: 'merchant-profile' as never })) as unknown as Record<string, unknown> | null;
    try {
      await payload.updateGlobal({
        slug: 'merchant-profile' as never,
        overrideAccess: true,
        data: {
          isConfigured: true,
          storeNameAr: 'متجر النخبة',
          storeNameEn: 'Elite Storefront',
        } as never,
      });

      const [checkoutMeta, orderMeta, briefMeta, financeMeta] = await Promise.all([
        generateCheckoutMetadata({ params: Promise.resolve({ locale: 'en' }) }),
        generateOrderMetadata({ params: Promise.resolve({ locale: 'en', id: '77' }) }),
        generateBriefMetadata({ params: Promise.resolve({ locale: 'ar', id: '77' }) }),
        generateFinanceMetadata({ params: Promise.resolve({ locale: 'en' }) }),
      ]);

      expect(String(checkoutMeta.title)).toBe('Corporate Order Checkout | Elite Storefront');
      expect(String(orderMeta.title)).toBe('Order #77 Details | Elite Storefront');
      expect(String(briefMeta.title)).toBe('Brief الخدمة | متجر النخبة');
      expect(String(financeMeta.title)).toBe('Finance Verification Portal | Elite Storefront');
    } finally {
      await payload.updateGlobal({
        slug: 'merchant-profile' as never,
        overrideAccess: true,
        data: {
          isConfigured: Boolean(prev?.isConfigured),
          storeNameAr: typeof prev?.storeNameAr === 'string' ? prev.storeNameAr : '',
          storeNameEn: typeof prev?.storeNameEn === 'string' ? prev.storeNameEn : '',
        } as never,
      });
    }
  });

  it('uses neutral store.local fallback host in order confirmation Message-ID when deployment origin is unset', () => {
    const prevSite = process.env.NEXT_PUBLIC_SITE_URL;
    const prevServer = process.env.NEXT_PUBLIC_SERVER_URL;
    const prevVercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
    try {
      delete process.env.NEXT_PUBLIC_SITE_URL;
      delete process.env.NEXT_PUBLIC_SERVER_URL;
      delete process.env.VERCEL_PROJECT_PRODUCTION_URL;

      const msgId = buildOrderConfirmationMessageId(55);
      expect(msgId).toBe('<order-55-confirm@store.local>');
    } finally {
      if (prevSite !== undefined) process.env.NEXT_PUBLIC_SITE_URL = prevSite;
      if (prevServer !== undefined) process.env.NEXT_PUBLIC_SERVER_URL = prevServer;
      if (prevVercel !== undefined) process.env.VERCEL_PROJECT_PRODUCTION_URL = prevVercel;
    }
  });
});
