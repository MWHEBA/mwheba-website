import React, { type ReactNode, type CSSProperties } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Cairo } from 'next/font/google';
import '@/styles/core.css';
import { locales, isValidLocale } from '@/shared/lib/i18n';
import { generateOrganizationSchema } from '@/shared/lib/schemaGenerator';
import { safeJsonLdReplacer } from '@/shared/lib/safeJsonLd';
import { getMerchantProfile } from '@/modules/identity/services/merchantProfile';
import { CartProvider } from '@/modules/cart-checkout/context/CartContext';

const cairo = Cairo({
  subsets: ['arabic', 'latin'],
  display: 'swap',
  variable: '--font-cairo',
  weight: ['300', '400', '500', '600', '700'],
});

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const isArabic = locale === 'ar';
  const profile = await getMerchantProfile();
  const title = isArabic
    ? `${profile.storeNameAr} | ${profile.taglineAr}`
    : `${profile.storeNameEn} | ${profile.taglineEn}`;
  const description = isArabic ? profile.descriptionAr : profile.descriptionEn;
  const iconUrl = profile.faviconUrl || '/favicon.ico';

  return {
    title,
    description,
    icons: {
      icon: [{ url: iconUrl }],
      ...(profile.faviconUrl ? { apple: [{ url: profile.faviconUrl }] } : {}),
    },
  };
}

export default async function FrontendLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!isValidLocale(locale)) {
    notFound();
  }

  const dir = locale === 'ar' ? 'rtl' : 'ltr';
  const profile = await getMerchantProfile();
  const orgSchema = generateOrganizationSchema(locale as 'ar' | 'en', profile);

  const brandTokenStyle: CSSProperties & Record<string, string> = {};
  if (profile.brandPrimary) {
    brandTokenStyle['--brand-primary'] = profile.brandPrimary;
    brandTokenStyle['--focus-ring'] = profile.brandPrimary;
  }
  if (profile.brandPrimaryDark) brandTokenStyle['--brand-primary-dark'] = profile.brandPrimaryDark;
  if (profile.brandPrimaryLight) brandTokenStyle['--brand-primary-light'] = profile.brandPrimaryLight;
  if (profile.brandAccent) brandTokenStyle['--brand-accent'] = profile.brandAccent;

  return (
    <html lang={locale} dir={dir} className={cairo.variable}>
      <head>
        <script
          type="application/ld+json"
          id="organization-jsonld"
          dangerouslySetInnerHTML={{ __html: safeJsonLdReplacer(orgSchema) }}
        />
      </head>
      <body className="site-layout" style={brandTokenStyle}>
        <CartProvider locale={locale}>{children}</CartProvider>
      </body>
    </html>
  );
}
