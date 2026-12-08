import type { CollectionConfig } from 'payload';
import { hasRole } from '../../identity/access/roles';

export const CourierRemittances: CollectionConfig = {
  slug: 'courier-remittances',
  labels: {
    singular: { ar: 'تسوية مندوب', en: 'Courier Remittance' },
    plural: { ar: 'تسويات المناديب (COD)', en: 'Courier Remittances' },
  },
  admin: {
    hidden: true,
    useAsTitle: 'batchId',
    defaultColumns: ['batchId', 'courierCompany', 'grossCollectedAmount', 'netDepositAmount', 'status', 'depositDate'],
    group: 'Finance',
    description: {
      ar: 'دفعات تسوية تحصيلات الدفع عند الاستلام المودعة في حساب الشركة.',
      en: 'Reconciled courier cash collection remittance batches deposited into the company bank account.',
    },
    components: {
      beforeList: [
        '@/modules/admin/views/FinanceCollectionsRedirect#CourierRemittancesCollectionRedirect',
      ],
      edit: {
        beforeDocumentControls: [
          '@/modules/admin/views/FinanceCollectionsRedirect#CourierRemittancesCollectionRedirect',
        ],
      },
    },
  },
  access: {
    read: ({ req }) => hasRole(req.user, ['super_admin', 'finance']),
    // Direct creation via Admin UI or REST API is strictly prohibited.
    // Must be processed through the reconcileCourierRemittanceBatch engine.
    create: ({ req }) => Boolean(req.context?.isCourierRemittanceEngine || req.context?.isSystemSeed),
    // Courier remittance batches are immutable once reconciled.
    update: () => false,
    delete: () => false, // Financial batches are append-only / immutable
  },
  hooks: {
    beforeValidate: [
      async ({ operation, req, context }: any) => {
        const isRemittanceEngine = Boolean(
          context?.isCourierRemittanceEngine ||
          req?.context?.isCourierRemittanceEngine ||
          context?.isSystemSeed ||
          req?.context?.isSystemSeed
        );

        if (operation === 'create' && !isRemittanceEngine) {
          throw new Error(
            'DIRECT_REMITTANCE_CREATION_FORBIDDEN: Direct manual creation of courier remittance batches via Admin/API is strictly prohibited. Remittances must be processed through the authorized reconcileCourierRemittanceBatch engine.'
          );
        }

        if (operation === 'update') {
          throw new Error(
            'REMITTANCE_RECORD_IMMUTABLE: Courier remittance batches are immutable financial audit records and cannot be modified after reconciliation.'
          );
        }
      },
    ],
  },
  fields: [
    {
      name: 'batchId',
      type: 'text',
      label: { ar: 'رقم الدفعة', en: 'Batch ID' },
      required: true,
      unique: true,
      admin: {
        description: {
          ar: 'معرّف دفعة التسوية الفريد (مثال: REM-2026-001)',
          en: 'Unique remittance settlement batch ID (e.g. REM-2026-001)',
        },
      },
    },
    {
      name: 'courierCompany',
      type: 'text',
      label: { ar: 'شركة الشحن / المندوب', en: 'Courier Company' },
      required: true,
      admin: {
        description: {
          ar: 'اسم شركة التوصيل أو المندوب.',
          en: 'Name of the courier or delivery company (e.g. Bosta, Aramex, Internal Fleet)',
        },
      },
    },
    {
      name: 'grossCollectedAmount',
      type: 'number',
      label: { ar: 'إجمالي التحصيل (ج.م)', en: 'Gross Collected (EGP)' },
      required: true,
      admin: {
        description: {
          ar: 'إجمالي المبلغ المحصّل من العملاء لكل الطلبات في الدفعة.',
          en: 'Exact gross total collected by the courier from customers for all orders in this batch.',
        },
        components: {
          Cell: '@/modules/admin/components/cells/EgpCurrencyCell#EgpCurrencyCell',
        },
      },
    },
    {
      name: 'courierFeeDeductions',
      type: 'number',
      label: { ar: 'خصم رسوم الشحن (ج.م)', en: 'Courier Fee Deductions (EGP)' },
      defaultValue: 0,
      admin: {
        description: {
          ar: 'رسوم الشحن والمناولة والتوصيل المحتجزة لدى شركة الشحن.',
          en: 'Shipping, handling, and delivery fees retained by the courier partner.',
        },
      },
    },
    {
      name: 'otherDeductions',
      type: 'number',
      label: { ar: 'خصومات أخرى (ج.م)', en: 'Other Deductions (EGP)' },
      defaultValue: 0,
      admin: {
        description: {
          ar: 'أي خصومات معتمدة أخرى مثل رسوم المرتجعات أو التحويلات البنكية.',
          en: 'Other authorized deductions (e.g., return fees, bank wire transfer fees).',
        },
      },
    },
    {
      name: 'netDepositAmount',
      type: 'number',
      label: { ar: 'صافي الإيداع (ج.م)', en: 'Net Deposit (EGP)' },
      required: true,
      admin: {
        description: {
          ar: 'صافي المبلغ المودع فعلياً في الحساب البنكي للشركة.',
          en: 'Actual net cash deposited into the company bank account.',
        },
        components: {
          Cell: '@/modules/admin/components/cells/EgpCurrencyCell#EgpCurrencyCell',
        },
      },
    },
    {
      name: 'depositSlipReference',
      type: 'text',
      label: { ar: 'مرجع الإيداع البنكي', en: 'Deposit Slip Reference' },
      required: true,
      admin: {
        description: {
          ar: 'رقم إيصال الإيداع أو مرجع التحويل البنكي.',
          en: 'Bank deposit transaction reference or wire confirmation receipt number.',
        },
      },
    },
    {
      name: 'depositDate',
      type: 'date',
      label: { ar: 'تاريخ الإيداع', en: 'Deposit Date' },
      required: true,
      admin: {
        description: {
          ar: 'تاريخ قيد المبلغ في الحساب البنكي.',
          en: 'Date the funds were credited to MWHEBA bank account.',
        },
      },
    },
    {
      name: 'orders',
      type: 'relationship',
      label: { ar: 'الطلبات المشمولة', en: 'Orders' },
      relationTo: 'orders' as any,
      hasMany: true,
      admin: {
        description: {
          ar: 'الطلبات المدرجة ضمن دفعة التسوية.',
          en: 'Orders included in this remittance batch.',
        },
      },
    },
    {
      name: 'status',
      type: 'select',
      label: { ar: 'الحالة', en: 'Status' },
      defaultValue: 'reconciled',
      options: [
        { label: { ar: 'تمت التسوية', en: 'Reconciled' }, value: 'reconciled' },
        { label: { ar: 'فارق مالي / معلّق', en: 'Discrepancy / Variance Hold' }, value: 'discrepancy' },
        { label: { ar: 'ملغي', en: 'Cancelled' }, value: 'cancelled' },
      ],
      admin: {
        position: 'sidebar',
        components: {
          Cell: '@/modules/admin/components/cells/StatusBadgeCell#StatusBadgeCell',
        },
      },
    },
    {
      name: 'varianceApproved',
      type: 'checkbox',
      label: { ar: 'اعتماد الفارق المالي', en: 'Variance Approved' },
      defaultValue: false,
      admin: {
        description: {
          ar: 'يُفعّل في حال قبول فارق مالي معتمد بين الإجمالي وصافي الإيداع.',
          en: 'Check if an authorized financial difference between gross and net was accepted.',
        },
      },
    },
    {
      name: 'varianceNotes',
      type: 'textarea',
      label: { ar: 'ملاحظات الفارق المالي', en: 'Variance Notes' },
      admin: {
        description: {
          ar: 'توضيح إلزامي يفسر أي فرق بين الإيداع الفعلي والصافي المتوقع.',
          en: 'Mandatory documentation explaining any discrepancy between deposit and expected net.',
        },
      },
    },
    {
      name: 'reconciledBy',
      type: 'relationship',
      label: { ar: 'تمت المطابقة بواسطة', en: 'Reconciled By' },
      relationTo: 'users' as any,
      admin: {
        position: 'sidebar',
        readOnly: true,
      },
    },
  ],
};
