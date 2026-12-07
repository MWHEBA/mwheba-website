import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { draftMode, headers } from 'next/headers';
import Link from 'next/link';
import { isValidLocale, type Locale } from '@/shared/lib/i18n';
import { getPayloadClient } from '@/lib/payload';
import { hasRole } from '@/modules/identity/access/roles';
import { getMerchantProfile } from '@/modules/identity/services/merchantProfile';
import styles from '../../storefront.module.css';

interface CaseStudyPageProps {
  params: Promise<{
    locale: string;
    slug: string;
  }>;
}

export async function generateMetadata({ params }: CaseStudyPageProps): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isValidLocale(locale)) return {};

  const isArabic = locale === 'ar';
  const payload = await getPayloadClient();

  try {
    const res = await payload.find({
      collection: 'portfolio-projects',
      where: {
        and: [
          { slug: { equals: slug } },
          { _status: { equals: 'published' } },
        ],
      },
      locale: locale as Locale,
      limit: 1,
    });

    if (res.docs?.[0]) {
      const doc = res.docs[0];
      const profile = await getMerchantProfile();
      const brandName = isArabic ? profile.storeNameAr : profile.storeNameEn;
      const title = `${doc.title} | ${brandName}`;
      const description = doc.summary || '';

      return {
        title,
        description,
        openGraph: {
          title,
          description,
          type: 'article',
          locale: isArabic ? 'ar_EG' : 'en_US',
        },
      };
    }
  } catch (e) {
    // ignore
  }

  return {};
}

