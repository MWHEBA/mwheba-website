import type { CollectionConfig } from 'payload';
import { hasRole } from '../../identity/access/roles';

export const PaymentCollections: CollectionConfig = {
  slug: 'payment-collections',
  labels: {
    singular: { ar: 'تحصيل دفع', en: 'Payment Collection' },
    plural: { ar: 'تحصيلات المدفوعات', en: 'Payment Collections' },
  },
  admin: {
    useAsTitle: 'receiptReference',
    defaultColumns: ['receiptReference', 'order', 'amount', 'collectorType', 'collectorName', 'remittanceStatus', 'collectedAt'],
    group: 'Finance',
    description: {
      ar: 'سجلات التحصيل النقدي الفردية عبر المناديب أو مقر الوكالة.',
      en: 'Individual cash collection records from couriers or agency office counter.',
    },
    hidden: ({ user }) => !hasRole(user, ['super_admin']),
  },
  access: {
    read: ({ req }) => hasRole(req.user, ['super_admin', 'finance', 'operations']),
    // Direct creation via Admin UI or REST API is strictly prohibited.
    // Must be recorded through the authorized recordCodCollection settlement engine.
    create: ({ req }) => Boolean(req.context?.isCodCollectionEngine || req.context?.isSystemSeed),
    // Direct modification via Admin UI or REST API is strictly prohibited.
    // Can only be updated through the authorized courier remittance engine.
    update: ({ req }) => Boolean(req.context?.isCourierRemittanceEngine || req.context?.isSystemSeed),
    delete: () => false, // Immutable audit trail
  },
  hooks: {
    beforeValidate: [
      async ({ data, req, operation, originalDoc, context }: any) => {
        if (!data) return data;

        const isCollectionEngine = Boolean(
          context?.isCodCollectionEngine ||
          req?.context?.isCodCollectionEngine ||
          context?.isSystemSeed ||
          req?.context?.isSystemSeed
        );

        if (operation === 'create' && !isCollectionEngine) {
          throw new Error(
            'DIRECT_COLLECTION_CREATION_FORBIDDEN: Direct manual creation of payment collections via Admin/API is strictly prohibited. Collections must be recorded through the authorized recordCodCollection settlement engine.'
          );
        }

        const isRemittanceEngine = Boolean(
          context?.isCourierRemittanceEngine ||
          req?.context?.isCourierRemittanceEngine ||
          context?.isSystemSeed ||
          req?.context?.isSystemSeed
        );

        if (operation === 'update') {
          if (!isRemittanceEngine) {
            throw new Error(
              'DIRECT_COLLECTION_MUTATION_FORBIDDEN: Direct manual modification of payment collections via Admin/API is strictly prohibited. Collections can only be updated through the authorized courier remittance engine.'
            );
          }

          if (originalDoc) {
            if (data.amount !== undefined && Number(data.amount) !== Number(originalDoc.amount)) {
              throw new Error(
                'COLLECTION_AMOUNT_IMMUTABLE: Modifying collected cash amount on an existing collection record is strictly prohibited.'
              );
            }
            if (data.order !== undefined) {
              const origOrderId =
                typeof originalDoc.order === 'object' && originalDoc.order !== null
                  ? originalDoc.order.id
                  : originalDoc.order;
              const newOrderId =
                typeof data.order === 'object' && data.order !== null
                  ? data.order.id
                  : data.order;
              if (String(origOrderId) !== String(newOrderId)) {
                throw new Error(
                  'COLLECTION_ORDER_IMMUTABLE: Re-assigning collection to a different order is strictly prohibited.'
                );
              }
            }
            if (data.receiptReference !== undefined && data.receiptReference !== originalDoc.receiptReference) {
              throw new Error(
                'COLLECTION_RECEIPT_IMMUTABLE: Modifying receiptReference on an existing collection is strictly prohibited.'
              );
            }
          }
        }

        return data;
      },
    ],
  },
  fields: [
    {
      name: 'receiptReference',
      type: 'text',
      label: { ar: 'مرجع الإيصال', en: 'Receipt Reference' },
      required: true,
      unique: true,
      admin: {
        description: {
          ar: 'مرجع إيصال التحصيل أو رقم التتبع.',
          en: 'Unique collection receipt / courier tracking reference (e.g. REC-987654 or BST-AWB-12345)',
        },
      },
    },
    {
      name: 'order',
      type: 'relationship',
      label: { ar: 'الطلب', en: 'Order' },
      relationTo: 'orders' as any,
      required: true,
      admin: {
        description: { ar: 'الطلب المرتبط بالتحصيل', en: 'Related customer order' },
      },
    },
    {
      name: 'amount',
      type: 'number',
      label: { ar: 'المبلغ المحصّل (ج.م)', en: 'Collected Amount (EGP)' },
      required: true,
      admin: {
        description: { ar: 'المبلغ النقدي المحصّل بالجنيه المصري.', en: 'Collected cash amount in EGP (must match order total)' },
        components: {
          Cell: '@/modules/admin/components/cells/EgpCurrencyCell#EgpCurrencyCell',
        },
      },
    },
    {
      name: 'collectorType',
      type: 'select',
      label: { ar: 'جهة التحصيل', en: 'Collector Type' },
      required: true,
      options: [
        { label: { ar: 'شريك توصيل / مندوب', en: 'Courier Delivery Partner' }, value: 'courier' },
        { label: { ar: 'موظف المقر', en: 'Office Staff (Pickup)' }, value: 'office_staff' },
      ],
    },
    {
      name: 'collectorName',
      type: 'text',
      label: { ar: 'اسم المحصّل', en: 'Collector Name' },
      required: true,
      admin: {
        description: { ar: 'اسم المندوب أو شركة الشحن أو أمين الخزينة.', en: 'Name of the courier driver, delivery company, or office cashier' },
      },
    },
    {
      name: 'collectedAt',
      type: 'date',
      label: { ar: 'تاريخ التحصيل', en: 'Collected At' },
      required: true,
      admin: {
        description: { ar: 'تاريخ ووقت استلام المبلغ النقدي.', en: 'Date and time the physical cash was handed over' },
      },
    },
    {
      name: 'remittanceStatus',
      type: 'select',
      label: { ar: 'حالة التوريد', en: 'Remittance Status' },
      defaultValue: 'pending_remittance',
      options: [
        { label: { ar: 'بانتظار التوريد للبنك', en: 'Pending Remittance to Bank' }, value: 'pending_remittance' },
        { label: { ar: 'مورّد للشركة', en: 'Cash in Company Custody' }, value: 'remitted_to_company' },
      ],
      admin: {
        position: 'sidebar',
        components: {
          Cell: '@/modules/admin/components/cells/StatusBadgeCell#StatusBadgeCell',
        },
      },
    },
    {
      name: 'remittanceBatchId',
      type: 'text',
      label: { ar: 'مرجع دفعة التوريد', en: 'Remittance Batch ID' },
      admin: {
        description: {
          ar: 'معرّف دفعة التوريد البنكية التي ينتمي إليها هذا التحصيل.',
          en: 'Identifier of the bank remittance batch this collection belongs to',
        },
      },
    },
    {
      name: 'recordedBy',
      type: 'relationship',
      label: { ar: 'سُجّل بواسطة', en: 'Recorded By' },
      relationTo: 'users' as any,
      admin: {
        position: 'sidebar',
        readOnly: true,
      },
    },
  ],
};
