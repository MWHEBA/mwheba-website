import Link from 'next/link';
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
    <article className="blog-post-detail-wrapper" style={{ backgroundColor: 'var(--bg-primary)' }}>
      {/* Draft Mode Active Inspection Banner */}
      {shouldServeDraft && (
        <aside
          role="alert"
          style={{
            backgroundColor: 'var(--status-warning-bg)',
            borderBottom: '1px solid var(--status-warning)',
            padding: '0.75rem 1.5rem',
            fontSize: '0.8125rem',
            color: 'var(--status-warning)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.75rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600 }}>
            <span>⚠️</span>
            <span>
              {isArabic
                ? 'وضع معاينة المقال (Draft Preview Mode) - أنت تستعرض مسودة مقال غير منشورة للعامة'
                : 'Article Draft Preview Mode - Viewing unpublished draft'}
            </span>
          </div>
          <Link
            href={`/api/exit-preview?redirect=/${locale}/blog/${slug}`}
            style={{
              padding: '0.25rem 0.65rem',
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--status-warning)',
              borderRadius: 'var(--radius-sm)',
              color: 'var(--status-warning)',
              fontWeight: 700,
              textDecoration: 'none',
              fontSize: '0.75rem',
            }}
          >
            {isArabic ? 'إنهاء وضع المعاينة ✕' : 'Exit Preview ✕'}
          </Link>
        </aside>
      )}

      {/* Article Header */}
      <header
        style={{
          backgroundColor: 'var(--bg-secondary)',
          borderBottom: '1px solid var(--border-default)',
          paddingBlock: '4rem 4.5rem',
        }}
      >
        <div className="container" style={{ maxWidth: '850px', marginInline: 'auto', paddingInline: '1.5rem' }}>
          {/* Back Navigation Link */}
          <div style={{ marginBottom: '2rem' }}>
            <Link
              href={`/${locale}/blog`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                fontSize: '0.875rem',
                fontWeight: 600,
                color: 'var(--brand-primary)',
                textDecoration: 'none',
              }}
            >
              <span aria-hidden="true">{isArabic ? '→' : '←'}</span>
              <span>{isArabic ? 'العودة لجميع المقالات والرؤى' : 'Back to All Articles'}</span>
            </Link>
          </div>

          {/* Metadata Row: Category & Reading Time */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1.25rem' }}>
            <span
              style={{
                display: 'inline-block',
                padding: '0.25rem 0.75rem',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--brand-primary-dark)',
                color: 'var(--text-inverted)',
                fontSize: '0.8125rem',
                fontWeight: 700,
              }}
            >
              {post.categoryLabel}
            </span>
            <span style={{ fontSize: '0.875rem', color: 'var(--text-muted)', fontWeight: 600 }}>
              {isArabic ? `⏱️ ${post.readingTimeMinutes} دقائق قراءة` : `⏱️ ${post.readingTimeMinutes} min read`}
            </span>
            {post.publishedAt && (
              <>
                <span style={{ color: 'var(--border-strong)' }}>•</span>
                <span style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>{post.publishedAt}</span>
              </>
            )}
          </div>

          {/* Article Title */}
          <h1
            style={{
              fontSize: 'clamp(2.1rem, 4.5vw, 3.2rem)',
              fontWeight: 700,
              lineHeight: 1.25,
              letterSpacing: '-0.02em',
              color: 'var(--brand-primary-dark)',
              margin: '0 0 1.5rem',
            }}
          >
            {post.title}
          </h1>

          {/* Author Byline */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span style={{ fontSize: '0.9375rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
              {isArabic ? `بقلم: ${post.author}` : `By ${post.author}`}
            </span>
          </div>
        </div>
      </header>

      {/* Article Content Area */}
      <main className="container" style={{ maxWidth: '850px', marginInline: 'auto', paddingInline: '1.5rem', paddingBlock: '4rem 6rem' }}>
        {/* Cover Image */}
        <div
          style={{
            borderRadius: 'var(--radius-md)',
            overflow: 'hidden',
            border: '1px solid var(--border-default)',
            backgroundColor: 'var(--bg-muted)',
            marginBottom: '3rem',
            aspectRatio: '16/9',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {post.coverImageUrl ? (
            <img
              src={post.coverImageUrl}
              alt={post.coverImageAlt}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                display: 'block',
              }}
            />
          ) : (
            <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
              <p style={{ margin: 0, fontSize: '1rem', fontWeight: 600 }}>{post.coverImageAlt}</p>
            </div>
          )}
        </div>

        {/* Executive Excerpt Callout */}
        <div
          style={{
            backgroundColor: 'var(--bg-secondary)',
            borderInlineStart: '4px solid var(--brand-primary)',
            padding: '1.5rem 1.75rem',
            borderRadius: 'var(--radius-sm)',
            marginBottom: '3rem',
            fontSize: '1.125rem',
            lineHeight: 1.75,
            color: 'var(--text-primary)',
            fontWeight: 600,
          }}
        >
          {post.excerpt}
        </div>

        {/* Full Article Body */}
        <div
          style={{
            fontSize: '1.125rem',
            lineHeight: 1.9,
            color: 'var(--text-secondary)',
            whiteSpace: 'pre-line',
            marginBottom: '4rem',
          }}
        >
          {post.content}
        </div>

        {/* Tags */}
        {post.tags && post.tags.length > 0 && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.5rem',
              paddingBlock: '1.5rem',
              borderTop: '1px solid var(--border-subtle)',
              borderBottom: '1px solid var(--border-subtle)',
              marginBottom: '3.5rem',
            }}
          >
            <span style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--text-primary)', marginInlineEnd: '0.5rem' }}>
              {isArabic ? 'الكلمات المفتاحية:' : 'Tags:'}
            </span>
            {post.tags.map((tag: string, idx: number) => (
              <span
                key={idx}
                style={{
                  padding: '0.25rem 0.65rem',
                  backgroundColor: 'var(--bg-muted)',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '0.8125rem',
                  color: 'var(--text-secondary)',
                  fontWeight: 600,
                }}
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        {/* Author Bio Box */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '1.5rem',
            padding: '2rem',
            backgroundColor: 'var(--bg-secondary)',
            border: '1px solid var(--border-default)',
            borderRadius: 'var(--radius-md)',
            marginBottom: '4rem',
          }}
        >
          <div
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '50%',
              backgroundColor: 'var(--brand-primary)',
              color: 'var(--text-inverted)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 700,
              fontSize: '1.25rem',
              flexShrink: 0,
            }}
          >
            M
          </div>
          <div>
            <h4 style={{ margin: '0 0 0.35rem', fontSize: '1.0625rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              {post.author}
            </h4>
            <p style={{ margin: 0, fontSize: '0.875rem', lineHeight: 1.6, color: 'var(--text-muted)' }}>
              {isArabic
                ? 'فريق الاستشارات التحريرية والتحليل الاستراتيجي في وكالة موهبة للدعاية والإعلان.'
                : 'Strategic research and creative editorial team at MWHEBA Agency.'}
            </p>
          </div>
        </div>

        {/* Footer Navigation */}
        <div
          style={{
            borderTop: '1px solid var(--border-default)',
            paddingTop: '2.5rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '1rem',
          }}
        >
          <Link
            href={`/${locale}/blog`}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              fontSize: '0.9375rem',
              fontWeight: 700,
              color: 'var(--brand-primary)',
              textDecoration: 'none',
            }}
          >
            <span aria-hidden="true">{isArabic ? '→' : '←'}</span>
            <span>{isArabic ? 'العودة لجميع المقالات' : 'Back to All Articles'}</span>
          </Link>

          <Link
            href={`/${locale}/contact`}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0.75rem 1.5rem',
              backgroundColor: 'var(--brand-primary)',
              color: 'var(--text-inverted)',
              borderRadius: 'var(--radius-sm)',
              fontWeight: 700,
              fontSize: '0.875rem',
              textDecoration: 'none',
            }}
          >
            {isArabic ? 'تواصل مع فريقنا' : 'Connect with Us'}
          </Link>
        </div>
      </main>
    </article>
  );
}
