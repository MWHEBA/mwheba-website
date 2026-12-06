import type { Block } from 'payload';

export const PortfolioShowcaseBlock: Block = {
  slug: 'portfolioShowcase',
  labels: {
    singular: { ar: 'معرض الأعمال المميز', en: 'Portfolio Showcase' },
    plural: { ar: 'معارض الأعمال المميزة', en: 'Portfolio Showcases' },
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
      name: 'description',
      type: 'textarea',
      label: { ar: 'وصف القسم', en: 'Section Narrative' },
    },
    {
      name: 'projects',
      type: 'array',
      label: { ar: 'المشاريع المميزة', en: 'Featured Projects' },
      labels: {
        singular: { ar: 'مشروع', en: 'Featured Project' },
        plural: { ar: 'المشاريع المميزة', en: 'Featured Projects' },
      },
      minRows: 1,
      fields: [
        {
          name: 'title',
          type: 'text',
          required: true,
          label: { ar: 'عنوان المشروع', en: 'Project Title' },
        },
        {
          name: 'clientName',
          type: 'text',
          required: true,
          label: { ar: 'اسم العميل', en: 'Client Name' },
        },
        {
          name: 'category',
          type: 'text',
          label: { ar: 'تصنيف الخدمة (مثال: هوية تجارية)', en: 'Service Category' },
        },
        {
          name: 'summary',
          type: 'textarea',
          label: { ar: 'ملخص المخرجات والنطاق', en: 'Deliverables / Scope Summary' },
        },
        {
          name: 'image',
          type: 'upload',
          relationTo: 'media',
          label: { ar: 'صورة المشروع', en: 'Showcase Visual' },
        },
        {
          name: 'linkUrl',
          type: 'text',
          label: { ar: 'رابط دراسة الحالة', en: 'Case Study URL' },
        },
      ],
    },
  ],
};
