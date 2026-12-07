import Link from 'next/link';
import { BlogListingView, type BlogPostItem } from '@/modules/content/ui/BlogListingView';
import styles from './views.module.css';
import type { Locale } from '@/shared/lib/i18n';

export interface BlogListViewProps {
  locale: Locale;
  posts: BlogPostItem[];
}

export function BlogListView({ locale, posts }: BlogListViewProps) {
  const isArabic = locale === 'ar';

  return (
    <div className={`blog-page-wrapper ${styles.blogWrapper}`}>
      {/* Header Banner */}
      <section className={styles.blogHeader}>
        <div className={`container ${styles.blogHeaderContainer}`}>
          <span className={styles.blogEyebrow}>
            {isArabic ? 'الرؤى والتحليلات الاستراتيجية' : 'Strategic Insights & Thought Leadership'}
          </span>
          <h1 className={styles.blogTitle}>
            {isArabic ? 'المدونة والرؤى المعرفية' : 'Agency Insights & Blog'}
          </h1>
          <p className={styles.blogSubtitle}>
            {isArabic
              ? 'مقالات متخصصة ودراسات تحليلية يقدمها خبراؤنا في الهوية التجارية، التسويق الرقمي، الهدايا المؤسسية، واستراتيجيات التوسع في السوق المصري والإقليمي.'
              : 'Actionable analyses, design systems perspectives, and commercial marketing strategies delivered by MWHEBA creative specialists.'}
          </p>
        </div>
      </section>

      {/* Main Content Area */}
      <main className={`container ${styles.blogMain}`}>
        {posts.length === 0 ? (
          <div data-testid="blog-empty-state" className={styles.blogEmptyState}>
            <h2 className={styles.blogEmptyTitle}>
              {isArabic ? 'لا توجد مقالات منشورة حاليًا' : 'No Published Articles Currently'}
            </h2>
            <p className={styles.blogEmptyDesc}>
              {isArabic
                ? 'يتم حالياً إعداد وتحرير مقالات متخصصة عبر لوحة الإدارة تمهيداً لنشرها للعامة.'
                : 'Articles and research pieces are currently being curated in the CMS.'}
            </p>
          </div>
        ) : (
          <BlogListingView locale={locale} posts={posts} />
        )}
      </main>

      {/* Bottom CTA Section */}
      <section className={styles.blogBottomCta}>
        <div className={`container ${styles.blogBottomCtaInner}`}>
          <h2 className={styles.blogBottomCtaTitle}>
            {isArabic ? 'هل تبحث عن استراتيجية تسويقية مخصصة لشركتك؟' : 'Looking for a Tailored Marketing Strategy?'}
          </h2>
          <p className={styles.blogBottomCtaDesc}>
            {isArabic
              ? 'تواصل مع فريقنا الاستشاري لبحث متطلبات علامتك التجارية، أو تصفح معرض أعمالنا ودراسات الحالة.'
              : 'Consult with our senior specialists or explore our verified portfolio and corporate case studies.'}
          </p>
          <div className={styles.blogBottomCtaActions}>
            <Link href={`/${locale}/contact`} className={styles.blogCtaPrimary}>
              {isArabic ? 'تواصل معنا الآن' : 'Contact Our Team'}
            </Link>
            <Link href={`/${locale}/portfolio`} className={styles.blogCtaSecondary}>
              {isArabic ? 'استعرض أعمالنا' : 'Explore Case Studies'}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
