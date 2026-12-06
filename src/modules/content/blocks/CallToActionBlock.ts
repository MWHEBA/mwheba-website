import type { Block } from 'payload';

export const CallToActionBlock: Block = {
  slug: 'cta',
  labels: {
    singular: { ar: 'بانر دعوة لاتخاذ إجراء (CTA)', en: 'Call to Action Banner' },
    plural: { ar: 'بانرات الدعوة لاتخاذ إجراء', en: 'Call to Action Banners' },
  },
  fields: [
    {
      name: 'eyebrow',
      type: 'text',
      label: { ar: 'العنوان التمهيدي', en: 'Eyebrow' },
    },
    {
      name: 'title',
      type: 'text',
      required: true,
      label: { ar: 'العنوان الرئيسي', en: 'Main Heading' },
    },
    {
      name: 'description',
      type: 'textarea',
      label: { ar: 'النص الوصفي', en: 'Body Description' },
    },
    {
      name: 'primaryCta',
      type: 'group',
      label: { ar: 'الزر الرئيسي', en: 'Primary Button' },
      fields: [
        {
          name: 'label',
          type: 'text',
          label: { ar: 'نص الزر', en: 'Label' },
        },
        {
          name: 'url',
          type: 'text',
          label: { ar: 'الرابط', en: 'URL' },
        },
      ],
    },
    {
      name: 'secondaryCta',
      type: 'group',
      label: { ar: 'الزر الثانوي', en: 'Secondary Button' },
      fields: [
        {
          name: 'label',
          type: 'text',
          label: { ar: 'نص الزر', en: 'Label' },
        },
        {
          name: 'url',
          type: 'text',
          label: { ar: 'الرابط', en: 'URL' },
        },
      ],
    },
    {
      name: 'theme',
      type: 'select',
      label: { ar: 'نمط الألوان', en: 'Theme' },
      defaultValue: 'dark',
      options: [
        { label: { ar: 'داكن (أزرق بترولي - افتراضي)', en: 'Brand Petrol Dark (Default)' }, value: 'dark' },
        { label: { ar: 'فاتح نظيف', en: 'Clean Surface Light' }, value: 'light' },
        { label: { ar: 'رمادي هادئ', en: 'Muted Subtle' }, value: 'muted' },
      ],
    },
  ],
};
