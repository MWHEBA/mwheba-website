import type { CollectionConfig, Field } from 'payload';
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
  fields: [
    catalogSkuField,
    ...defaultCollection.fields.map((rawField) => {
      const field = useMajorEgpField(rawField);
      if (field.type === 'text' && field.name === 'title') {
        return {
          ...field,
          label: { ar: 'اسم المتغير', en: 'Variant Title' },
          admin: {
            ...field.admin,
            description: {
              ar: 'يُنشأ تلقائياً من عنوان المنتج وخياراته.',
              en: 'Automatically generated from product title and variant options.',
            },
          },
        };
      }
      if ('name' in field && field.name === 'product') {
        return {
          ...field,
          label: { ar: 'المنتج', en: 'Product' },
        } as Field;
      }
      if ('name' in field && field.name === 'options') {
        return {
          ...field,
          label: { ar: 'خيارات المتغير', en: 'Variant Options' },
        } as Field;
      }
      return field;
    }),
  ],
  hooks: {
    ...defaultCollection.hooks,
    beforeOperation: [...(defaultCollection.hooks?.beforeOperation ?? []), protectCatalogHistory],
  },
});

export const variantTypesCollectionOverride = ({
  defaultCollection,
}: {
  defaultCollection: CollectionConfig;
}): CollectionConfig => ({
  ...defaultCollection,
  fields: defaultCollection.fields.map((field: any) => {
    if (field.name === 'label') return { ...field, label: { ar: 'اسم العرض', en: 'Label' } };
    if (field.name === 'name') return { ...field, label: { ar: 'المعرّف النصي', en: 'Name' } };
    if (field.name === 'options') return { ...field, label: { ar: 'الخيارات', en: 'Options' } };
    return field;
  }),
});

export const variantOptionsCollectionOverride = ({
  defaultCollection,
}: {
  defaultCollection: CollectionConfig;
}): CollectionConfig => ({
  ...defaultCollection,
  fields: defaultCollection.fields.map((field: any) => {
    if (field.name === 'variantType') return { ...field, label: { ar: 'نوع المتغير', en: 'Variant Type' } };
    if (field.name === 'label') return { ...field, label: { ar: 'اسم العرض', en: 'Label' } };
    if (field.name === 'value') {
      return {
        ...field,
        label: { ar: 'القيمة', en: 'Value' },
        admin: {
          ...field.admin,
          description: {
            ar: 'قيمة الخيار البرمجية (مثال: أحمر، مقاس L).',
            en: 'Stored value identifier for this variant option.',
          },
        },
      };
    }
    return field;
  }),
});
