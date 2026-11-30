import React, { type ReactNode } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import '@/styles/portal.css';
import { isValidLocale } from '@/shared/lib/i18n';
import { getMerchantProfile } from '@/modules/identity/services/merchantProfile';

export default async function PortalLayout({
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

  const profile = await getMerchantProfile();
  const isArabic = locale === 'ar';
  const brandName = isArabic ? profile.storeNameAr : profile.storeNameEn;

  return (
    <div className="portal-scope">
      <header className="portal-header-bar">
        <Link href={`/${locale}`} className="portal-brand-link">
          {brandName}
        </Link>
        <nav className="portal-nav-links" aria-label={isArabic ? 'روابط البوابة' : 'Portal navigation'}>
          <Link href={`/${locale}/store`}>{isArabic ? 'المتجر' : 'Store'}</Link>
          <Link href={`/${locale}/account`}>{isArabic ? 'حسابي' : 'My Account'}</Link>
          <Link href={`/${locale}/checkout`}>{isArabic ? 'إتمام الطلب' : 'Checkout'}</Link>
        </nav>
      </header>
      <main>{children}</main>
    </div>
  );
}
