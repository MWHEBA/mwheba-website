import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isValidLocale, locales } from '@/shared/lib/i18n';
import { ContactView } from '@/themes/active';

interface ContactPageProps {
  params: Promise<{
    locale: string;
  }>;
}

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: ContactPageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isValidLocale(locale)) return {};

  const isArabic = locale === 'ar';
  const title = isArabic
    ? 'تواصل معنا واستفسارات المشروعات | وكالة موهبة'
    : 'Contact Us & Enterprise Inquiries | MWHEBA Agency';
  const description = isArabic
    ? 'تواصل مع مستشاري وكالة موهبة بالإسكندرية: هواتفنا (+2) 01010944010 - 01229609292، مقرنا بميامي شارع إسكندر إبراهيم، أو اطلب استشارة لتطوير علامتك التجارية ومنصاتك الرقمية.'
    : 'Connect with MWHEBA Agency directors in Alexandria, Egypt: direct phones (+2) 01010944010, Miami HQ, or submit your corporate brief for branding, web engineering, and merchandise.';

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'website',
      locale: isArabic ? 'ar_EG' : 'en_US',
    },
  };
}

export default async function ContactPage({ params }: ContactPageProps) {
  const { locale } = await params;

  if (!isValidLocale(locale)) {
    notFound();
  }

  return <ContactView locale={locale} />;
}
