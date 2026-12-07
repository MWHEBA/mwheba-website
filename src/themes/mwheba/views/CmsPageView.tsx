import Link from 'next/link';
import type { ComponentProps } from 'react';
import { BlockRenderer } from '@/modules/content/ui/BlockRenderer';
import type { Locale } from '@/shared/lib/i18n';
import styles from './views.module.css';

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
        <aside role="alert" className={styles.draftBanner}>
          <div className={styles.draftBannerContent}>
            <span>⚠️</span>
            <span>
              {isArabic
                ? 'وضع معاينة المسودة (Draft Preview Mode) - أنت تستعرض مسودة غير منشورة للعامة'
                : 'Draft Preview Mode Active - Viewing unpublished editor draft'}
            </span>
          </div>

          <Link
            href={`/api/exit-preview?redirect=/${locale}/${pageSlug}`}
            className={styles.draftExitLink}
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
