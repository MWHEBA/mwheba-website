import type { Block } from 'payload';

export const ClientsLogoBlock: Block = {
  slug: 'clientsLogo',
  labels: {
    singular: { ar: 'شبكة شعارات العملاء', en: 'Clients Logo Grid' },
    plural: { ar: 'شبكات شعارات العملاء', en: 'Clients Logo Grids' },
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
      name: 'subtitle',
      type: 'textarea',
      label: { ar: 'الوصف الداعم', en: 'Supporting Description' },
    },
    {
      name: 'logos',
      type: 'array',
      label: { ar: 'شعارات الشركاء والعملاء', en: 'Partner / Client Logos' },
      labels: {
        singular: { ar: 'شعار عميل', en: 'Client Logo' },
        plural: { ar: 'شعارات الشركاء والعملاء', en: 'Partner / Client Logos' },
      },
      minRows: 1,
      fields: [
        {
          name: 'clientName',
          type: 'text',
          required: true,
          label: { ar: 'اسم العميل', en: 'Client Name' },
        },
        {
          name: 'logoImage',
          type: 'upload',
          relationTo: 'media',
          label: { ar: 'ملف الشعار (SVG أو PNG عالي الدقة)', en: 'Logo Mark (SVG or High-Res PNG)' },
        },
        {
          name: 'websiteUrl',
          type: 'text',
          label: { ar: 'رابط الموقع (اختياري)', en: 'Website URL (Optional)' },
        },
      ],
    },
  ],
};
