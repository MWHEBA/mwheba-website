'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import styles from './content.module.css';

export interface BlogPostItem {
  id: string | number;
  slug: string;
  title: string;
  author: string;
  publishedAt?: string;
  category: 'branding' | 'marketing' | 'merchandise' | 'media';
  readingTimeMinutes?: number;
  excerpt: string;
  coverImageUrl?: string;
  coverImageAlt: string;
  tags?: Array<{ tag: string }>;
}

interface BlogListingViewProps {
  locale: string;
  posts: BlogPostItem[];
}

export function BlogListingView({ locale, posts }: BlogListingViewProps) {
  const isArabic = locale === 'ar';
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  const categories = useMemo(
    () => [
      { id: 'all', label: isArabic ? 'جميع المقالات' : 'All Articles' },
      { id: 'branding', label: isArabic ? 'الهوية البصرية' : 'Branding & Identity' },
      { id: 'marketing', label: isArabic ? 'التسويق الرقمي' : 'Digital Marketing' },
      { id: 'merchandise', label: isArabic ? 'الهدايا والطباعة' : 'Corporate Gifts' },
      { id: 'media', label: isArabic ? 'الإنتاج المرئي' : 'Media Production' },
    ],
    [isArabic]
  );

  const filteredPosts = useMemo(() => {
    if (selectedCategory === 'all') return posts;
    return posts.filter((p) => p.category === selectedCategory);
  }, [posts, selectedCategory]);

  return (
    <div className={`blog-listing-container ${styles.listingContainer}`}>
      {/* Category Filter Pills */}
      <div
        role="tablist"
        aria-label={isArabic ? 'تصفية المقالات حسب الموضوع' : 'Filter articles by topic'}
        className={styles.filterTabs}
      >
        {categories.map((cat) => {
          const isActive = selectedCategory === cat.id;
          const count =
            cat.id === 'all'
              ? posts.length
              : posts.filter((p) => p.category === cat.id).length;

          return (
            <button
              key={cat.id}
              role="tab"
              aria-selected={isActive}
              onClick={() => setSelectedCategory(cat.id)}
              className={`${styles.filterTab}${isActive ? ` ${styles.filterTabActive}` : ''}`}
            >
              <span>{cat.label}</span>
              <span className={`${styles.filterCount}${isActive ? ` ${styles.filterCountActive}` : ''}`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Articles Grid */}
      {filteredPosts.length === 0 ? (
        <div
          data-testid="blog-empty-state"
          className={styles.emptyState}
        >
          <h2 className={styles.emptyTitle}>
            {isArabic ? 'لا توجد مقالات منشورة في هذا التصنيف حاليًا' : 'No Published Articles in This Topic'}
          </h2>
          <p className={styles.emptyText}>
            {isArabic
              ? 'يتم حالياً إعداد وتحرير مقالات متخصصة في هذا المجال تمهيداً لنشرها للعامة.'
              : 'Articles and research pieces in this category are currently being curated in the CMS.'}
          </p>
        </div>
      ) : (
        <div className={styles.cardGrid}>
          {filteredPosts.map((post) => {
            const postHref = `/${locale}/blog/${post.slug}`;
            const readingTime = post.readingTimeMinutes || 4;

            return (
              <article
                key={post.id}
                className={`blog-card reveal-on-scroll ${styles.card}`}
                data-aos="fade-up-sm"
                data-testid={`blog-card-${post.slug}`}
              >
                {/* Visual Cover Asset */}
                <Link
                  href={postHref}
                  className={styles.cardCoverLink}
                >
                  {post.coverImageUrl ? (
                    <img
                      src={post.coverImageUrl}
                      alt={post.coverImageAlt}
                      loading="lazy"
                      className={styles.cardCoverImg}
                    />
                  ) : (
                    <div className={styles.cardCoverPlaceholder}>
                      <span>{post.coverImageAlt}</span>
                    </div>
                  )}

                  {/* Category Pill Tag */}
                  <span className={styles.cardCategoryPill}>
                    {post.category === 'branding' && (isArabic ? 'هوية بصرية' : 'Branding')}
                    {post.category === 'marketing' && (isArabic ? 'تسويق رقمي' : 'Marketing')}
                    {post.category === 'merchandise' && (isArabic ? 'هدايا وطباعة' : 'Merchandise')}
                    {post.category === 'media' && (isArabic ? 'إنتاج مرئي' : 'Media')}
                  </span>
                </Link>

                {/* Card Content */}
                <div className={styles.cardBody}>
                  {/* Meta: Reading time & Date */}
                  <div className={styles.cardMetaRow}>
                    <span>
                      {isArabic ? `⏱️ ${readingTime} دقائق قراءة` : `⏱️ ${readingTime} min read`}
                    </span>
                    {post.publishedAt && (
                      <>
                        <span className={styles.cardMetaDot}>•</span>
                        <span>{post.publishedAt}</span>
                      </>
                    )}
                  </div>

                  {/* Title */}
                  <h3 className={styles.cardTitle}>
                    <Link
                      href={postHref}
                      className={styles.cardTitleLink}
                    >
                      {post.title}
                    </Link>
                  </h3>

                  {/* Excerpt */}
                  <p className={styles.cardExcerpt}>
                    {post.excerpt}
                  </p>

                  {/* Author & Read Link */}
                  <div className={styles.cardFooter}>
                    <span className={styles.cardAuthor}>
                      {post.author}
                    </span>
                    <Link
                      href={postHref}
                      className={styles.cardReadLink}
                    >
                      <span>{isArabic ? 'قراءة المقال' : 'Read Article'}</span>
                      <span aria-hidden="true">{isArabic ? '←' : '→'}</span>
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
