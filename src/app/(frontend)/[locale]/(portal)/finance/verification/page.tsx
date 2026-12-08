import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { isValidLocale } from '@/shared/lib/i18n';
import { getMerchantProfile } from '@/modules/identity/services/merchantProfile';

export const dynamic = 'force-dynamic';

interface FinancePageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: FinancePageProps): Promise<Metadata> {
  const { locale } = await params;
  const isArabic = locale === 'ar';
  const profile = await getMerchantProfile();
  const brandName = isArabic ? profile.storeNameAr : profile.storeNameEn;
  return {
    title: isArabic ? `لوحة المراجعة والمطابقة المالية | ${brandName}` : `Finance Verification Portal | ${brandName}`,
    robots: { index: false, follow: false },
  };
}

export default async function FinanceVerificationPage({ params }: FinancePageProps) {
  const { locale } = await params;
  if (!isValidLocale(locale)) notFound();
  redirect('/admin/finance?section=bank');
}
