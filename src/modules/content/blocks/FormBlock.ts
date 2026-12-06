import type { Block } from 'payload';

export const FormBlock: Block = {
  slug: 'formBlock',
  labels: {
    singular: { ar: 'نموذج الاستفسار والتواصل', en: 'Inquiry & Contact Form Block' },
    plural: { ar: 'نماذج الاستفسار والتواصل', en: 'Inquiry & Contact Form Blocks' },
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
      label: { ar: 'وصف النموذج وإرشاداته', en: 'Form Description / Guidance' },
    },
    {
      name: 'formType',
      type: 'select',
      label: { ar: 'نوع النموذج', en: 'Form Type' },
      defaultValue: 'general_contact',
      required: true,
      options: [
        { label: { ar: 'تواصل مؤسسي عام', en: 'General Corporate Contact' }, value: 'general_contact' },
        { label: { ar: 'طلب عرض سعر خدمات وهوية', en: 'Brand & Platform Quotation' }, value: 'service_quote' },
        { label: { ar: 'استفسار هدايا الشركات والمطبوعات', en: 'Corporate Merchandise & Gifts Inquiry' }, value: 'merchandise_inquiry' },
      ],
    },
    {
      name: 'submitButtonLabel',
      type: 'text',
      label: { ar: 'نص زر الإرسال', en: 'Submit Button Label' },
    },
  ],
};
