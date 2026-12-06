import type { CollectionConfig } from 'payload';
import { isCatalogManager } from '../../identity/access/roles';
import { preventReferencedTermDeletion, readTaxonomy, taxonomyActiveField, taxonomySlugField } from './taxonomy';

export const ProductTags: CollectionConfig = {
  slug: 'product-tags',
  labels: {
    singular: { ar: 'وسم منتج', en: 'Product Tag' },
    plural: { ar: 'وسوم المنتجات', en: 'Product Tags' },
  },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'slug', 'isActive', 'updatedAt'],
    group: 'Ecommerce',
    description: {
      ar: 'وسوم تصنيف المنتجات لتسهيل البحث والفلترة في المتجر',
      en: 'Product tags for storefront search and catalog filtering.',
    },
  },
  access: {
    read: readTaxonomy,
    create: isCatalogManager,
    update: isCatalogManager,
    delete: isCatalogManager,
  },
  hooks: {
    beforeDelete: [preventReferencedTermDeletion('tags')],
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      label: { ar: 'اسم الوسم', en: 'Title' },
      localized: true,
      required: true,
    },
    {
      ...taxonomySlugField,
      validate: (value: unknown) =>
        (typeof value === 'string' && value.length <= 100 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)) ||
        'Use up to 100 lowercase ASCII letters or digits separated by single hyphens.',
    },
    taxonomyActiveField,
  ],
};
