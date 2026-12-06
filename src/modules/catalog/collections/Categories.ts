import type { CollectionConfig } from 'payload';
import { isCatalogManager } from '../../identity/access/roles';
import { preventReferencedTermDeletion, readTaxonomy, taxonomyActiveField, taxonomySlugField } from './taxonomy';

export const Categories: CollectionConfig = {
  slug: 'categories',
  labels: {
    singular: { ar: 'تصنيف', en: 'Category' },
    plural: { ar: 'التصنيفات', en: 'Categories' },
  },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'slug', 'isActive', 'updatedAt'],
    description: {
      ar: 'تصنيفات منتجات المتجر وروابطها وفلاتر العرض',
      en: 'Storefront product categories, slugs, and visibility status.',
    },
  },
  access: {
    read: readTaxonomy,
    create: isCatalogManager,
    update: isCatalogManager,
    delete: isCatalogManager,
  },
  hooks: {
    beforeDelete: [preventReferencedTermDeletion('category')],
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      label: { ar: 'اسم التصنيف', en: 'Title' },
      required: true,
    },
    taxonomySlugField,
    {
      name: 'description',
      type: 'textarea',
      label: { ar: 'الوصف', en: 'Description' },
    },
    taxonomyActiveField,
  ],
};
