import type { CollectionConfig } from 'payload';

export const RateLimitEvents: CollectionConfig = {
  slug: 'rate-limit-events',
  labels: {
    singular: { ar: 'حدث حد طلبات', en: 'Rate Limit Event' },
    plural: { ar: 'سجل حدود الطلبات', en: 'Rate Limit Events' },
  },
  admin: {
    hidden: true,
    description: {
      ar: 'سجل داخلي لحساب محاولات الوصول ومعدل الطلبات',
      en: 'Internal rate-limiting counter table.',
    },
  },
  access: {
    read: () => false,
    create: () => false,
    update: () => false,
    delete: () => false,
  },
  fields: [
    {
      name: 'key',
      type: 'text',
      label: { ar: 'مفتاح القيد', en: 'Rate Limit Key' },
      required: true,
      index: true,
    },
  ],
};
