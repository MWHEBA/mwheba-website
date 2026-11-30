import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isValidLocale, locales } from '@/shared/lib/i18n';
import { AboutView } from '@/themes/active';

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isValidLocale(locale)) return {};

  const isArabic = locale === 'ar';
  const title = isArabic
    ? 'عن موهبة | وكالة موهبة للحلول الإبداعية والإنتاجية'
    : 'About Us | MWHEBA Agency Creative Solutions';
  const description = isArabic
    ? 'تعرف على وكالة موهبة للحلول الإبداعية: قصة تأسيسنا في الإسكندرية، رؤيتنا الاستراتيجية، قيمنا المؤسسية، وفريق عملنا المتخصص في بناء العلامات التجارية والمنصات الرقمية.'
    : 'Learn about MWHEBA Agency: Founded in Alexandria, Egypt. Our strategic vision, institutional values, leadership team, and proven track record across branding, web engineering, and media.';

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

export default async function AboutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!isValidLocale(locale)) {
    notFound();
  }

  return <AboutView locale={locale} />;
}
