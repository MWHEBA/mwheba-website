import type { Block } from 'payload';

export const FAQBlock: Block = {
  slug: 'faq',
  labels: {
    singular: { ar: 'الأسئلة الشائعة', en: 'FAQ Accordion' },
    plural: { ar: 'أقسام الأسئلة الشائعة', en: 'FAQ Accordions' },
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
      label: { ar: 'وصف القسم', en: 'Section Description' },
    },
    {
      name: 'items',
      type: 'array',
      label: { ar: 'الأسئلة والأجوبة', en: 'Questions & Answers' },
      labels: {
        singular: { ar: 'سؤال', en: 'Question' },
        plural: { ar: 'الأسئلة والأجوبة', en: 'Questions & Answers' },
      },
      minRows: 1,
      fields: [
        {
          name: 'question',
          type: 'text',
          required: true,
          label: { ar: 'السؤال', en: 'Question' },
        },
        {
          name: 'answer',
          type: 'textarea',
          required: true,
          label: { ar: 'الإجابة', en: 'Answer' },
        },
      ],
    },
  ],
};
