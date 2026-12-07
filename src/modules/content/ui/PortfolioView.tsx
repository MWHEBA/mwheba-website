'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import styles from './content.module.css';

export interface PortfolioItem {
  id: string | number;
  slug: string;
  title: string;
  clientName: string;
  industry?: string;
  serviceCategory: 'branding' | 'digital_marketing' | 'corporate_gifts' | 'media_production';
  projectDate?: string;
  featured?: boolean;
  summary: string;
  coverImageUrl?: string;
  coverImageAlt: string;
  deliverables?: Array<{ item: string }>;
  results?: Array<{ metric: string; label: string }>;
}

interface PortfolioViewProps {
  locale: string;
  projects: PortfolioItem[];
}

export function PortfolioView({ locale, projects }: PortfolioViewProps) {
  const isArabic = locale === 'ar';
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  const categories = useMemo(() => [
    { id: 'all', label: isArabic ? 'جميع المشاريع' : 'All Projects' },
    { id: 'branding', label: isArabic ? 'الهوية البصرية' : 'Branding & Identity' },
    { id: 'digital_marketing', label: isArabic ? 'التسويق الرقمي' : 'Digital Marketing' },
    { id: 'corporate_gifts', label: isArabic ? 'الهدايا والمطبوعات' : 'Corporate Gifts' },
    { id: 'media_production', label: isArabic ? 'الإنتاج المرئي' : 'Media Production' },
  ], [isArabic]);

  const filteredProjects = useMemo(() => {
    if (selectedCategory === 'all') return projects;
    return projects.filter((p) => p.serviceCategory === selectedCategory);
  }, [projects, selectedCategory]);

  return (
    <div className={`portfolio-showcase-container ${styles.listingContainer}`}>
      {/* Category Filter Pills */}
      <div
        role="tablist"
        aria-label={isArabic ? 'تصفية المشاريع حسب التصنيف' : 'Filter projects by category'}
        className={styles.filterTabs}
      >
        {categories.map((cat) => {
          const isActive = selectedCategory === cat.id;
          const count = cat.id === 'all'
            ? projects.length
            : projects.filter((p) => p.serviceCategory === cat.id).length;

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

      {/* Projects Grid */}
      {filteredProjects.length === 0 ? (
        <div className={styles.emptyState}>
          <p className={styles.emptyText}>
            {isArabic
              ? 'لا توجد مشاريع مسجلة في هذا التصنيف حاليًا.'
              : 'No projects registered in this category at this time.'}
          </p>
        </div>
      ) : (
        <div className={styles.cardGrid}>
          {filteredProjects.map((project) => {
            const projectHref = `/${locale}/portfolio/${project.slug}`;
            const primaryResult = project.results?.[0];

            return (
              <article
                key={project.id}
                className={`portfolio-card reveal-on-scroll ${styles.card}`}
                data-aos="fade-up-sm"
                data-testid={`portfolio-card-${project.slug}`}
              >
                {/* Visual Cover Asset */}
                <Link
                  href={projectHref}
                  className={styles.cardCoverLink}
                >
                  {project.coverImageUrl ? (
                    <img
                      src={project.coverImageUrl}
                      alt={project.coverImageAlt}
                      loading="lazy"
                      className={styles.cardCoverImg}
                    />
                  ) : (
                    <div className={styles.cardCoverPlaceholder}>
                      <span>{project.coverImageAlt}</span>
                    </div>
                  )}

                  {/* Category Pill Tag */}
                  <span className={styles.cardCategoryPill}>
                    {project.serviceCategory === 'branding' && (isArabic ? 'هوية بصرية' : 'Branding')}
                    {project.serviceCategory === 'digital_marketing' && (isArabic ? 'تسويق رقمي' : 'Marketing')}
                    {project.serviceCategory === 'corporate_gifts' && (isArabic ? 'هدايا مؤسسية' : 'Corporate Gifts')}
                    {project.serviceCategory === 'media_production' && (isArabic ? 'إنتاج مرئي' : 'Media')}
                  </span>
                </Link>

                {/* Card Content */}
                <div className={styles.cardBody}>
                  {/* Client & Industry Label */}
                  <div className={`${styles.cardMetaRow} ${styles.cardMetaBetween}`}>
                    <span>{project.clientName}</span>
                    {project.industry && <span>{project.industry}</span>}
                  </div>

                  {/* Title */}
                  <h3 className={styles.cardTitle}>
                    <Link
                      href={projectHref}
                      className={styles.cardTitleLink}
                    >
                      {project.title}
                    </Link>
                  </h3>

                  {/* Summary */}
                  <p className={styles.cardExcerpt}>
                    {project.summary}
                  </p>

                  {/* Metric Result Highlight (if available) */}
                  {primaryResult && (
                    <div className={styles.metricBox}>
                      <span className={styles.metricValue}>
                        {primaryResult.metric}
                      </span>
                      <span className={styles.metricLabel}>
                        {primaryResult.label}
                      </span>
                    </div>
                  )}

                  {/* Deliverables Tags */}
                  {project.deliverables && project.deliverables.length > 0 && (
                    <div className={styles.deliverablesRow}>
                      {project.deliverables.slice(0, 3).map((d, idx) => (
                        <span
                          key={idx}
                          className={styles.deliverableTag}
                        >
                          {d.item}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Action Link */}
                  <div className={styles.cardFooter}>
                    <Link
                      href={projectHref}
                      className={styles.cardReadLink}
                    >
                      <span>{isArabic ? 'استعراض دراسة الحالة' : 'View Case Study'}</span>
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
