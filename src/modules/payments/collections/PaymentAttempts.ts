import type { CollectionConfig } from 'payload';
import { hasRole } from '../../identity/access/roles';

export const PaymentAttempts: CollectionConfig = {
  slug: 'payment-attempts',
  labels: {
    singular: { ar: 'محاولة دفع', en: 'Payment Attempt' },
    plural: { ar: 'محاولات الدفع', en: 'Payment Attempts' },
  },
  admin: {
    useAsTitle: 'providerTransactionId',
    defaultColumns: ['order', 'attemptNumber', 'amountCents', 'status', 'isActiveAttempt', 'createdAt'],
    group: 'Finance',
    description: {
      ar: 'سجل محاولات الدفع الإلكتروني عبر البوابة لكل طلب',
      en: 'Gateway payment session attempts and reconciliation outcomes per order.',
    },
    hidden: ({ user }) => !hasRole(user, ['super_admin']),
  },
  access: {
    read: ({ req }) => {
      if (hasRole(req.user, ['super_admin', 'finance'])) return true;
      if (req.user) return { customer: { equals: req.user.id } };
      return false;
    },
    create: ({ req }) => Boolean(hasRole(req.user, ['super_admin']) || req.context?.isSystem),
    update: ({ req }) => Boolean(hasRole(req.user, ['super_admin']) || req.context?.isSystem),
    delete: ({ req }) => hasRole(req.user, ['super_admin']),
  },
  fields: [
    {
      name: 'order',
      type: 'relationship',
      label: { ar: 'الطلب', en: 'Order' },
      relationTo: 'orders',
      required: true,
    },
    {
      name: 'attemptNumber',
      type: 'number',
      label: { ar: 'رقم المحاولة', en: 'Attempt #' },
      defaultValue: 1,
      required: true,
    },
    {
      name: 'amountCents',
      type: 'number',
      label: { ar: 'المبلغ', en: 'Amount' },
      required: true,
      admin: {
        components: {
          Cell: '@/modules/admin/components/cells/EgpCurrencyCell#EgpCurrencyCell',
        },
      },
    },
    {
      name: 'currency',
      type: 'text',
      label: { ar: 'العملة', en: 'Currency' },
      defaultValue: 'EGP',
      required: true,
    },
    {
      name: 'provider',
      type: 'text',
      label: { ar: 'بوابة الدفع', en: 'Provider' },
      defaultValue: 'paymob',
      required: true,
    },
    {
      name: 'gatewayOrderId',
      type: 'text',
      label: { ar: 'رقم الطلب لدى البوابة', en: 'Gateway Order ID' },
      admin: {
        description: {
          ar: 'مرجع الطلب الموثق لدى بوابة الدفع عند تسجيل جلسة السداد.',
          en: 'Authenticated gateway order reference (e.g. Paymob order.id) established when payment session was registered.',
        },
      },
    },
    {
      name: 'providerTransactionId',
      type: 'text',
      label: { ar: 'معرّف المعاملة', en: 'Provider Transaction ID' },
      index: true,
    },
    {
      name: 'providerTxnKey',
      type: 'text',
      label: { ar: 'مفتاح المعاملة الفريد', en: 'Provider Transaction Key' },
      unique: true,
      index: true,
      admin: {
        description: {
          ar: 'مفتاح مركّب فريد يمنع تسجيل محاولات مكررة لنفس معاملة البوابة.',
          en: 'Compound unique key `${provider}_${providerTransactionId}` preventing duplicate attempt records for the same gateway transaction.',
        },
      },
    },
    {
      name: 'status',
      type: 'select',
      label: { ar: 'الحالة', en: 'Status' },
      defaultValue: 'pending',
      options: [
        { label: { ar: 'تم البدء', en: 'Initiated' }, value: 'initiated' },
        { label: { ar: 'قيد الانتظار', en: 'Pending' }, value: 'pending' },
        { label: { ar: 'ناجح', en: 'Succeeded' }, value: 'succeeded' },
        { label: { ar: 'ناجح (مكرر)', en: 'Succeeded (Duplicate / Overpayment)' }, value: 'succeeded_duplicate' },
        { label: { ar: 'فشل', en: 'Failed' }, value: 'failed' },
        { label: { ar: 'عدم تطابق المبلغ', en: 'Amount Mismatch (Fraud Frozen)' }, value: 'amount_mismatch' },
        { label: { ar: 'عدم تطابق العملة', en: 'Currency Mismatch' }, value: 'currency_mismatch' },
      ],
      required: true,
      admin: {
        components: {
          Cell: '@/modules/admin/components/cells/StatusBadgeCell#StatusBadgeCell',
        },
      },
    },
    {
      name: 'isActiveAttempt',
      type: 'checkbox',
      label: { ar: 'المحاولة النشطة', en: 'Active Attempt' },
      defaultValue: true,
      admin: {
        description: {
          ar: 'هل هذه المحاولة هي الجلسة النشطة حالياً للطلب.',
          en: 'Whether this attempt is the currently active payment session for the order.',
        },
        components: {
          Cell: '@/modules/admin/components/cells/BooleanBadgeCell#BooleanBadgeCell',
        },
      },
    },
    {
      name: 'failureReason',
      type: 'text',
      label: { ar: 'سبب الفشل', en: 'Failure Reason' },
    },
    {
      name: 'metadata',
      type: 'json',
      label: { ar: 'بيانات إضافية (JSON)', en: 'Metadata' },
    },
  ],
  hooks: {
    beforeValidate: [
      ({ data, originalDoc }: any) => {
        if (originalDoc && (originalDoc.status === 'succeeded' || originalDoc.status === 'succeeded_duplicate')) {
          if (
            data &&
            data.providerTransactionId &&
            originalDoc.providerTransactionId &&
            String(data.providerTransactionId) !== String(originalDoc.providerTransactionId)
          ) {
            throw new Error(
              `Payment Immutability Violation: Cannot overwrite providerTransactionId (${originalDoc.providerTransactionId} -> ${data.providerTransactionId}) of already collected attempt #${originalDoc.id}`
            );
          }
        }
        if (data && data.provider && data.providerTransactionId) {
          data.providerTxnKey = `${data.provider}_${data.providerTransactionId}`;
        }
        return data;
      },
    ],
  },
};
