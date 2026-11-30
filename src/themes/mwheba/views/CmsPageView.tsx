import Link from 'next/link';
import type { ComponentProps } from 'react';
import { BlockRenderer } from '@/modules/content/ui/BlockRenderer';
import type { Locale } from '@/shared/lib/i18n';

export interface CmsPageViewProps {
  locale: Locale;
  pageSlug: string;
  shouldServeDraft: boolean;
  blocks: ComponentProps<typeof BlockRenderer>['blocks'];
}

export function CmsPageView({ locale, pageSlug, shouldServeDraft, blocks }: CmsPageViewProps) {
  const isArabic = locale === 'ar';

  return (
    <article className="cms-page-wrapper">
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
                ? 'وضع معاينة المسودة (Draft Preview Mode) - أنت تستعرض مسودة غير منشورة للعامة'
                : 'Draft Preview Mode Active - Viewing unpublished editor draft'}
            </span>
          </div>

          <Link
            href={`/api/exit-preview?redirect=/${locale}/${pageSlug}`}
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

      {/* Render Localized Blocks Sequence */}
      <BlockRenderer blocks={blocks} locale={locale} />
    </article>
  );
}
