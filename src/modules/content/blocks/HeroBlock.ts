import type { Block } from 'payload';

export const HeroBlock: Block = {
  slug: 'hero',
  labels: {
    singular: { ar: 'قسم الواجهة الرئيسي (Hero)', en: 'Hero Banner' },
    plural: { ar: 'أقسام الواجهة الرئيسية', en: 'Hero Banners' },
  },
  fields: [
    {
      name: 'badge',
      type: 'text',
      label: { ar: 'الشارة العلوية (مثال: وكالة متكاملة // منذ 2018)', en: 'Badge / Eyebrow' },
    },
    {
      name: 'headline',
      type: 'text',
      required: true,
      label: { ar: 'العنوان الرئيسي', en: 'Main Headline' },
    },
    {
      name: 'subtitle',
      type: 'textarea',
      label: { ar: 'العنوان الفرعي الداعم', en: 'Supporting Subtitle' },
    },
    {
      name: 'primaryCta',
      type: 'group',
      label: { ar: 'زر الإجراء الرئيسي', en: 'Primary Call to Action' },
      fields: [
        {
          name: 'label',
          type: 'text',
          label: { ar: 'نص الزر', en: 'Button Label' },
        },
        {
          name: 'url',
          type: 'text',
          label: { ar: 'رابط الوجهة', en: 'Destination URL' },
        },
      ],
    },
    {
      name: 'secondaryCta',
      type: 'group',
      label: { ar: 'زر الإجراء الثانوي', en: 'Secondary Call to Action' },
      fields: [
        {
          name: 'label',
          type: 'text',
          label: { ar: 'نص الزر', en: 'Button Label' },
        },
        {
          name: 'url',
          type: 'text',
          label: { ar: 'رابط الوجهة', en: 'Destination URL' },
        },
      ],
    },
    {
      name: 'backgroundImage',
      type: 'upload',
      relationTo: 'media',
      label: { ar: 'صورة الخلفية (اختياري)', en: 'Background Visual (Optional, Flat Tone)' },
    },
    {
      name: 'theme',
      type: 'select',
      label: { ar: 'نمط الألوان', en: 'Theme' },
      defaultValue: 'light',
      options: [
        { label: { ar: 'فاتح نظيف', en: 'Corporate Clean Light' }, value: 'light' },
        { label: { ar: 'داكن (أزرق بترولي)', en: 'Brand Petrol Dark' }, value: 'dark' },
        { label: { ar: 'رمادي هادئ', en: 'Subtle Slate Neutral' }, value: 'muted' },
      ],
    },
  ],
};
