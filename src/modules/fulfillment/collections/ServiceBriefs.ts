import type { CollectionConfig } from 'payload';
import { hasRole } from '../../identity/access/roles';

/**
 * Customer-submitted creative brief for a service line. Append-only: created by the brief service only.
 * Customers read their own briefs; operations/super_admin read all.
 */
export const ServiceBriefs: CollectionConfig = {
  slug: 'service-briefs',
  labels: {
    singular: { ar: 'ملخص خدمة (Brief)', en: 'Service Brief' },
    plural: { ar: 'ملخصات الخدمات (Briefs)', en: 'Service Briefs' },
  },
  admin: {
    hidden: true,
    useAsTitle: 'id',
    defaultColumns: ['order', 'job', 'customer', 'submittedAt', 'notificationStatus'],
    group: 'Operations',
    description: {
      ar: 'ملخصات واستمارات الخدمات الإبداعية المقدّمة من العملاء لكل طلب خدمة.',
      en: 'Creative brief intake for fixed-price service packages (D-003).',
    },
    components: {
      beforeList: [
        '@/modules/admin/views/ServiceBriefsCollectionRedirect#ServiceBriefsCollectionRedirect',
      ],
      edit: {
        beforeDocumentControls: [
          '@/modules/admin/views/ServiceBriefsCollectionRedirect#ServiceBriefsCollectionRedirect',
        ],
      },
    },
  },
  access: {
    read: ({ req }) => {
      if (hasRole(req.user, ['super_admin', 'creative_director'])) return true;
      if (req.user && !hasRole(req.user, ['operations', 'finance', 'marketer', 'catalog_manager'])) {
        return { customer: { equals: req.user.id } };
      }
      return false;
    },
    create: () => false,
    update: () => false,
    delete: () => false,
  },
  fields: [
    { name: 'order', type: 'relationship', relationTo: 'orders', label: { ar: 'الطلب', en: 'Order' }, required: true, index: true },
    { name: 'job', type: 'relationship', relationTo: 'fulfillment-jobs', label: { ar: 'مهمة التنفيذ', en: 'Fulfillment Job' }, required: true, unique: true, index: true },
    { name: 'customer', type: 'relationship', relationTo: 'users', label: { ar: 'العميل', en: 'Customer' }, required: true, index: true },
    {
      name: 'answers',
      type: 'json',
      label: { ar: 'إجابات الاستبيان', en: 'Answers' },
      required: true,
      admin: {
        description: {
          ar: 'بيانات العميل الإبداعية: الجمهور المستهدف، قيم العلامة، الإرشادات، والملاحظات.',
          en: 'Agency questions: targetAudience, brandValues, existingGuidelines, notes.',
        },
      },
    },
    {
      name: 'attachmentAssetIds',
      type: 'json',
      label: { ar: 'المرفقات المرجعية', en: 'Attachment Asset IDs' },
      defaultValue: [],
      admin: {
        description: {
          ar: 'مرفقات مرجعية محفوظة في ملفات التصاميم الخاصة.',
          en: 'Reference material stored as private artwork-assets (never public).',
        },
      },
    },
    { name: 'submittedAt', type: 'date', label: { ar: 'تاريخ الإرسال', en: 'Submitted At' }, required: true },
    {
      name: 'notificationStatus',
      type: 'select',
      label: { ar: 'حالة الإشعار', en: 'Notification Status' },
      defaultValue: 'pending',
      options: [
        { label: { ar: 'معلّق (بانتظار الإرسال)', en: 'Pending - NOT delivered (outbox work item)' }, value: 'pending' },
        { label: { ar: 'تم الإرسال', en: 'Delivered' }, value: 'sent' },
        { label: { ar: 'فشل الإرسال', en: 'Delivery failed' }, value: 'failed' },
      ],
      admin: {
        components: {
          Cell: '@/modules/admin/components/cells/StatusBadgeCell#StatusBadgeCell',
          // Wait: let's add domain: email_delivery? We'll map service-briefs + notificationStatus in formatters.ts too!
        },
        description: {
          ar: 'حالة إشعار المدير الإبداعي بوصول الـ Brief.',
          en: 'Creative-director notification outbox.',
        },
      },
    },
  ],
  hooks: {
    beforeChange: [
      async ({ operation, context }) => {
        if (operation === 'create' && !context?.fulfillmentEngine) {
          throw new Error('SERVICE_BRIEF_CREATE_FORBIDDEN: Briefs are created only through the brief submission service.');
        }
      },
    ],
  },
};
