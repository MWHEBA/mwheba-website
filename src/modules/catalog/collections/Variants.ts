import type { CollectionConfig } from 'payload';
import { isCatalogManager } from '../../identity/access/roles';
import { catalogSkuField, protectCatalogHistory, useMajorEgpField } from './catalogFields';

export const variantsCollectionOverride = ({
  defaultCollection,
}: {
  defaultCollection: CollectionConfig;
}): CollectionConfig => ({
  ...defaultCollection,
  labels: {
    singular: { ar: 'متغير منتج', en: 'Variant' },
    plural: { ar: 'متغيرات المنتجات', en: 'Variants' },
  },
  access: {
    ...defaultCollection.access,
    create: isCatalogManager,
    update: isCatalogManager,
  },
  admin: {
    ...defaultCollection.admin,
    defaultColumns: ['title', 'sku', 'product', 'options', 'priceInEGP', '_status'],
    description: {
      ar: 'إدارة خيارات وأسعار ورموز SKU للمنتجات',
      en: 'Manage product variant options, SKUs, and pricing.',
    },
  },
  fields: [catalogSkuField, ...defaultCollection.fields.map(useMajorEgpField)],
  hooks: {
    ...defaultCollection.hooks,
    beforeOperation: [...(defaultCollection.hooks?.beforeOperation ?? []), protectCatalogHistory],
  },
});
