import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { isValidLocale, type Locale } from '@/shared/lib/i18n';
import { getPayloadClient } from '@/lib/payload';
import { PortfolioView, type PortfolioItem } from '@/modules/content/ui/PortfolioView';
import { getMerchantProfile } from '@/modules/identity/services/merchantProfile';
import styles from '../storefront.module.css';

interface PortfolioPageProps {
  params: Promise<{
    locale: string;
  }>;
}

export async function generateMetadata({ params }: PortfolioPageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isValidLocale(locale)) return {};

  const isArabic = locale === 'ar';
  const profile = await getMerchantProfile();
  const brandName = isArabic ? profile.storeNameAr : profile.storeNameEn;
  const title = isArabic
    ? `أعمالنا ودراسات الحالة | ${brandName}`
    : `Our Portfolio & Case Studies | ${brandName}`;
  const description = profile.isConfigured
    ? (isArabic ? profile.descriptionAr : profile.descriptionEn)
    : isArabic
      ? `استكشف مشروعاتنا وقصص نجاح عملائنا في ${brandName}.`
      : `Explore our portfolio and client case studies at ${brandName}.`;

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

export default async function PortfolioPage({ params }: PortfolioPageProps) {
  const { locale } = await params;

  if (!isValidLocale(locale)) {
    notFound();
  }

  const isArabic = locale === 'ar';
  const payload = await getPayloadClient();

  let projects: PortfolioItem[] = [];

  try {
    const res = await payload.find({
      collection: 'portfolio-projects',
      where: {
        _status: { equals: 'published' },
      },
      locale: locale as Locale,
      sort: '-createdAt',
      limit: 50,
    });

    if (res.docs && res.docs.length > 0) {
      projects = res.docs.map((doc: any) => ({
        id: doc.id,
        slug: doc.slug,
        title: doc.title,
        clientName: doc.clientName,
        industry: doc.industry,
        serviceCategory: doc.serviceCategory || 'branding',
        projectDate: doc.projectDate,
        featured: doc.featured,
        summary: doc.summary,
        coverImageUrl: doc.coverImageUrl || doc.coverImage?.url || '',
        coverImageAlt: doc.coverImageAlt || doc.title,
        deliverables: doc.deliverables?.map((d: any) => ({ item: d.item })) || [],
        results: doc.results?.map((r: any) => ({ metric: r.metric, label: r.label })) || [],
      }));
    }
  } catch (error) {
    console.error('Error querying portfolio projects:', error);
  }

  return (
    <div className={`portfolio-page-wrapper ${styles.pageBgPrimary}`}>
      {/* Header Banner */}
      <section className={styles.hubHeader}>
        <div className={`container ${styles.hubHeaderContainer}`}>
          <span className={styles.hubEyebrow}>
            {isArabic ? 'سجل الإنجاز والتحول المؤسسي' : 'Proven Track Record & Client ROI'}
          </span>
          <h1 className={styles.hubTitle}>
            {isArabic ? 'أعمالنا ودراسات الحالة' : 'Portfolio & Case Studies'}
          </h1>
          <p className={styles.hubSubtitle}>
            {isArabic
              ? 'نماذج واقعية من شراكاتنا مع الشركات والمؤسسات لتطوير الهوية التجارية، وتصنيع الهدايا الترويجية الراقية، وقيادة حملات التسويق الرقمي.'
              : 'Measurable impact delivered for forward-thinking enterprises across branding, executive merchandise, and growth marketing campaigns.'}
          </p>
        </div>
      </section>

      {/* Main Content Area */}
      <main className={`container ${styles.hubMain}`}>
        {projects.length === 0 ? (
          <div data-testid="portfolio-empty-state" className={styles.emptyStateCard}>
            <h2 className={styles.emptyStateTitle}>
              {isArabic ? 'لا توجد دراسات حالة منشورة حاليًا' : 'No Published Case Studies Currently'}
            </h2>
            <p className={styles.emptyStateDesc}>
              {isArabic
                ? 'يتم حالياً مراجعة وتوثيق المشاريع المعتمدة عبر لوحة الإدارة تمهيداً لنشرها للعامة.'
                : 'Approved case studies and portfolio records are currently being curated in the CMS.'}
            </p>
          </div>
        ) : (
          <PortfolioView locale={locale} projects={projects} />
        )}
      </main>

      {/* Bottom CTA Section */}
      <section className={styles.darkCtaSection}>
        <div className={`container ${styles.darkCtaInner}`}>
          <h2 className={styles.darkCtaTitle}>
            {isArabic ? 'هل أنت مستعد لبدء قصة نجاح علامتك التالية؟' : 'Ready to Craft Your Next Brand Success Story?'}
          </h2>
          <p className={styles.darkCtaDesc}>
            {isArabic
              ? 'تواصل مع فريقنا الاستشاري لبحث متطلبات علامتك التجارية، أو تصفح متجرنا للهدايا المؤسسية المخصصة.'
              : 'Consult with our senior creative and marketing team or browse our catalog of precision-customized corporate merchandise.'}
          </p>
          <div className={styles.darkCtaActions}>
            <Link href={`/${locale}/store`} className={styles.darkCtaPrimary}>
              {isArabic ? 'استكشف متجر الهدايا المؤسسية' : 'Explore Corporate Merchandise'}
            </Link>
            <Link href={`/${locale}/contact`} className={styles.darkCtaSecondary}>
              {isArabic ? 'طلب استشارة مخصصة' : 'Request a Custom Consultation'}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
