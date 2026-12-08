import type { CollectionConfig } from 'payload';
import { hasRole } from '../../identity/access/roles';
import { formatFulfillmentStatusAr } from '../../admin/lib/formatters';
import {
  PHYSICAL_STATUSES,
  SERVICE_STATUSES,
  trackOf,
  validateTransition,
  type DeliveryMethod,
  type FulfillmentStatus,
  type FulfillmentTrack,
} from '../logic/stateMachine';

const ALL_STATUSES = Array.from(new Set<string>([...PHYSICAL_STATUSES, ...SERVICE_STATUSES]));

const IMMUTABLE_FIELDS = ['order', 'lineIndex', 'track', 'customized', 'artworkAssetId'] as const;

/**
 * One job per order line. Physical and service jobs have separate state machines (see stateMachine.ts).
 * Jobs are created ONLY by the order engine; status changes ONLY through the fulfillment service
 * (context.fulfillmentEngine), never by direct REST/admin edits.
 */
export const FulfillmentJobs: CollectionConfig = {
  slug: 'fulfillment-jobs',
  labels: {
    singular: { ar: 'مهمة تنفيذ', en: 'Fulfillment Job' },
    plural: { ar: 'مهام التنفيذ', en: 'Fulfillment Jobs' },
  },
  admin: {
    hidden: true,
    useAsTitle: 'productTitle',
    defaultColumns: ['productTitle', 'track', 'status', 'order', 'customized'],
    group: 'Operations',
    description: {
      ar: 'متابعة تنفيذ كل بند في الطلب: الإنتاج المادي للسلع أو الاستلام الإبداعي للخدمات.',
      en: 'Per-line fulfillment tracking: factory production for physical goods, creative intake for services.',
    },
    components: {
      beforeList: [
        '@/modules/admin/views/FulfillmentJobsCollectionRedirect#FulfillmentJobsCollectionListRedirect',
      ],
      edit: {
        beforeDocumentControls: [
          '@/modules/admin/views/FulfillmentJobsCollectionRedirect#FulfillmentJobsCollectionEditRedirect',
        ],
      },
    },
  },
  access: {
    // Production (operations) sees physical jobs only; creative directors see service jobs only;
    // customers see their own order's jobs; finance and everyone else see none.
    read: ({ req }) => {
      if (hasRole(req.user, ['super_admin'])) return true;
      const clauses: any[] = [];
      if (hasRole(req.user, ['operations'])) clauses.push({ track: { equals: 'physical' } });
      if (hasRole(req.user, ['creative_director'])) clauses.push({ track: { equals: 'service' } });
      if (clauses.length > 0) return clauses.length === 1 ? clauses[0] : { or: clauses };
      if (req.user && !hasRole(req.user, ['finance', 'marketer', 'catalog_manager'])) {
        return { 'order.customer': { equals: req.user.id } };
      }
      return false;
    },
    create: () => false,
    update: ({ req }) => hasRole(req.user, ['super_admin', 'operations', 'creative_director']),
    delete: () => false,
  },
  fields: [
    {
      name: 'order',
      type: 'relationship',
      relationTo: 'orders',
      label: { ar: 'الطلب', en: 'Order' },
      required: true,
      index: true,
      admin: {
        position: 'sidebar',
        readOnly: true,
      },
    },
    {
      name: 'lineIndex',
      type: 'number',
      label: { ar: 'رقم البند', en: 'Line Index' },
      required: true,
      admin: {
        position: 'sidebar',
        readOnly: true,
      },
    },
    {
      name: 'track',
      type: 'select',
      label: { ar: 'مسار التنفيذ', en: 'Track' },
      required: true,
      options: [
        { label: { ar: 'إنتاج مادي', en: 'Physical Production' }, value: 'physical' },
        { label: { ar: 'خدمة إبداعية', en: 'Service Intake' }, value: 'service' },
      ],
      admin: {
        position: 'sidebar',
        readOnly: true,
        components: {
          Cell: '@/modules/admin/components/cells/StatusBadgeCell#StatusBadgeCell',
        },
      },
    },
    {
      name: 'status',
      type: 'select',
      label: { ar: 'الحالة', en: 'Status' },
      required: true,
      index: true,
      options: ALL_STATUSES.map((value) => ({
        label: { ar: formatFulfillmentStatusAr(value).label, en: value },
        value,
      })),
      admin: {
        position: 'sidebar',
        readOnly: true,
        components: {
          Cell: '@/modules/admin/components/cells/StatusBadgeCell#StatusBadgeCell',
        },
      },
    },
    {
      name: 'customized',
      type: 'checkbox',
      label: { ar: 'مخصّص بتصميم', en: 'Customized' },
      defaultValue: false,
      admin: {
        position: 'sidebar',
        readOnly: true,
        components: {
          Cell: '@/modules/admin/components/cells/BooleanBadgeCell#BooleanBadgeCell',
        },
      },
    },
    {
      type: 'row',
      fields: [
        { name: 'productTitle', type: 'text', label: { ar: 'اسم المنتج / الخدمة', en: 'Product Title' } },
        { name: 'quantity', type: 'number', label: { ar: 'الكمية', en: 'Quantity' } },
      ],
    },
    {
      name: 'artworkAssetId',
      type: 'text',
      label: { ar: 'مرجع ملف التصميم', en: 'Artwork Asset ID' },
      admin: {
        readOnly: true,
        description: {
          ar: 'مرجع ملف التصميم (ملف خاص؛ استخدم رابط التحميل الموقّع).',
          en: 'Artwork asset reference (private file; use the signed link endpoint).',
        },
      },
    },
    { name: 'printingNotes', type: 'textarea', label: { ar: 'ملاحظات الطباعة والتنفيذ', en: 'Printing Notes' } },
    {
      name: 'statusHistory',
      type: 'json',
      label: { ar: 'سجل تغيّر الحالات', en: 'Status History' },
      defaultValue: [],
      admin: {
        readOnly: true,
        description: {
          ar: 'سجل انتقالات الحالة (يُسجّل تلقائياً من الخادم).',
          en: 'Append-only transition log (server-recorded).',
        },
      },
    },
  ],
  hooks: {
    beforeChange: [
      async ({ data, originalDoc, operation, req, context }) => {
        if (operation === 'create') {
          if (!context?.fulfillmentEngine) {
            throw new Error('FULFILLMENT_JOB_CREATE_FORBIDDEN: Jobs are created only by the order engine.');
          }
          return data;
        }

        // Immutable identity fields
        for (const field of IMMUTABLE_FIELDS) {
          if (data[field] === undefined) continue;
          const nextVal = typeof data[field] === 'object' && data[field] !== null ? (data[field] as any).id : data[field];
          const prevVal = typeof originalDoc[field] === 'object' && originalDoc[field] !== null ? originalDoc[field].id : originalDoc[field];
          if (String(nextVal ?? '') !== String(prevVal ?? '')) {
            throw new Error(`FULFILLMENT_JOB_FIELD_IMMUTABLE: '${field}' cannot be modified.`);
          }
        }

        // History is server-written only (data carries the full document on update, so compare to the stored value)
        if (
          data.statusHistory !== undefined &&
          !context?.fulfillmentEngine &&
          JSON.stringify(data.statusHistory) !== JSON.stringify(originalDoc.statusHistory ?? [])
        ) {
          throw new Error('FULFILLMENT_HISTORY_READ_ONLY: statusHistory is recorded by the server.');
        }

        if (data.status !== undefined && data.status !== originalDoc.status) {
          if (!context?.fulfillmentEngine) {
            throw new Error(
              'FULFILLMENT_STATUS_ENGINE_ONLY: Job status can only change through the fulfillment service, not by direct edit.'
            );
          }
          const track = (originalDoc.track || trackOf(originalDoc.status)) as FulfillmentTrack;
          const orderId = typeof originalDoc.order === 'object' ? originalDoc.order.id : originalDoc.order;
          const order: any = await req.payload.findByID({ collection: 'orders', id: orderId, depth: 0, req });
          const verdict = validateTransition({
            track,
            from: originalDoc.status as FulfillmentStatus,
            to: data.status as FulfillmentStatus,
            deliveryMethod: (order.deliveryMethod || 'shipping') as DeliveryMethod,
            customized: Boolean(originalDoc.customized),
            proofApproved: order.proofStatus === 'proof_approved',
            actor: context?.fulfillmentActor === 'customer_engine' ? 'customer_engine' : 'operator',
          });
          if (!verdict.ok) {
            throw new Error(`${verdict.code}: ${verdict.message}`);
          }

          // Operational Policy Gate: If order is bank_transfer and unpaid, check appliedProductionPolicy
          if (
            track === 'physical' &&
            ['in_printing', 'quality_check', 'ready_for_pickup', 'shipped', 'delivered'].includes(data.status) &&
            order?.paymentMethod === 'bank_transfer' &&
            order?.paymentStatus !== 'paid' &&
            (order?.appliedProductionPolicy || 'require_payment_clearance') === 'require_payment_clearance'
          ) {
            throw new Error(
              'PAYMENT_CLEARANCE_REQUIRED: Bank transfer payment clearance is required before physical production can begin per operational policy.'
            );
          }
        }
        return data;
      },
    ],
  },
};
