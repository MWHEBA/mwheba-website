import { APIError, type CollectionConfig } from 'payload';
import { lineHasCustomization, customizationFeePerUnit } from '@/modules/cart-checkout/logic/customizationFee';
import { validateCartMoq } from '@/modules/cart-checkout/logic/moqEngine';
import { resolveCatalogSku, resolveCatalogUnitPrice } from '@/modules/catalog/services/catalogPrice';
import { catalogSelectionError } from '@/modules/catalog/services/catalogProduct';
import { hasRole } from '@/modules/identity/access/roles';
import { localizeEgpCurrencyOptions } from '@/modules/admin/lib/formatters';
import { codAuditEntries } from '@/modules/payments/services/codAudit';
import { validateCodEligibility } from '@/modules/payments/services/codEngine';
import { getOrderLifecycleEndpoint, postOrderLifecycle } from '../endpoints/orderLifecycle';
import { calculateCheckoutAmounts, priceCheckoutLine } from '../logic/checkoutAmounts';
import { toIntegerPiastres } from '../logic/orderSnapshotEngine';
import { lifecycleAuditEntries } from '../services/orderLifecycle';

export const ordersCollectionOverride = ({
  defaultCollection,
}: {
  defaultCollection: CollectionConfig;
}): CollectionConfig => {
  // Inject custom fields into the items array inside the orderDetails tab
  const tabsField = defaultCollection.fields.find((f: any) => f.type === 'tabs') as any;
  const orderDetailsTab = tabsField?.tabs?.[0];
  const itemsField = orderDetailsTab?.fields?.find((f: any) => f.name === 'items');
  if (itemsField && Array.isArray(itemsField.fields)) {
    itemsField.fields.push(
      {
        name: 'productTitle',
        type: 'text',
        label: { ar: 'اسم المنتج (مثبّت)', en: 'Product Title' },
        admin: {
          readOnly: true,
          description: { ar: 'اسم المنتج المثبّت لحظة تأكيد الطلب.', en: 'Frozen product title at order placement' },
        },
      },
      {
        name: 'variantTitle',
        type: 'text',
        label: { ar: 'اسم المتغير (مثبّت)', en: 'Variant Title' },
        admin: {
          readOnly: true,
          description: { ar: 'اسم المتغير المثبّت لحظة تأكيد الطلب.', en: 'Frozen variant title at order placement' },
        },
      },
      {
        name: 'sku',
        type: 'text',
        label: { ar: 'رمز SKU (مثبّت)', en: 'SKU' },
        admin: {
          readOnly: true,
          description: { ar: 'رمز المخزون المثبّت لحظة تأكيد الطلب.', en: 'Frozen SKU at order placement' },
        },
      },
      {
        name: 'artworkAssetId',
        type: 'text',
        label: { ar: 'مرجع ملف التصميم', en: 'Artwork Asset ID' },
        admin: {
          readOnly: true,
          description: { ar: 'مرجع ملف التصميم أو الشعار المرفق من العميل.', en: 'Attached customer vector logo / artwork reference (D-016)' },
        },
      },
      {
        name: 'artworkStorageKey',
        type: 'text',
        label: { ar: 'مفتاح تخزين التصميم (مثبّت)', en: 'Artwork Storage Key' },
        admin: {
          readOnly: true,
          description: { ar: 'مفتاح التخزين الخاص لملف التصميم وقت إنشاء الطلب.', en: 'Frozen private storage key of the artwork at order placement' },
        },
      },
      {
        name: 'artworkOriginalFilename',
        type: 'text',
        label: { ar: 'اسم ملف التصميم الأصلي', en: 'Artwork Original Filename' },
        admin: {
          readOnly: true,
          description: { ar: 'الاسم الأصلي لملف التصميم المثبّت لحظة الطلب.', en: 'Frozen original filename of the artwork at order placement' },
        },
      },
      {
        name: 'printingNotes',
        type: 'textarea',
        label: { ar: 'ملاحظات الطباعة والتخصيص', en: 'Printing Notes' },
        admin: {
          description: { ar: 'تعليمات التخصيص والطباعة الخاصة بهذا البند.', en: 'Specific customization notes for this line' },
        },
      },
      {
        name: 'unitPrice',
        type: 'number',
        label: { ar: 'سعر الوحدة (ج.م)', en: 'Unit Price (EGP)' },
        admin: {
          readOnly: true,
          description: { ar: 'سعر الوحدة المثبّت لحظة إتمام الشراء.', en: 'Frozen catalog unit price at checkout snapshot' },
        },
      },
      {
        name: 'customizationFee',
        type: 'number',
        label: { ar: 'رسوم التخصيص للوحدة (ج.م)', en: 'Customization Fee (EGP)' },
        defaultValue: 0,
        admin: {
          readOnly: true,
          description: { ar: 'رسوم الطباعة لكل وحدة المثبّتة لحظة الشراء.', en: 'Frozen printing fee per unit at checkout snapshot (D-017)' },
        },
      },
      {
        name: 'lineTotal',
        type: 'number',
        label: { ar: 'إجمالي البند (ج.م)', en: 'Line Total (EGP)' },
        admin: {
          readOnly: true,
          description: { ar: 'الإجمالي الدقيق للبند المثبّت في الفاتورة.', en: 'Frozen penny-perfect total for this line' },
        },
      },
      {
        name: 'fulfillmentType',
        type: 'select',
        label: { ar: 'نوع التنفيذ', en: 'Fulfillment Type' },
        options: [
          { label: { ar: 'تسليم منتج مادي', en: 'Physical Delivery' }, value: 'physical' },
          { label: { ar: 'استلام خدمة رقمية', en: 'Digital Service Intake' }, value: 'service' },
        ],
        defaultValue: 'physical',
      }
    );
  }

  defaultCollection.fields = localizeEgpCurrencyOptions(defaultCollection.fields);

  return {
    ...defaultCollection,
    labels: {
      singular: { ar: 'طلب', en: 'Order' },
      plural: { ar: 'الطلبات', en: 'Orders' },
    },
    admin: {
      ...defaultCollection.admin,
      hidden: true,
      useAsTitle: 'orderNumber',
      defaultColumns: ['orderNumber', 'orderStatus', 'fulfillmentStatus', 'paymentStatus', 'remittanceStatus', 'createdAt'],
      description: {
        ar: 'إدارة طلبات العملاء وحالات التنفيذ والدفع والتحصيل',
        en: 'Manage customer orders, fulfillment progress, payments, and COD collection.',
      },
      components: {
        ...defaultCollection.admin?.components,
        beforeList: [
          ...(defaultCollection.admin?.components?.beforeList ?? []),
          '@/modules/admin/views/OrdersCollectionRedirect#OrdersCollectionListRedirect',
        ],
        edit: {
          ...defaultCollection.admin?.components?.edit,
          beforeDocumentControls: [
            ...(defaultCollection.admin?.components?.edit?.beforeDocumentControls ?? []),
            '@/modules/admin/views/OrdersCollectionRedirect#OrdersCollectionEditRedirect',
          ],
        },
      },
    },
    access: {
      ...defaultCollection.access,
      create: () => false,
      update: () => false,
      delete: () => false,
      read: (args) =>
        hasRole(args.req.user, ['super_admin', 'operations', 'finance']) ||
        defaultCollection.access?.read?.(args) ||
        false,
    },
    endpoints: [
      ...(defaultCollection.endpoints || []),
      { path: '/:id/lifecycle', method: 'get', handler: getOrderLifecycleEndpoint },
      { path: '/:id/lifecycle', method: 'post', handler: postOrderLifecycle },
    ],
    fields: [
      ...defaultCollection.fields,
      {
        name: 'orderNumber',
        type: 'text',
        label: { ar: 'رقم الطلب', en: 'Order Number' },
        unique: true,
        index: true,
        admin: {
          position: 'sidebar',
          readOnly: true,
        },
      },
      {
        name: 'cart',
        type: 'relationship',
        label: { ar: 'سلة التسوق', en: 'Cart' },
        relationTo: 'carts',
        index: true,
        admin: {
          readOnly: true,
          description: {
            ar: 'جلسة سلة التسوق المرتبطة بهذا الطلب.',
            en: 'Active cart session linked to this placed order for ambiguous recovery',
          },
        },
      },
      {
        name: 'idempotencyKey',
        type: 'text',
        label: { ar: 'مفتاح منع التكرار (Idempotency Key)', en: 'Idempotency Key' },
        index: true,
        admin: {
          readOnly: true,
          description: {
            ar: 'مفتاح إتمام الطلب لمنع تكرار العملية عند انقطاع الشبكة.',
            en: 'Checkout idempotency key for network retry deduplication',
          },
        },
      },
      {
        name: 'deliveryMethod',
        type: 'select',
        label: { ar: 'طريقة الاستلام', en: 'Delivery Method' },
        defaultValue: 'shipping',
        options: [
          { label: { ar: 'شحن قياسي', en: 'Standard Shipping' }, value: 'shipping' },
          { label: { ar: 'استلام من مقر الوكالة', en: 'Agency Office Pickup' }, value: 'pickup' },
        ],
      },
      {
        name: 'fulfillmentNotes',
        type: 'textarea',
        label: { ar: 'ملاحظات التنفيذ والتسليم', en: 'Fulfillment Notes' },
        admin: {
          description: {
            ar: 'تعليمات التجهيز أو ملاحظات الاستلام من المقر.',
            en: 'Fulfillment instructions or office pickup notes',
          },
        },
      },
      {
        name: 'companyName',
        type: 'text',
        label: { ar: 'اسم الشركة', en: 'Company Name' },
      },
      {
        name: 'contactPerson',
        type: 'text',
        label: { ar: 'الشخص المسؤول', en: 'Contact Person' },
      },
      {
        name: 'phone',
        type: 'text',
        label: { ar: 'رقم الهاتف', en: 'Phone' },
      },
      {
        name: 'taxId',
        type: 'text',
        label: { ar: 'الرقم الضريبي', en: 'Tax ID' },
      },
      {
        name: 'orderStatus',
        type: 'select',
        label: { ar: 'حالة الطلب', en: 'Order Status' },
        defaultValue: 'confirmed',
        options: [
          { label: { ar: 'مسودة', en: 'Draft' }, value: 'draft' },
          { label: { ar: 'معلّق', en: 'Pending' }, value: 'pending' },
          { label: { ar: 'مؤكد', en: 'Confirmed' }, value: 'confirmed' },
          { label: { ar: 'قيد التجهيز', en: 'Processing' }, value: 'processing' },
          { label: { ar: 'مكتمل', en: 'Completed' }, value: 'completed' },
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
        name: 'paymentStatus',
        type: 'select',
        label: { ar: 'حالة الدفع', en: 'Payment Status' },
        defaultValue: 'pending',
        options: [
          { label: { ar: 'بانتظار الدفع', en: 'Pending Payment' }, value: 'pending' },
          { label: { ar: 'غير مدفوع (COD)', en: 'Unpaid (COD)' }, value: 'unpaid' },
          { label: { ar: 'بانتظار المراجعة المالية', en: 'Pending Verification' }, value: 'pending_verification' },
          { label: { ar: 'مدفوع', en: 'Paid in Full' }, value: 'paid' },
          { label: { ar: 'فشل الدفع', en: 'Failed' }, value: 'failed' },
          { label: { ar: 'ملغي', en: 'Cancelled' }, value: 'cancelled' },
          { label: { ar: 'مسترد', en: 'Refunded' }, value: 'refunded' },
        ],
        admin: {
          position: 'sidebar',
          components: {
            Cell: '@/modules/admin/components/cells/StatusBadgeCell#StatusBadgeCell',
          },
        },
      },
      {
        name: 'paymentMethod',
        type: 'select',
        label: { ar: 'طريقة الدفع', en: 'Payment Method' },
        options: [
          { label: { ar: 'الدفع عند الاستلام (COD)', en: 'Cash on Delivery (COD)' }, value: 'cod' },
          { label: { ar: 'تحويل بنكي', en: 'Manual Bank Transfer' }, value: 'bank_transfer' },
          { label: { ar: 'دفع إلكتروني (Paymob)', en: 'Paymob Online Gateway' }, value: 'paymob' },
        ],
        admin: {
          position: 'sidebar',
        },
      },
      {
        name: 'fulfillmentStatus',
        type: 'select',
        label: { ar: 'حالة التنفيذ', en: 'Fulfillment Status' },
        defaultValue: 'unfulfilled',
        options: [
          { label: { ar: 'غير منفّذ', en: 'Unfulfilled' }, value: 'unfulfilled' },
          { label: { ar: 'قيد الإنتاج', en: 'In Production' }, value: 'in_production' },
          { label: { ar: 'جاهز للاستلام', en: 'Ready for Pickup' }, value: 'ready_for_pickup' },
          { label: { ar: 'تم الشحن', en: 'Shipped' }, value: 'shipped' },
          { label: { ar: 'تم التسليم', en: 'Delivered' }, value: 'delivered' },
          { label: { ar: 'مرتجع للمصدر', en: 'Returned to Origin / Refused' }, value: 'returned_to_origin' },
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
        name: 'remittanceStatus',
        type: 'select',
        label: { ar: 'حالة التوريد (COD)', en: 'Remittance Status' },
        defaultValue: 'not_applicable',
        options: [
          { label: { ar: 'غير منطبق', en: 'Not Applicable' }, value: 'not_applicable' },
          { label: { ar: 'بانتظار التحصيل', en: 'Pending Cash Collection' }, value: 'pending_collection' },
          { label: { ar: 'محصّل لدى المندوب', en: 'Collected by Courier' }, value: 'collected_by_courier' },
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
        name: 'proofStatus',
        type: 'select',
        label: { ar: 'حالة اعتماد التصميم', en: 'Proof Status' },
        defaultValue: 'not_required',
        options: [
          { label: { ar: 'غير مطلوب', en: 'Not Required' }, value: 'not_required' },
          { label: { ar: 'بانتظار اعتماد التصميم', en: 'Proof Pending Client Approval' }, value: 'proof_pending' },
          { label: { ar: 'تم اعتماد التصميم', en: 'Proof Approved' }, value: 'proof_approved' },
        ],
        admin: {
          position: 'sidebar',
          components: {
            Cell: '@/modules/admin/components/cells/StatusBadgeCell#StatusBadgeCell',
          },
        },
      },
      {
        name: 'proofApprovedAt',
        type: 'date',
        label: { ar: 'تاريخ اعتماد التصميم', en: 'Proof Approved At' },
        admin: {
          position: 'sidebar',
          readOnly: true,
        },
      },
      {
        name: 'codDetails',
        type: 'group',
        label: { ar: 'تفاصيل الدفع عند الاستلام (COD)', en: 'COD Details' },
        fields: [
          { name: 'requiredAmount', type: 'number', label: { ar: 'المبلغ المطلوب (ج.م)', en: 'Required Amount' }, admin: { readOnly: true } },
          { name: 'collectedAmount', type: 'number', label: { ar: 'المبلغ المحصّل (ج.م)', en: 'Collected Amount' }, admin: { readOnly: true } },
          {
            name: 'collectorType',
            type: 'select',
            label: { ar: 'جهة التحصيل', en: 'Collector Type' },
            options: [
              { label: { ar: 'مندوب الشحن', en: 'Courier' }, value: 'courier' },
              { label: { ar: 'موظف المكتب', en: 'Office Staff' }, value: 'office_staff' },
            ],
            admin: { readOnly: true },
          },
          { name: 'collectorName', type: 'text', label: { ar: 'اسم المحصّل', en: 'Collector Name' }, admin: { readOnly: true } },
          { name: 'collectedAt', type: 'date', label: { ar: 'تاريخ التحصيل', en: 'Collected At' }, admin: { readOnly: true } },
          { name: 'collectionReference', type: 'text', label: { ar: 'مرجع إيصال التحصيل', en: 'Collection Reference' }, admin: { readOnly: true } },
          { name: 'courierRemittanceBatchId', type: 'text', label: { ar: 'مرجع دفعة التوريد', en: 'Courier Remittance Batch ID' }, admin: { readOnly: true } },
          { name: 'refusalReason', type: 'text', label: { ar: 'سبب رفض الاستلام', en: 'Refusal Reason' }, admin: { readOnly: true } },
          { name: 'refusalRecordedAt', type: 'date', label: { ar: 'تاريخ تسجيل الرفض', en: 'Refusal Recorded At' }, admin: { readOnly: true } },
        ],
      },
      {
        name: 'shippingFee',
        type: 'number',
        label: { ar: 'رسوم الشحن (ج.م)', en: 'Shipping Fee (EGP)' },
        defaultValue: 0,
        admin: {
          readOnly: true,
          description: {
            ar: 'رسوم الشحن أو التجهيز المحتسبة للطلب.',
            en: 'Calculated shipping fee or office pickup charge.',
          },
        },
      },
      {
        name: 'paidAt',
        type: 'date',
        label: { ar: 'تاريخ السداد', en: 'Paid At' },
        admin: {
          position: 'sidebar',
          readOnly: true,
        },
      },
      {
        name: 'subtotal',
        type: 'number',
        label: { ar: 'المجموع الفرعي (ج.م)', en: 'Subtotal (EGP)' },
        admin: {
          readOnly: true,
          description: {
            ar: 'المجموع الفرعي قبل رسوم الطباعة والتخصيص والشحن.',
            en: 'Subtotal before separate customization and printing charges.',
          },
        },
      },
      {
        name: 'totalCustomizationFees',
        type: 'number',
        label: { ar: 'إجمالي رسوم التخصيص (ج.م)', en: 'Total Customization Fees (EGP)' },
        defaultValue: 0,
        admin: {
          readOnly: true,
          description: {
            ar: 'مجموع رسوم التخصيص والطباعة عبر كل بنود الطلب.',
            en: 'Total itemized customization/printing fees across all lines (D-017).',
          },
        },
      },
      {
        name: 'taxAmount',
        type: 'number',
        label: { ar: 'قيمة الضريبة (ج.م)', en: 'Tax Amount (EGP)' },
        defaultValue: 0,
        admin: {
          readOnly: true,
          description: {
            ar: 'ضريبة القيمة المضافة (تبقى 0 حتى المراجعة المحاسبية والقانونية).',
            en: 'Statutory VAT / sales tax (default 0 until formally reviewed with agency tax counsel per PAY-05).',
          },
        },
      },
      {
        name: 'taxReviewStatus',
        type: 'select',
        label: { ar: 'حالة المراجعة الضريبية', en: 'Tax Review Status' },
        defaultValue: 'pending_accountant_review',
        options: [
          { label: { ar: 'بانتظار مراجعة المحاسب والمستشار الضريبي', en: 'Pending Accountant Legal & Tax Review' }, value: 'pending_accountant_review' },
          { label: { ar: 'معفى من الضريبة', en: 'Tax Exempt' }, value: 'tax_exempt' },
          { label: { ar: 'تم تطبيق الضريبة', en: 'Tax Applied' }, value: 'tax_applied' },
        ],
        admin: {
          position: 'sidebar',
          description: {
            ar: 'حالة مراجعة المعاملة الضريبية للطلب.',
            en: 'Legal tax boundary review status (PAY-05).',
          },
        },
      },
      {
        name: 'grandTotalPiastres',
        type: 'number',
        label: { ar: 'الإجمالي النهائي بالقروش', en: 'Grand Total (Piastres)' },
        admin: {
          readOnly: true,
          description: {
            ar: 'الإجمالي بوحدة القرش الصحيح (100 قرش = 1 جنيه) لدقة البوابة والسجل المالي.',
            en: 'Integer piastres (100 piastres = 1 EGP) for gateway and audit ledger precision.',
          },
        },
      },
      {
        name: 'reconciliationReference',
        type: 'text',
        label: { ar: 'مرجع المطابقة المالية', en: 'Reconciliation Reference' },
        admin: {
          readOnly: true,
          description: {
            ar: 'كود المطابقة في كشف الحساب البنكي أو مرجع توريد المندوب.',
            en: 'Reconciled bank statement transaction code or courier remittance reference.',
          },
        },
      },
      {
        name: 'auditLog',
        type: 'array',
        label: { ar: 'سجل التدقيق المالي والتنفيذي', en: 'Audit Log' },
        labels: {
          singular: { ar: 'قيد سجل', en: 'Audit Entry' },
          plural: { ar: 'سجل التدقيق', en: 'Audit Log Entries' },
        },
        access: { read: ({ req }) => hasRole(req.user, ['super_admin', 'operations', 'finance']) },
        fields: [
          {
            name: 'entry',
            type: 'text',
            label: { ar: 'تفاصيل القيد', en: 'Entry' },
          },
        ],
        admin: {
          readOnly: true,
          description: {
            ar: 'سجل آلي غير قابل للتعديل لتغييرات الحالة المالية والتنفيذية.',
            en: 'Server-recorded append-only audit trail of financial and fulfillment status changes.',
          },
        },
      },
      {
        name: 'appliedTariff',
        type: 'json',
        label: { ar: 'التعريفة المطبّقة (مثبّتة)', en: 'Applied Tariff' },
        admin: {
          readOnly: true,
          description: {
            ar: 'لقطة جدول تعريفة التوصيل المطبّقة لحظة إنشاء الطلب.',
            en: 'Frozen delivery tariff schedule snapshot applied at order placement (D-015).',
          },
        },
      },
      {
        name: 'appliedProductionPolicy',
        type: 'select',
        label: { ar: 'سياسة بدء الإنتاج المطبّقة', en: 'Applied Production Policy' },
        defaultValue: 'require_payment_clearance',
        options: [
          { label: { ar: 'اشتراط تأكيد الدفع قبل الإنتاج', en: 'Require Payment Clearance Before Production' }, value: 'require_payment_clearance' },
          { label: { ar: 'السماح بالإنتاج الفوري', en: 'Allow Immediate Production' }, value: 'allow_immediate_production' },
        ],
        admin: {
          readOnly: true,
          position: 'sidebar',
          description: {
            ar: 'نسخة سياسة الإنتاج المثبّتة لحظة تقديم الطلب.',
            en: 'Frozen production policy snapshot applied at order placement.',
          },
        },
      },
    ],
    hooks: {
      ...defaultCollection.hooks,
      beforeValidate: [
        ...(defaultCollection.hooks?.beforeValidate || []),
        async ({ data, req, operation, originalDoc, context }: any) => {
          if (!data) return data;

          // DEFENSE 0: PAYMENT METHOD IMMUTABILITY
          // Once an order is created, mutating paymentMethod is strictly prohibited!
          if (operation === 'update' && originalDoc) {
            const codCollectionEngine = Boolean(context?.isCodCollectionEngine || req.context?.isCodCollectionEngine);
            const codRemittanceEngine = Boolean(context?.isCourierRemittanceEngine || req.context?.isCourierRemittanceEngine);
            if (
              !codCollectionEngine &&
              !codRemittanceEngine &&
              data.auditLog !== undefined &&
              JSON.stringify(codAuditEntries(data.auditLog)) !== JSON.stringify(codAuditEntries(originalDoc.auditLog))
            ) {
              throw new APIError('COD_SETTLEMENT_ENGINE_ONLY: Cash settlement audit entries are managed by the settlement workflow.', 409);
            }
            if (originalDoc.paymentMethod === 'cod') {
              const changed = (field: string) =>
                data[field] !== undefined && (data[field] ?? null) !== (originalDoc[field] ?? null);
              const changedDetail = (field: string) =>
                (data.codDetails === null || data.codDetails?.[field] !== undefined) &&
                (data.codDetails?.[field] ?? null) !== (originalDoc.codDetails?.[field] ?? null);
              const changesCollection =
                ['requiredAmount', 'collectedAmount', 'collectorType', 'collectorName', 'collectedAt', 'collectionReference'].some(
                  changedDetail
                ) ||
                ['paidAt', 'reconciliationReference'].some(changed) ||
                (data.paymentStatus !== 'paid' && changed('paymentStatus'));
              const changesRemittance =
                changedDetail('courierRemittanceBatchId') || (!codCollectionEngine && changed('remittanceStatus'));
              if ((!codCollectionEngine && changesCollection) || (!codRemittanceEngine && changesRemittance)) {
                throw new APIError('COD_SETTLEMENT_ENGINE_ONLY: Use the cash collection or courier remittance workflow.', 409);
              }
            }
            const lifecycleEngine = Boolean(context?.orderLifecycleEngine || req.context?.orderLifecycleEngine);
            if (!lifecycleEngine) {
              const changesTerminal = ['status', 'orderStatus', 'fulfillmentStatus'].some(
                (field) =>
                  data[field] !== undefined &&
                  data[field] !== originalDoc[field] &&
                  ['cancelled', 'returned_to_origin'].some(
                    (status) => data[field] === status || originalDoc[field] === status
                  )
              );
              const changesRefusal = ['refusalReason', 'refusalRecordedAt'].some(
                (field) =>
                  (data.codDetails === null || data.codDetails?.[field] !== undefined) &&
                  (data.codDetails?.[field] ?? null) !== (originalDoc.codDetails?.[field] ?? null)
              );
              const changesAudit =
                data.auditLog !== undefined &&
                JSON.stringify(lifecycleAuditEntries(data.auditLog)) !== JSON.stringify(lifecycleAuditEntries(originalDoc.auditLog));
              if (changesTerminal || changesRefusal || changesAudit) {
                throw new APIError('ORDER_LIFECYCLE_ENGINE_ONLY: Use the order cancellation, refusal, or return inspection workflow.', 409);
              }
            }

            if (data.paymentMethod && originalDoc.paymentMethod && data.paymentMethod !== originalDoc.paymentMethod) {
              throw new Error(
                `PAYMENT_METHOD_IMMUTABLE: Modifying paymentMethod on an existing order from '${originalDoc.paymentMethod}' to '${data.paymentMethod}' is strictly prohibited. The customer must place a new order if they wish to change payment methods.`
              );
            }
            if (originalDoc.paymentMethod) {
              data.paymentMethod = originalDoc.paymentMethod;
            }

            // DEFENSE 1: PROTECT FROZEN FINANCIAL SNAPSHOT & LINE ITEMS ON UPDATE (Issue 1)
            // When updating an order, modifying line items, quantities, or products is strictly forbidden!
            if (data.items && Array.isArray(data.items)) {
              const origItems = originalDoc.items || [];
              if (data.items.length !== origItems.length) {
                throw new Error('Order Immutability Error: Modifying purchased items count on an existing order is strictly prohibited.');
              }
              for (let i = 0; i < data.items.length; i++) {
                const it = data.items[i];
                const orig = origItems[i];
                const itProdId = typeof it.product === 'object' && it.product !== null ? it.product.id : it.product;
                const origProdId = typeof orig.product === 'object' && orig.product !== null ? orig.product.id : orig.product;
                const itVarId = typeof it.variant === 'object' && it.variant !== null ? it.variant.id : it.variant;
                const origVarId = typeof orig.variant === 'object' && orig.variant !== null ? orig.variant.id : orig.variant;

                if (
                  String(itProdId) !== String(origProdId) ||
                  String(itVarId || '') !== String(origVarId || '') ||
                  Number(it.quantity) !== Number(orig.quantity)
                ) {
                  throw new Error(
                    `Order Immutability Error: Modifying purchased items, quantities (${orig.quantity} -> ${it.quantity}), or variants on an existing order is strictly prohibited.`
                  );
                }
              }
            }

            // DEFENSE 2: TERMINAL PAID STATUS IMMUTABILITY
            // An order that has been paid in full can NEVER regress to failed or pending
            if (originalDoc.paymentStatus === 'paid') {
              if (data.paymentStatus && data.paymentStatus !== 'paid' && data.paymentStatus !== 'refunded') {
                data.paymentStatus = 'paid';
              }
            }

            // DEFENSE 3: PRE-PRODUCTION PROOF APPROVAL GATE (D-023)
            // Proof approval is performed ONLY by the customer's own approval engine; an operator cannot
            // approve in the same update that advances fulfillment, nor set proofStatus directly.
            const approvalEngine = Boolean(context?.isProofApprovalEngine || req?.context?.isProofApprovalEngine);
            if (data.proofStatus !== undefined && data.proofStatus !== originalDoc.proofStatus && !approvalEngine) {
              throw new Error(
                'PROOF_STATUS_ENGINE_ONLY: proofStatus can only change through the customer proof approval flow.'
              );
            }
            if (data.proofApprovedAt !== undefined && !approvalEngine) {
              data.proofApprovedAt = originalDoc.proofApprovedAt;
            }
            if (originalDoc.proofStatus === 'proof_pending') {
              const targetFulfillment = data.fulfillmentStatus;
              if (targetFulfillment && ['in_production', 'ready_for_pickup', 'shipped', 'delivered'].includes(targetFulfillment)) {
                throw new Error(
                  `PROOF_NOT_APPROVED: Cannot transition order to fulfillment status '${targetFulfillment}' while proofStatus is 'proof_pending'. Client proof must be approved first.`
                );
              }
            }

            // Order-level production/delivery statuses are derived by the fulfillment engine from line jobs.
            if (
              data.fulfillmentStatus !== undefined &&
              data.fulfillmentStatus !== originalDoc.fulfillmentStatus &&
              ['in_production', 'ready_for_pickup', 'shipped', 'delivered'].includes(data.fulfillmentStatus) &&
              !(context?.fulfillmentEngine || req?.context?.fulfillmentEngine)
            ) {
              throw new Error(
                `FULFILLMENT_STATUS_ENGINE_ONLY: Order fulfillment status '${data.fulfillmentStatus}' is derived from line-level fulfillment jobs and cannot be set directly.`
              );
            }

            // DEFENSE 4: REJECT PAYMENT ON CANCELLED OR REFUSED ORDERS
            if (
              (originalDoc.orderStatus === 'cancelled' ||
                originalDoc.status === 'cancelled' ||
                originalDoc.fulfillmentStatus === 'returned_to_origin') &&
              data.paymentStatus === 'paid'
            ) {
              throw new Error(
                `CANNOT_COLLECT_CANCELLED_OR_REFUSED_ORDER: Cannot mark a cancelled or refused order as paid.`
              );
            }

            // DEFENSE 5: COMPREHENSIVE PAYMENT STATUS MUTATION RESTRICTION (D-022)
            // Direct manual update of paymentStatus to 'paid' by Admin/API without the verified pipeline for that paymentMethod is strictly blocked!
            if (originalDoc.paymentStatus !== 'paid' && data.paymentStatus === 'paid') {
              const isAuthorizedAny = Boolean(
                context?.isBankTransferVerification ||
                req?.context?.isBankTransferVerification ||
                context?.isCodCollectionEngine ||
                req?.context?.isCodCollectionEngine ||
                context?.isPaymentWebhook ||
                req?.context?.isPaymentWebhook
              );

              const method = originalDoc.paymentMethod || data.paymentMethod;

              if (!isAuthorizedAny) {
                if (method === 'cod') {
                  throw new Error(
                    'DIRECT_COD_PAYMENT_STATUS_MUTATION_FORBIDDEN: Direct manual transition of a COD order to paid is strictly prohibited. COD payments can only be marked as paid through the authorized recordCodCollection pipeline within an active transaction and with an immutable collection receipt.'
                  );
                } else if (method === 'bank_transfer') {
                  throw new Error(
                    'DIRECT_BANK_TRANSFER_PAYMENT_STATUS_MUTATION_FORBIDDEN: Direct manual transition of a bank transfer order to paid is strictly prohibited. Bank transfer orders can only be marked as paid through an approved bank transfer reconciliation record.'
                  );
                } else if (method === 'paymob') {
                  throw new Error(
                    'DIRECT_GATEWAY_PAYMENT_STATUS_MUTATION_FORBIDDEN: Direct manual transition of a gateway payment order to paid is strictly prohibited. Gateway payments can only be marked as paid through verified webhook callbacks.'
                  );
                } else {
                  throw new Error(
                    'DIRECT_PAYMENT_STATUS_MUTATION_FORBIDDEN: Direct manual transition of an order to paid is strictly prohibited. Orders can only be marked as paid through authorized payment verification pipelines.'
                  );
                }
              }

              // If authorized context is present, perform method-specific checks
              if (method === 'cod') {
                const isAuthorizedCod = Boolean(context?.isCodCollectionEngine || req?.context?.isCodCollectionEngine);
                const hasCollectionRef = Boolean(data.codDetails?.collectionReference);
                if (!isAuthorizedCod || !hasCollectionRef || !req.transactionID) {
                  throw new Error(
                    'DIRECT_COD_PAYMENT_STATUS_MUTATION_FORBIDDEN: Direct manual transition of a COD order to paid is strictly prohibited. COD payments can only be marked as paid through the authorized recordCodCollection pipeline within an active transaction and with an immutable collection receipt.'
                  );
                }
                const collections = await req.payload.find({
                  collection: 'payment-collections',
                  where: {
                    and: [
                      { order: { equals: originalDoc.id } },
                      { receiptReference: { equals: data.codDetails.collectionReference } },
                    ],
                  },
                  req,
                  limit: 1,
                });
                if (!collections || collections.docs.length === 0) {
                  throw new Error(
                    'MISSING_COLLECTION_RECORD: Cannot mark COD order as paid without an associated verified PaymentCollection record inside the transaction.'
                  );
                }
              } else if (method === 'bank_transfer') {
                const isAuthorizedBank = Boolean(context?.isBankTransferVerification || req?.context?.isBankTransferVerification);
                if (!isAuthorizedBank) {
                  throw new Error(
                    'DIRECT_BANK_TRANSFER_PAYMENT_STATUS_MUTATION_FORBIDDEN: Direct manual transition of a bank transfer order to paid is strictly prohibited. Bank transfer orders can only be marked as paid through an approved bank transfer reconciliation record.'
                  );
                }
                const approvedTransfers = await req.payload.find({
                  collection: 'bank-transfers',
                  where: {
                    and: [
                      { order: { equals: originalDoc.id } },
                      { status: { equals: 'approved' } },
                    ],
                  },
                  req,
                  limit: 1,
                });
                if (!approvedTransfers || approvedTransfers.docs.length === 0) {
                  throw new Error(
                    'MISSING_APPROVED_BANK_TRANSFER: Cannot mark bank transfer order as paid without an approved and reconciled bank transfer record.'
                  );
                }

                // Verify that the approved bank transfer amount matches the order total with exact integer piastre equality
                const transfer = approvedTransfers.docs[0];
                const transferAmount = Number(transfer.confirmedAmount || transfer.claimedAmount || 0);
                const expectedTotal = Number(originalDoc.total || originalDoc.amount || 0);

                const transferPiastres = toIntegerPiastres(transferAmount, 'Approved bank transfer amount');
                const orderTotalPiastres = toIntegerPiastres(expectedTotal, 'Order grand total');

                if (transferPiastres !== orderTotalPiastres) {
                  throw new Error(
                    `BANK_TRANSFER_AMOUNT_MISMATCH: Approved bank transfer amount (${transferAmount} EGP / ${transferPiastres} piastres) does not match order grand total (${expectedTotal} EGP / ${orderTotalPiastres} piastres). Exact piastre equality is required.`
                  );
                }
              } else if (method === 'paymob') {
                const isAuthorizedPaymob = Boolean(context?.isPaymentWebhook || req?.context?.isPaymentWebhook);
                if (!isAuthorizedPaymob) {
                  throw new Error(
                    'DIRECT_GATEWAY_PAYMENT_STATUS_MUTATION_FORBIDDEN: Direct manual transition of a gateway payment order to paid is strictly prohibited. Gateway payments can only be marked as paid through verified webhook callbacks.'
                  );
                }
              }
            }

            // Enforce complete preservation of the existing order snapshot
            // Only restore snapshot fields if the update payload attempted to provide/mutate them
            if (data.items !== undefined) {
              data.items = originalDoc.items;
            }
            if (data.amount !== undefined) {
              data.amount = originalDoc.amount;
            }
            if (data.subtotal !== undefined) {
              data.subtotal = originalDoc.subtotal;
            }
            if (data.totalCustomizationFees !== undefined) {
              data.totalCustomizationFees = originalDoc.totalCustomizationFees;
            }
            if (data.shippingFee !== undefined) {
              data.shippingFee = originalDoc.shippingFee;
            }
            if (data.deliveryMethod !== undefined) {
              data.deliveryMethod = originalDoc.deliveryMethod;
            }
            if (data.shippingAddress !== undefined) {
              data.shippingAddress = originalDoc.shippingAddress;
            }
            if (data.appliedTariff !== undefined) {
              data.appliedTariff = originalDoc.appliedTariff;
            }
            for (const field of ['orderNumber', 'cart', 'idempotencyKey', 'currency', 'appliedProductionPolicy', 'customer', 'customerEmail']) {
              if (data[field] !== undefined) data[field] = originalDoc[field];
            }
            if (data.taxAmount !== undefined) {
              data.taxAmount = originalDoc.taxAmount;
            }
            if (data.taxReviewStatus === undefined && originalDoc.taxReviewStatus) {
              data.taxReviewStatus = originalDoc.taxReviewStatus;
            }
            if (data.grandTotalPiastres === undefined && originalDoc.grandTotalPiastres) {
              data.grandTotalPiastres = originalDoc.grandTotalPiastres;
            }

            // Enforce mathematical financial consistency on updates while preserving frozen coupon-discounted totals
            const curSub = Number(data.subtotal ?? originalDoc.subtotal ?? 0);
            const curFees = Number(data.totalCustomizationFees ?? originalDoc.totalCustomizationFees ?? 0);
            const curShip = Number(data.shippingFee ?? originalDoc.shippingFee ?? 0);
            const curTax = Number(data.taxAmount ?? originalDoc.taxAmount ?? 0);
            const curComputedTotal = curSub + curFees + curShip + curTax;
            data.grandTotalPiastres = originalDoc.grandTotalPiastres
              ?? (originalDoc.paymentMethod === 'cod'
                ? toIntegerPiastres(
                  Number(originalDoc.amount ?? originalDoc.total), 'Frozen COD order total',
                )
                : toIntegerPiastres(curComputedTotal, 'Order ledger total'));
            return data;
          }

          // INITIAL ORDER CREATION LOGIC (operation === 'create')
          // 1. Enforce non-empty items
          if (!data.items || !Array.isArray(data.items) || data.items.length === 0) {
            throw new Error('Order Validation Failed: An order must contain at least one line item.');
          }

          // 2. Fetch all referenced products and variants
          const productMap = new Map<string | number, any>();
          const variantMap = new Map<string | number, any>();

          for (const item of data.items) {
            const prodId = typeof item.product === 'object' && item.product !== null ? item.product.id : item.product;
            if (!prodId) throw new Error('Order Validation Failed: Line item is missing product reference.');
            if (!productMap.has(prodId)) {
              const product = await req.payload.findByID({
                collection: 'products',
                id: prodId,
                depth: 0,
                joins: false,
                draft: false,
                disableErrors: true,
                req,
              });
              productMap.set(prodId, product);
            }

            const varId = typeof item.variant === 'object' && item.variant !== null ? item.variant.id : item.variant ?? undefined;
            if (varId !== undefined && !variantMap.has(varId)) {
              const variant = await req.payload.findByID({
                collection: 'variants',
                id: varId,
                depth: 0,
                draft: false,
                disableErrors: true,
                req,
              });
              variantMap.set(varId, variant);
            }
            const selectionError = catalogSelectionError(
              productMap.get(prodId),
              varId,
              varId === undefined ? undefined : variantMap.get(varId),
              Boolean(item.artworkAssetId),
            );
            if (selectionError) {
              throw new APIError(selectionError, 422, undefined, true);
            }
          }

          // 3. DEFENSE 3: Ownership validation & artwork snapshot freezing (Issue 3)
          const orderCustomerId = typeof data.customer === 'object' && data.customer !== null ? data.customer.id : data.customer;
          for (const item of data.items) {
            if (item.artworkAssetId) {
              const asset = await req.payload.findByID({
                collection: 'artwork-assets',
                id: item.artworkAssetId,
                req,
              });
              if (!asset) {
                throw new Error(`Artwork Asset not found: ${item.artworkAssetId}`);
              }
              const assetUploaderId = typeof asset.uploader === 'object' && asset.uploader !== null ? asset.uploader.id : asset.uploader;
              if (assetUploaderId && orderCustomerId && String(assetUploaderId) !== String(orderCustomerId) && !hasRole(req.user, ['super_admin', 'operations'])) {
                throw new Error('Forbidden: Customer cannot attach artwork assets owned by another user.');
              }
              // Freeze file snapshot directly onto order item
              item.artworkStorageKey = asset.storageKey;
              item.artworkOriginalFilename = asset.originalFilename;
            }
          }

          // 4. Server-side MOQ Validation (D-009)
          const cartForMoq = data.items.map((item: any) => {
            const prodId = typeof item.product === 'object' && item.product !== null ? item.product.id : item.product;
            const prod = productMap.get(prodId);
            return {
              productId: String(prodId),
              productTitle: prod.title || 'Product',
              itemType: prod.itemType || 'physical',
              minOrderQuantity: prod.minOrderQuantity || 1,
              quantity: Number(item.quantity) || 1,
              variantId: item.variant ? String(typeof item.variant === 'object' ? item.variant.id : item.variant) : undefined,
            };
          });

          const moqCheck = validateCartMoq(cartForMoq);
          if (!moqCheck.valid) {
            throw new Error(`MOQ Violation (D-009): ${moqCheck.errors.join('; ')}`);
          }

          // 4b. COD Scope & Validation Rules at Order Creation Hook (D-021, D-022)
          if (data.paymentMethod === 'cod') {
            const eligibility = validateCodEligibility(
              data.items.map((item: any) => {
                const prodId = typeof item.product === 'object' && item.product !== null ? item.product.id : item.product;
                return { itemType: productMap.get(prodId)?.itemType };
              })
            );
            if (!eligibility.eligible) {
              throw new APIError(`${eligibility.code}: ${eligibility.message}`, 422);
            }

            // Enforce server-authoritative initial states for COD
            data.paymentStatus = 'unpaid';
            data.remittanceStatus = 'pending_collection';
            data.orderStatus = 'confirmed';
          } else if (data.paymentMethod === 'bank_transfer' || data.paymentMethod === 'paymob') {
            data.paymentStatus = data.paymentStatus || 'unpaid';
            data.remittanceStatus = 'not_applicable';
            data.orderStatus = data.orderStatus || 'pending';
          }

          const hasCustomization = data.items.some((item: any) => lineHasCustomization(item));
          data.proofStatus = hasCustomization ? 'proof_pending' : 'not_required';

          // 5. Freeze the current catalog price and SKU for each line.
          const pricedLines = data.items.map((item: any) => {
            const prodId = typeof item.product === 'object' && item.product !== null ? item.product.id : item.product;
            const prod = productMap.get(prodId);

            const varId = typeof item.variant === 'object' && item.variant !== null ? item.variant.id : item.variant;
            const variantDoc = varId ? variantMap.get(varId) : undefined;
            const unitPrice = resolveCatalogUnitPrice(prod, variantDoc) ?? 0;

            const qty = Number(item.quantity) || 1;
            const feePerUnit = customizationFeePerUnit(item, prod);
            const linePrice = priceCheckoutLine(unitPrice, feePerUnit, qty);

            // Freeze values onto the persisted line item
            item.productTitle = prod.title || '';
            item.variantTitle = variantDoc?.title || '';
            item.sku = resolveCatalogSku(prod, variantDoc) ?? '';
            item.unitPrice = unitPrice;
            item.customizationFee = feePerUnit;
            item.lineTotal = linePrice.lineTotal;
            item.fulfillmentType = prod.itemType || 'physical';

            return linePrice;
          });

          const shippingFee = Number(data.shippingFee ?? data.fulfillment?.shippingFee ?? 0);
          const taxAmount = Number(data.taxAmount || 0);
          const amounts = calculateCheckoutAmounts(pricedLines, shippingFee, taxAmount);
          if (amounts.grandTotalPiastres <= 0) {
            throw new Error('INVALID_MONETARY_AMOUNT: Order grand total must be greater than zero.');
          }
          data.subtotal = amounts.subtotal;
          data.totalCustomizationFees = amounts.totalCustomizationFees;
          data.shippingFee = amounts.shippingFee;
          data.taxAmount = amounts.taxAmount;
          data.taxReviewStatus = data.taxReviewStatus || 'pending_accountant_review';
          data.amount = amounts.grandTotal;
          data.total = amounts.grandTotal;
          data.grandTotalPiastres = amounts.grandTotalPiastres;

          if (data.deliveryMethod === 'pickup' && !data.appliedTariff?.configurationReference) {
            if (!data.fulfillmentNotes || !data.fulfillmentNotes.includes('Office Pickup')) {
              data.fulfillmentNotes = data.fulfillmentNotes ? `${data.fulfillmentNotes} (Office Pickup)` : 'Office Pickup';
            }
          }

          if (!data.orderNumber) {
            try {
              const pool = (req.payload?.db as any)?.pool;
              if (pool) {
                const seqRes = await pool.query("SELECT nextval('order_number_seq') AS seq");
                const seq = seqRes.rows[0]?.seq || Math.floor(10000 + Math.random() * 90000);
                data.orderNumber = `MWH-${new Date().getFullYear()}-${String(seq).padStart(5, '0')}`;
              } else {
                data.orderNumber = `MWH-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;
              }
            } catch {
              data.orderNumber = `MWH-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;
            }
          }

          if (!data.orderStatus) {
            data.orderStatus = 'pending';
          }
          if (!data.paymentStatus) {
            data.paymentStatus = 'unpaid';
          }
          if (!data.fulfillmentStatus) {
            data.fulfillmentStatus = 'unfulfilled';
          }

          if (!data.auditLog || data.auditLog.length === 0) {
            data.auditLog = [
              {
                entry: `Order created in pending state. Frozen total: ${amounts.grandTotal} EGP.`,
              },
            ];
          }

          return data;
        },
      ],
    },
  };
};

export const transactionsCollectionOverride = ({
  defaultCollection,
}: {
  defaultCollection: CollectionConfig;
}): CollectionConfig => ({
  ...defaultCollection,
  admin: {
    ...defaultCollection.admin,
    hidden: true,
  },
  access: {
    ...defaultCollection.access,
    create: () => false,
    update: () => false,
    delete: () => false,
  },
  fields: localizeEgpCurrencyOptions(
    defaultCollection.fields.map((field: any) =>
      field.name === 'cart' ? { ...field, label: { ar: 'سلة التسوق', en: 'Cart' } } : field
    )
  ),
});
