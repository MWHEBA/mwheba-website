import type { GlobalConfig } from 'payload';
import { hasRole } from '../../identity/access/roles';

export const Navigation: GlobalConfig = {
  slug: 'navigation',
  label: { ar: 'قوائم التنقل والروابط', en: 'Navigation & Menus' },
  admin: {
    description: {
      ar: 'تعديل روابط القائمة العلوية وأعمدة الفوتر في الموقع',
      en: 'Configure storefront header navigation links and footer columns.',
    },
  },
  access: {
    read: () => true,
    update: ({ req }) => hasRole(req.user, ['super_admin', 'marketer']),
  },
  fields: [
    {
      name: 'headerMenu',
      type: 'array',
      label: { ar: 'القائمة الرئيسية العلوية', en: 'Main Header Navigation' },
      labels: {
        singular: { ar: 'رابط قائمة', en: 'Menu Item' },
        plural: { ar: 'روابط القائمة العلوية', en: 'Menu Items' },
      },
      fields: [
        {
          name: 'label',
          type: 'text',
          required: true,
          localized: true,
          label: { ar: 'عنوان الرابط', en: 'Menu Label' },
        },
        {
          name: 'url',
          type: 'text',
          required: true,
          label: { ar: 'المسار (URL)', en: 'Destination URL (e.g. /store, /services)' },
        },
        {
          name: 'openInNewTab',
          type: 'checkbox',
          defaultValue: false,
          label: { ar: 'فتح في تبويب جديد', en: 'Open in new tab' },
        },
      ],
    },
    {
      name: 'footerColumns',
      type: 'array',
      label: { ar: 'أعمدة التذييل (Footer)', en: 'Footer Columns' },
      labels: {
        singular: { ar: 'عمود تذييل', en: 'Footer Column' },
        plural: { ar: 'أعمدة التذييل', en: 'Footer Columns' },
      },
      fields: [
        {
          name: 'title',
          type: 'text',
          required: true,
          localized: true,
          label: { ar: 'عنوان العمود', en: 'Column Title' },
        },
        {
          name: 'links',
          type: 'array',
          label: { ar: 'روابط العمود', en: 'Column Links' },
          labels: {
            singular: { ar: 'رابط', en: 'Link' },
            plural: { ar: 'روابط العمود', en: 'Column Links' },
          },
          fields: [
            {
              name: 'label',
              type: 'text',
              required: true,
              localized: true,
              label: { ar: 'عنوان الرابط', en: 'Link Label' },
            },
            {
              name: 'url',
              type: 'text',
              required: true,
              label: { ar: 'المسار (URL)', en: 'Destination URL' },
            },
          ],
        },
      ],
    },
  ],
};
