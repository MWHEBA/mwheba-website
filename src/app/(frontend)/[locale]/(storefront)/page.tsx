import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { isValidLocale } from '@/shared/lib/i18n';
import { HomeView } from '@/themes/active';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isValidLocale(locale)) return {};

  const isArabic = locale === 'ar';
  const title = isArabic
    ? 'وكالة موهبة | العلامات التجارية المبتكرة تبدأ من هنا'
    : 'MWHEBA Agency | Intelligent Brands Start Here';
  const description = isArabic
    ? 'وكالة رائدة في مصر لخدمات تصميم الهوية التجارية، تطوير منصات الويب، إنتاج الوسائط السينمائية، التسويق الرقمي، وتوريد هدايا ومطبوعات الشركات.'
    : 'Leading creative agency in Egypt delivering brand architecture, bespoke web development, media production, performance marketing, and corporate merchandise.';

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

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!isValidLocale(locale)) {
    notFound();
  }

  return <HomeView locale={locale} />;
}
