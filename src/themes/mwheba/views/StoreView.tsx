import type { ComponentProps } from 'react';
import { ProductListingGrid } from '@/modules/catalog/ui/ProductListingGrid';
import type { Locale } from '@/shared/lib/i18n';

export interface StoreViewProps {
  locale: Locale;
  catalog: ComponentProps<typeof ProductListingGrid>['catalog'];
}

export function StoreView({ locale, catalog }: StoreViewProps) {
  return <ProductListingGrid locale={locale} catalog={catalog} />;
}
