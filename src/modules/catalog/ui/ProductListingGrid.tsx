import React from 'react';
import Link from 'next/link';
import { Badge } from '@/shared/ui/primitives';
import type { Locale } from '@/shared/lib/i18n';
import { CATALOG_SEARCH_MAX_LENGTH, catalogHref } from '../services/catalogFilters';
import type { PublicCatalogTerm, PublishedCatalog } from '../services/publishedCatalog';
import styles from './catalog.module.css';

interface ProductListingGridProps {
  locale: Locale;
  catalog: PublishedCatalog;
}

interface TaxonomyFilterProps {
  label: string;
  allLabel: string;
  terms: PublicCatalogTerm[];
  selected?: string;
  getHref: (slug?: string) => string;
}

function TaxonomyFilter({ label, allLabel, terms, selected, getHref }: TaxonomyFilterProps) {
  if (terms.length === 0) return null;

  return (
    <nav aria-label={label}>
      <p className={styles.filterLabel}>{label}</p>
      <ul className={styles.filterList}>
        {[{ id: 0, slug: undefined, title: allLabel }, ...terms].map(({ id, slug, title }) => (
          <li key={id}>
            <Link
              href={getHref(slug)}
              prefetch={false}
              aria-current={selected === slug ? 'true' : undefined}
              className={`${selected === slug ? 'btn-primary' : 'btn-secondary'} btn-sm`}
            >
              {title}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function ProductListingGrid({ locale, catalog }: ProductListingGridProps) {
  const isArabic = locale === 'ar';
  const { products, categories, tags, filters, invalid, totalDocs, totalPages, page } = catalog;
  const categoryById = new Map(categories.map((category) => [category.id, category]));
  const currency = new Intl.NumberFormat(isArabic ? 'ar-EG-u-nu-latn' : 'en-EG', { style: 'currency', currency: 'EGP' });
  const number = new Intl.NumberFormat(isArabic ? 'ar-EG-u-nu-latn' : 'en-US');

  return (
    <div className={`container ${styles.listingContainer}`}>
      <header className={styles.listingHeader}>
        <h1 className={styles.listingTitle}>
          {isArabic ? 'هدايا الشركات والحلول المخصصة' : 'Corporate Merchandise & B2B Solutions'}
        </h1>
      </header>

      <section
        aria-label={isArabic ? 'تصفية المنتجات' : 'Filter products'}
        className={styles.filterBox}
      >
        <TaxonomyFilter
          label={isArabic ? 'الفئات' : 'Categories'}
          allLabel={isArabic ? 'كل الفئات' : 'All categories'}
          terms={categories}
          selected={filters.category}
          getHref={(category) => catalogHref(locale, { ...filters, category, page: 1 })}
        />
        <TaxonomyFilter
          label={isArabic ? 'الوسوم' : 'Tags'}
          allLabel={isArabic ? 'كل الوسوم' : 'All tags'}
          terms={tags}
          selected={filters.tag}
          getHref={(tag) => catalogHref(locale, { ...filters, tag, page: 1 })}
        />
        <form action={catalogHref(locale)} method="get" role="search">
          {filters.category && <input type="hidden" name="category" value={filters.category} />}
          {filters.tag && <input type="hidden" name="tag" value={filters.tag} />}
          <label htmlFor="catalog-search" className={styles.searchLabel}>
            {isArabic ? 'بحث في المنتجات' : 'Search products'}
          </label>
          <div className={styles.searchRow}>
            <input
              key={filters.q}
              id="catalog-search"
              className={`form-input ${styles.searchInput}`}
              type="search"
              name="q"
              defaultValue={filters.q}
              maxLength={CATALOG_SEARCH_MAX_LENGTH}
              required
            />
            <button type="submit" className="btn-primary btn-md">{isArabic ? 'بحث' : 'Search'}</button>
            {filters.q && (
              <Link href={catalogHref(locale, { ...filters, q: undefined, page: 1 })} className="btn-secondary btn-md">
                {isArabic ? 'مسح البحث' : 'Clear search'}
              </Link>
            )}
          </div>
        </form>
      </section>

      {products.length > 0 ? (
        <>
          <p className={styles.resultsCount}>
            {isArabic ? `عدد النتائج: ${number.format(totalDocs)}` : `Results: ${number.format(totalDocs)}`}
          </p>
          <div className={styles.productGrid}>
            {products.map((product) => {
              const isPhysical = product.productType === 'physical';
              const category = typeof product.category === 'number' ? categoryById.get(product.category) : undefined;
              const image = product.media[0];
              return (
                <article
                  key={product.id}
                  className={styles.productCard}
                >
                  <div>
                    {image && (
                      <div className={styles.productThumbWrap}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={image.url}
                          alt={image.alt || product.title}
                          width={image.width ?? undefined}
                          height={image.height ?? undefined}
                          loading="lazy"
                          className={styles.productThumb}
                        />
                      </div>
                    )}
                    <div className={styles.badgeRow}>
                      {category && <Badge variant="neutral">{category.title}</Badge>}
                      {!isPhysical && <Badge variant="success">{isArabic ? 'خدمة مؤسسية' : 'Service'}</Badge>}
                      {isPhysical && product.minOrderQuantity > 1 && (
                        <Badge variant="warning">
                          {isArabic ? `الحد الأدنى: ${number.format(product.minOrderQuantity)} قطعة` : `MOQ: ${number.format(product.minOrderQuantity)} units`}
                        </Badge>
                      )}
                    </div>
                    <h2 className={styles.productTitle}>
                      {product.title}
                    </h2>
                    {product.description && (
                      <p className={styles.productDesc}>
                        {product.description}
                      </p>
                    )}
                  </div>
                  <div className={styles.productFooter}>
                    {product.price !== null && (
                      <div>
                        {product.enableVariants && <span>{isArabic ? 'يبدأ من' : 'From'} </span>}
                        <strong><bdi>{currency.format(product.price)}</bdi></strong>
                        {isPhysical && !product.enableVariants && (
                          <div className={styles.unitPriceNote}>
                            {isArabic ? 'سعر القطعة' : 'Unit price'}
                          </div>
                        )}
                      </div>
                    )}
                    <Link href={`/${locale}/store/${encodeURIComponent(product.slug)}`} className="btn-primary btn-sm">
                      {isArabic ? 'عرض التفاصيل' : 'View details'}
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      ) : (
        <section aria-label={isArabic ? 'نتائج المنتجات' : 'Product results'}>
          <h2>
            {invalid
              ? (isArabic ? 'أحد عوامل التصفية غير صالح أو غير متاح' : 'A filter is invalid or unavailable')
              : (isArabic ? 'لا توجد منتجات مطابقة' : 'No matching products')}
          </h2>
          {(invalid || filters.category || filters.tag || filters.q || page > 1) && (
            <Link href={catalogHref(locale)} className="btn-secondary btn-md">
              {isArabic ? 'عرض كل المنتجات' : 'View all products'}
            </Link>
          )}
        </section>
      )}
      {totalPages > 1 && page <= totalPages && (
        <nav aria-label={isArabic ? 'صفحات المنتجات' : 'Product pages'} className={styles.paginationNav}>
          {page > 1 && (
            <Link href={catalogHref(locale, { ...filters, page: page - 1 })} rel="prev" className="btn-secondary btn-md">
              {isArabic ? 'السابقة' : 'Previous'}
            </Link>
          )}
          <span>
            {isArabic ? `صفحة ${number.format(page)} من ${number.format(totalPages)}` : `Page ${number.format(page)} of ${number.format(totalPages)}`}
          </span>
          {page < totalPages && (
            <Link href={catalogHref(locale, { ...filters, page: page + 1 })} rel="next" className="btn-secondary btn-md">
              {isArabic ? 'التالية' : 'Next'}
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