export default async function CaseStudyDetailPage({ params }: CaseStudyPageProps) {
  const { locale, slug } = await params;

  if (!isValidLocale(locale)) {
    notFound();
  }

  const isArabic = locale === 'ar';
  const { isEnabled: isDraftModeCookieActive } = await draftMode();
  const payload = await getPayloadClient();

  // Defense-in-depth: Re-verify editor session on draft render
  let isAuthorizedEditor = false;
  if (isDraftModeCookieActive) {
    try {
      const reqHeaders = await headers();
      const { user } = await payload.auth({ headers: reqHeaders });
      if (user && hasRole(user, ['super_admin', 'marketer'])) {
        isAuthorizedEditor = true;
      }
    } catch {
      isAuthorizedEditor = false;
    }
  }

  const shouldServeDraft = isDraftModeCookieActive && isAuthorizedEditor;

  const whereCondition: any = shouldServeDraft
    ? { slug: { equals: slug } }
    : {
        and: [
          { slug: { equals: slug } },
          { _status: { equals: 'published' } },
        ],
      };

  let project: any = null;

  try {
    const res = await payload.find({
      collection: 'portfolio-projects',
      where: whereCondition,
      locale: locale as Locale,
      draft: shouldServeDraft,
      limit: 1,
    });

    if (res.docs && res.docs.length > 0) {
      const doc = res.docs[0];
      project = {
        title: doc.title,
        clientName: doc.clientName,
        industry: doc.industry,
        serviceCategory: doc.serviceCategory,
        categoryLabel:
          doc.serviceCategory === 'branding'
            ? isArabic ? 'الهوية البصرية' : 'Branding & Identity'
            : doc.serviceCategory === 'digital_marketing'
            ? isArabic ? 'التسويق الرقمي' : 'Digital Marketing'
            : doc.serviceCategory === 'corporate_gifts'
            ? isArabic ? 'الهدايا المؤسسية' : 'Corporate Gifts'
            : isArabic ? 'الإنتاج المرئي' : 'Media Production',
        projectDate: doc.projectDate,
        summary: doc.summary,
        coverImageUrl: doc.coverImageUrl || doc.coverImage?.url || '',
        coverImageAlt: doc.coverImageAlt || doc.title,
        results: doc.results?.map((r: any) => ({ metric: r.metric, label: r.label })) || [],
        deliverables: doc.deliverables?.map((d: any) => ({ item: d.item })) || [],
        narrative: doc.narrative,
        gallery: doc.gallery?.map((g: any) => ({
          imageUrl: g.imageUrl || g.image?.url || '',
          alt: g.alt || doc.title,
          caption: g.caption || '',
        })) || [],
      };
    }
  } catch (error) {
    console.error('Error fetching case study project:', error);
  }

  // Strict 404 for unapproved, unpublished, or non-existent projects
  if (!project) {
    notFound();
  }

  return (
    <article className={`case-study-page-wrapper ${styles.pageBgPrimary}`}>
      {/* Draft Mode Active Inspection Banner */}
      {shouldServeDraft && (
        <aside role="alert" className={styles.draftBanner}>
          <div className={styles.draftBannerContent}>
            <span>⚠️</span>
            <span>
              {isArabic
                ? 'وضع معاينة دراسة الحالة (Draft Preview Mode) - أنت تستعرض مسودة غير منشورة للعامة'
                : 'Case Study Draft Preview Mode - Viewing unpublished draft'}
            </span>
          </div>
          <Link href={`/api/exit-preview?redirect=/${locale}/portfolio/${slug}`} className={styles.draftExitLink}>
            {isArabic ? 'إنهاء وضع المعاينة ✕' : 'Exit Preview ✕'}
          </Link>
        </aside>
      )}

      {/* Case Study Header */}
      <header className={styles.caseHeader}>
        <div className={`container ${styles.caseContainer}`}>
          {/* Back Navigation Link */}
          <div className={styles.caseBackWrap}>
            <Link href={`/${locale}/portfolio`} className={styles.caseBackLink}>
              <span aria-hidden="true">{isArabic ? '→' : '←'}</span>
              <span>{isArabic ? 'العودة لجميع الأعمال ودراسات الحالة' : 'Back to All Case Studies'}</span>
            </Link>
          </div>

          {/* Metadata Row: Category & Client */}
          <div className={styles.caseMetaRow}>
            <span className={styles.caseCategoryBadge}>
              {project.categoryLabel}
            </span>
            <span className={styles.caseClientName}>
              {project.clientName}
            </span>
            {project.projectDate && (
              <>
                <span className={styles.caseMetaDot}>•</span>
                <span className={styles.caseDate}>{project.projectDate}</span>
              </>
            )}
          </div>

          {/* Case Study Title */}
          <h1 className={styles.caseTitle}>
            {project.title}
          </h1>

          {/* Executive Summary */}
          <p className={styles.caseSummary}>
            {project.summary}
          </p>
        </div>
      </header>

      {/* Case Study Body & Sections */}
      <main className={`container ${styles.caseMain}`}>
        {/* Visual Cover Asset */}
        <div className={styles.caseCoverWrap}>
          {project.coverImageUrl ? (
            <img
              src={project.coverImageUrl}
              alt={project.coverImageAlt}
              className={styles.caseCoverImg}
            />
          ) : (
            <div className={styles.caseCoverPlaceholder}>
              <p className={styles.caseCoverAlt}>{project.coverImageAlt}</p>
            </div>
          )}
        </div>

        {/* Results & Metrics Grid */}
        {project.results && project.results.length > 0 && (
          <section aria-labelledby="case-study-results-heading" className={styles.resultsBox}>
            <h2 id="case-study-results-heading" className={styles.resultsHeading}>
              {isArabic ? 'النتائج المحققة ومؤشرات الأداء' : 'Measurable Impact & Key Results'}
            </h2>
            <div className={styles.resultsGrid}>
              {project.results.map((r: any, idx: number) => (
                <div key={idx} className={styles.resultItem}>
                  <div className={styles.resultMetric}>
                    {r.metric}
                  </div>
                  <div className={styles.resultLabel}>
                    {r.label}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Deliverables List */}
        {project.deliverables && project.deliverables.length > 0 && (
          <section aria-labelledby="case-study-deliverables-heading" className={styles.caseSection}>
            <h2 id="case-study-deliverables-heading" className={styles.caseSectionTitle}>
              {isArabic ? 'مخرجات المشروع ونطاق التنفيذ' : 'Project Deliverables & Scope'}
            </h2>
            <ul className={styles.caseDeliverablesGrid}>
              {project.deliverables.map((d: any, idx: number) => (
                <li key={idx} className={styles.caseDeliverableItem}>
                  <span className={styles.caseDeliverableCheck}>
                    ✓
                  </span>
                  <span>{d.item}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Strategic Narrative Story */}
        {project.narrative && (
          <section aria-labelledby="case-study-narrative-heading" className={styles.caseSection}>
            <h2 id="case-study-narrative-heading" className={styles.caseSectionTitle}>
              {isArabic ? 'قصة التحول والاستراتيجية المنفذة' : 'Strategic Transformation Story'}
            </h2>
            <div className={styles.caseNarrative}>
              {project.narrative}
            </div>
          </section>
        )}

        {/* Visual Gallery */}
        {project.gallery && project.gallery.length > 0 && (
          <section aria-labelledby="case-study-gallery-heading" className={styles.caseSection}>
            <h2 id="case-study-gallery-heading" className={styles.caseSectionTitle}>
              {isArabic ? 'معرض الصور والمخرجات المرئية' : 'Visual Gallery & Assets'}
            </h2>
            <div className={styles.caseGalleryGrid}>
              {project.gallery.map((g: any, idx: number) => (
                <figure key={idx} className={styles.caseGalleryFigure}>
                  <div className={styles.caseGalleryFrame}>
                    {g.imageUrl ? (
                      <img
                        src={g.imageUrl}
                        alt={g.alt}
                        loading="lazy"
                        className={styles.caseGalleryImg}
                      />
                    ) : (
                      <span className={styles.caseGalleryFallback}>
                        {g.alt}
                      </span>
                    )}
                  </div>
                  {g.caption && (
                    <figcaption className={styles.caseGalleryCaption}>
                      {g.caption}
                    </figcaption>
                  )}
                </figure>
              ))}
            </div>
          </section>
        )}

        {/* Back Link & Bottom Action */}
        <div className={styles.caseFooterNav}>
          <Link href={`/${locale}/portfolio`} className={styles.caseFooterBackLink}>
            <span aria-hidden="true">{isArabic ? '→' : '←'}</span>
            <span>{isArabic ? 'العودة لجميع المشروعات' : 'Back to All Projects'}</span>
          </Link>

          <Link href={`/${locale}/contact`} className={styles.caseFooterCtaLink}>
            {isArabic ? 'ابدأ مشروعك معنا' : 'Start Your Project With Us'}
          </Link>
        </div>
      </main>
    </article>
  );
}
