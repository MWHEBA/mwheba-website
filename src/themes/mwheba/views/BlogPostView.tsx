import Link from 'next/link';
import styles from './views.module.css';
import type { Locale } from '@/shared/lib/i18n';

export interface BlogPostDetailData {
  id: string | number;
  title: string;
  slug: string;
  author: string;
  publishedAt?: string | null;
  category: string;
  categoryLabel: string;
  readingTimeMinutes: number;
  excerpt?: string | null;
  coverImageUrl: string;
  coverImageAlt: string;
  content: string;
  tags: string[];
}

export interface BlogPostViewProps {
  locale: Locale;
  slug: string;
  post: BlogPostDetailData;
  shouldServeDraft: boolean;
}

export function BlogPostView({ locale, slug, post, shouldServeDraft }: BlogPostViewProps) {
  const isArabic = locale === 'ar';

  return (
    <article className={`blog-post-detail-wrapper ${styles.blogWrapper}`}>
      {/* Draft Mode Active Inspection Banner */}
      {shouldServeDraft && (
        <aside role="alert" className={styles.draftBanner}>
          <div className={styles.draftBannerContent}>
            <span>⚠️</span>
            <span>
              {isArabic
                ? 'وضع معاينة المقال (Draft Preview Mode) - أنت تستعرض مسودة مقال غير منشورة للعامة'
                : 'Article Draft Preview Mode - Viewing unpublished draft'}
            </span>
          </div>
          <Link href={`/api/exit-preview?redirect=/${locale}/blog/${slug}`} className={styles.draftExitLink}>
            {isArabic ? 'إنهاء وضع المعاينة ✕' : 'Exit Preview ✕'}
          </Link>
        </aside>
      )}

      {/* Article Header */}
      <header className={styles.postHeader}>
        <div className={`container ${styles.postContainer}`}>
          {/* Back Navigation Link */}
          <div className={styles.postBackWrap}>
            <Link href={`/${locale}/blog`} className={styles.postBackLink}>
              <span aria-hidden="true">{isArabic ? '→' : '←'}</span>
              <span>{isArabic ? 'العودة لجميع المقالات والرؤى' : 'Back to All Articles'}</span>
            </Link>
          </div>

          {/* Metadata Row: Category & Reading Time */}
          <div className={styles.postMetaRow}>
            <span className={styles.postCategoryBadge}>
              {post.categoryLabel}
            </span>
            <span className={styles.postReadTime}>
              {isArabic ? `⏱️ ${post.readingTimeMinutes} دقائق قراءة` : `⏱️ ${post.readingTimeMinutes} min read`}
            </span>
            {post.publishedAt && (
              <>
                <span className={styles.postMetaDot}>•</span>
                <span className={styles.postPublishedAt}>{post.publishedAt}</span>
              </>
            )}
          </div>

          {/* Article Title */}
          <h1 className={styles.postTitle}>
            {post.title}
          </h1>

          {/* Author Byline */}
          <div className={styles.postBylineRow}>
            <span className={styles.postBylineText}>
              {isArabic ? `بقلم: ${post.author}` : `By ${post.author}`}
            </span>
          </div>
        </div>
      </header>

      {/* Article Content Area */}
      <main className={`container ${styles.postMain}`}>
        {/* Cover Image */}
        <div className={styles.postCoverWrap}>
          {post.coverImageUrl ? (
            <img
              src={post.coverImageUrl}
              alt={post.coverImageAlt}
              className={styles.postCoverImg}
            />
          ) : (
            <div className={styles.postCoverPlaceholder}>
              <p className={styles.postCoverAlt}>{post.coverImageAlt}</p>
            </div>
          )}
        </div>

        {/* Executive Excerpt Callout */}
        <div className={styles.postExcerpt}>
          {post.excerpt}
        </div>

        {/* Full Article Body */}
        <div className={styles.postBody}>
          {post.content}
        </div>

        {/* Tags */}
        {post.tags && post.tags.length > 0 && (
          <div className={styles.postTagsRow}>
            <span className={styles.postTagsLabel}>
              {isArabic ? 'الكلمات المفتاحية:' : 'Tags:'}
            </span>
            {post.tags.map((tag: string, idx: number) => (
              <span key={idx} className={styles.postTagChip}>
                #{tag}
              </span>
            ))}
          </div>
        )}

        {/* Author Bio Box */}
        <div className={styles.postAuthorBox}>
          <div className={styles.postAuthorAvatar}>
            M
          </div>
          <div>
            <h4 className={styles.postAuthorName}>
              {post.author}
            </h4>
            <p className={styles.postAuthorBio}>
              {isArabic
                ? 'فريق الاستشارات التحريرية والتحليل الاستراتيجي في وكالة موهبة للدعاية والإعلان.'
                : 'Strategic research and creative editorial team at MWHEBA Agency.'}
            </p>
          </div>
        </div>

        {/* Footer Navigation */}
        <div className={styles.postFooterNav}>
          <Link href={`/${locale}/blog`} className={styles.postFooterBackLink}>
            <span aria-hidden="true">{isArabic ? '→' : '←'}</span>
            <span>{isArabic ? 'العودة لجميع المقالات' : 'Back to All Articles'}</span>
          </Link>

          <Link href={`/${locale}/contact`} className={styles.postFooterCtaLink}>
            {isArabic ? 'تواصل مع فريقنا' : 'Connect with Us'}
          </Link>
        </div>
      </main>
    </article>
  );
}
