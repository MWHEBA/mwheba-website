import type { ComponentProps } from 'react';
import { ProductDetailView } from '@/modules/catalog/ui/ProductDetailView';
import type { Locale } from '@/shared/lib/i18n';

export interface ProductViewProps {
  product: ComponentProps<typeof ProductDetailView>['product'];
  locale: Locale;
}

export function ProductView({ product, locale }: ProductViewProps) {
  return <ProductDetailView key={product.id} product={product} locale={locale} />;
}
