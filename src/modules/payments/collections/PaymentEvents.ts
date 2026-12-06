import type { CollectionConfig } from 'payload';
import { hasRole } from '../../identity/access/roles';

export const PaymentEvents: CollectionConfig = {
  slug: 'payment-events',
  labels: {
    singular: { ar: 'حدث دفع', en: 'Payment Event' },
    plural: { ar: 'أحداث الدفع (Webhooks)', en: 'Payment Events' },
  },
  admin: {
    useAsTitle: 'providerEventId',
    defaultColumns: ['providerEventId', 'providerTransactionId', 'provider', 'status', 'createdAt'],
    group: 'Finance',
    description: {
      ar: 'سجل إشعارات بوابة الدفع (Webhooks) ومنع التكرار.',
      en: 'Payment gateway webhook events and idempotency deduplication log.',
    },
    hidden: ({ user }) => !hasRole(user, ['super_admin']),
  },
  access: {
    read: ({ req }) => hasRole(req.user, ['super_admin', 'finance']),
    create: ({ req }) => Boolean(hasRole(req.user, ['super_admin']) || req.context?.isSystem),
    update: ({ req }) => Boolean(hasRole(req.user, ['super_admin']) || req.context?.isSystem),
    delete: ({ req }) => hasRole(req.user, ['super_admin']),
  },
  fields: [
    {
      name: 'provider',
      type: 'text',
      label: { ar: 'بوابة الدفع', en: 'Provider' },
      defaultValue: 'paymob',
      required: true,
    },
    {
      name: 'providerEventId',
      type: 'text',
      label: { ar: 'معرّف الحدث', en: 'Provider Event ID' },
      required: true,
      unique: true,
      admin: {
        description: {
          ar: 'مفتاح منع التكرار الفريد للحدث الوارد من البوابة.',
          en: 'Deduplication key: ${obj.id}_${obj.success}_${obj.pending}_${obj.txn_response_code}',
        },
      },
    },
    {
      name: 'providerTransactionId',
      type: 'text',
      label: { ar: 'معرّف المعاملة', en: 'Provider Transaction ID' },
      required: true,
      admin: {
        description: {
          ar: 'رقم المعاملة في بوابة الدفع (Paymob obj.id).',
          en: 'Paymob gateway transaction ID (obj.id)',
        },
      },
    },
    {
      name: 'status',
      type: 'select',
      label: { ar: 'الحالة', en: 'Status' },
      defaultValue: 'processing',
      options: [
        { label: { ar: 'قيد المعالجة', en: 'Processing' }, value: 'processing' },
        { label: { ar: 'مكتمل', en: 'Completed' }, value: 'completed' },
        { label: { ar: 'فشل', en: 'Failed' }, value: 'failed' },
        { label: { ar: 'مكرر', en: 'Duplicate' }, value: 'duplicate' },
      ],
      required: true,
      admin: {
        components: {
          Cell: '@/modules/admin/components/cells/StatusBadgeCell#StatusBadgeCell',
        },
      },
    },
    {
      name: 'order',
      type: 'relationship',
      label: { ar: 'الطلب', en: 'Order' },
      relationTo: 'orders',
    },
    {
      name: 'lockedAt',
      type: 'date',
      label: { ar: 'وقت القفل للمعالجة', en: 'Locked At' },
    },
    {
      name: 'completedAt',
      type: 'date',
      label: { ar: 'وقت الاكتمال', en: 'Completed At' },
    },
    {
      name: 'eventData',
      type: 'json',
      label: { ar: 'بيانات الحدث (JSON)', en: 'Event Data' },
    },
  ],
};
