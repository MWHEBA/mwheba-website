import type { Block } from 'payload';

export const StatsBlock: Block = {
  slug: 'stats',
  labels: {
    singular: { ar: 'قسم الأرقام والإنجازات', en: 'Milestones & Stats' },
    plural: { ar: 'أقسام الأرقام والإنجازات', en: 'Milestones & Stats' },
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
      label: { ar: 'عنوان القسم', en: 'Section Title' },
    },
    {
      name: 'stats',
      type: 'array',
      label: { ar: 'المؤشرات والأرقام', en: 'Metrics & Milestones' },
      labels: {
        singular: { ar: 'مؤشر', en: 'Metric' },
        plural: { ar: 'المؤشرات والأرقام', en: 'Metrics & Milestones' },
      },
      minRows: 1,
      fields: [
        {
          name: 'value',
          type: 'text',
          required: true,
          label: { ar: 'قيمة الرقم (مثال: 500+ أو 7+)', en: 'Metric Value' },
        },
        {
          name: 'label',
          type: 'text',
          required: true,
          label: { ar: 'عنوان المؤشر (مثال: عميل وشركة رائدة)', en: 'Metric Label' },
        },
        {
          name: 'description',
          type: 'text',
          label: { ar: 'ملاحظة توضيحية', en: 'Contextual Note' },
        },
      ],
    },
  ],
};
