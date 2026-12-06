import type { Block } from 'payload';

export const ServicesGridBlock: Block = {
  slug: 'servicesGrid',
  labels: {
    singular: { ar: 'شبكة الخدمات', en: 'Services Grid' },
    plural: { ar: 'شبكات الخدمات', en: 'Services Grids' },
  },
  fields: [
    {
      name: 'eyebrow',
      type: 'text',
      label: { ar: 'العنوان التمهيدي', en: 'Section Eyebrow' },
    },
    {
      name: 'title',
      type: 'text',
      required: true,
      label: { ar: 'عنوان القسم', en: 'Section Title' },
    },
    {
      name: 'subtitle',
      type: 'textarea',
      label: { ar: 'وصف القسم', en: 'Section Description' },
    },
    {
      name: 'services',
      type: 'array',
      label: { ar: 'بطاقات الخدمات', en: 'Service Cards' },
      labels: {
        singular: { ar: 'خدمة', en: 'Service Card' },
        plural: { ar: 'بطاقات الخدمات', en: 'Service Cards' },
      },
      minRows: 1,
      fields: [
        {
          name: 'title',
          type: 'text',
          required: true,
          label: { ar: 'اسم الخدمة', en: 'Service Title' },
        },
        {
          name: 'description',
          type: 'textarea',
          required: true,
          label: { ar: 'وصف مختصر', en: 'Short Description' },
        },
        {
          name: 'icon',
          type: 'select',
          label: { ar: 'الأيقونة', en: 'Icon' },
          defaultValue: 'sparkles',
          options: [
            { label: { ar: 'الهوية البصرية والعلامة', en: 'Branding / Identity' }, value: 'palette' },
            { label: { ar: 'الحلول الرقمية والمنصات', en: 'Digital / Platforms' }, value: 'code' },
            { label: { ar: 'الهدايا المؤسسية والمطبوعات', en: 'Merchandise / Print' }, value: 'gift' },
            { label: { ar: 'الإنتاج المرئي والإعلامي', en: 'Media / Studio' }, value: 'video' },
            { label: { ar: 'عام / مميز', en: 'General / Sparkles' }, value: 'sparkles' },
          ],
        },
        {
          name: 'linkUrl',
          type: 'text',
          label: { ar: 'رابط التفاصيل', en: 'Learn More URL' },
        },
      ],
    },
  ],
};
