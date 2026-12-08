import type { CollectionConfig } from 'payload';
import { lockOrderRow } from '@/modules/orders/services/orderTransaction';
import { toIntegerPiastres } from '../../orders/logic/orderSnapshotEngine';
import { hasRole } from '../../identity/access/roles';
import { validateReceiptOwnership } from '../services/bankTransferService';

// Global in-process mutex to serialize concurrent approvals with the same reconciliation code
const reconciliationCodeMutexes = new Map<string, Promise<void>>();

export const BankTransfers: CollectionConfig = {
  slug: 'bank-transfers',
  labels: {
    singular: { ar: 'تحويل بنكي', en: 'Bank Transfer' },
    plural: { ar: 'التحويلات البنكية', en: 'Bank Transfers' },
  },
  admin: {
    hidden: true,
    useAsTitle: 'bankReferenceCode',
    defaultColumns: ['bankReferenceCode', 'order', 'claimedAmount', 'status', 'verifiedAt'],
    description: {
      ar: 'مراجعة واعتماد إيصالات التحويلات البنكية المرتبطة بالطلبات',
      en: 'Review and reconcile bank deposit transfer receipts submitted for orders.',
    },
    components: {
      beforeList: [
        '@/modules/admin/views/FinanceCollectionsRedirect#BankTransfersCollectionRedirect',
      ],
      edit: {
        beforeDocumentControls: [
          '@/modules/admin/views/FinanceCollectionsRedirect#BankTransfersCollectionRedirect',
        ],
      },
    },
  },
  access: {
    read: ({ req }) => {
      // Finance and super_admin have global read access
      if (hasRole(req.user, ['super_admin', 'finance'])) {
        return true;
      }
      // Authenticated users can only read transfers they submitted
      if (req.user) {
        return { submittedBy: { equals: req.user.id } };
      }
      return false;
    },
    create: () => false, // Submitted exclusively via bankTransferService (overrideAccess: true)
    update: () => false, // Verified/rejected exclusively via verifyBankTransfer (overrideAccess: true)
    delete: () => false, // Immutable financial record
  },
  fields: [
    {
      name: 'order',
      type: 'relationship',
      relationTo: 'orders',
      label: { ar: 'الطلب', en: 'Order' },
      required: true,
    },
    {
      name: 'submittedBy',
      type: 'relationship',
      relationTo: 'users',
      label: { ar: 'مقدّم الإيصال', en: 'Submitted By' },
      admin: {
        readOnly: true,
        position: 'sidebar',
      },
    },
    {
      name: 'receiptFile',
      type: 'relationship',
      relationTo: 'media',
      label: { ar: 'ملف الإيصال', en: 'Receipt File' },
      required: false,
    },
    {
      name: 'receiptStorageKey',
      type: 'text',
      label: { ar: 'مفتاح تخزين الإيصال', en: 'Receipt Storage Key' },
      admin: {
        readOnly: true,
        description: {
          ar: 'مفتاح التخزين الخاص لملف إيصال الإيداع البنكي المرفوع.',
          en: 'Object storage key for uploaded bank deposit receipt slip.',
        },
      },
    },
    {
      name: 'claimedAmount',
      type: 'number',
      label: { ar: 'المبلغ المصرّح به (ج.م)', en: 'Claimed Amount (EGP)' },
      required: true,
      admin: {
        components: {
          Cell: '@/modules/admin/components/cells/EgpCurrencyCell#EgpCurrencyCell',
        },
      },
    },
    {
      name: 'confirmedAmount',
      type: 'number',
      label: { ar: 'المبلغ المؤكد (ج.م)', en: 'Confirmed Amount (EGP)' },
      admin: {
        description: {
          ar: 'المبلغ الفعلي المؤكد في كشف الحساب البنكي.',
          en: 'Actual confirmed deposit amount credited to the MWHEBA bank account as shown on the official bank statement.',
        },
      },
    },
    {
      name: 'bankReferenceCode',
      type: 'text',
      label: { ar: 'مرجع التحويل البنكي', en: 'Bank Reference Code' },
      required: true,
    },
    {
      name: 'status',
      type: 'select',
      label: { ar: 'حالة المراجعة', en: 'Status' },
      defaultValue: 'pending_verification',
      options: [
        { label: { ar: 'بانتظار المراجعة', en: 'Pending Verification' }, value: 'pending_verification' },
        { label: { ar: 'معتمد', en: 'Approved' }, value: 'approved' },
        { label: { ar: 'مرفوض', en: 'Rejected' }, value: 'rejected' },
      ],
      required: true,
      admin: {
        components: {
          Cell: '@/modules/admin/components/cells/StatusBadgeCell#StatusBadgeCell',
        },
      },
    },
    {
      name: 'internalReconciliationCode',
      type: 'text',
      label: { ar: 'كود المطابقة البنكية الداخلي', en: 'Internal Reconciliation Code' },
      unique: true,
      index: true,
      admin: {
        description: {
          ar: 'كود المطابقة من كشف الحساب البنكي يُدخله المسؤول المالي عند الاعتماد.',
          en: 'Internal bank statement reconciliation code entered by finance officer upon verification. Each deposit can only be reconciled once.',
        },
      },
    },
    {
      name: 'verifiedBy',
      type: 'relationship',
      relationTo: 'users',
      label: { ar: 'تم الاعتماد بواسطة', en: 'Verified By' },
      admin: {
        readOnly: true,
      },
    },
    {
      name: 'verifiedAt',
      type: 'date',
      label: { ar: 'تاريخ الاعتماد', en: 'Verified At' },
      admin: {
        readOnly: true,
      },
    },
    {
      name: 'rejectionReason',
      type: 'textarea',
      label: { ar: 'سبب الرفض', en: 'Rejection Reason' },
    },
  ],
  hooks: {
    beforeDelete: [
      async ({ req, id }: any) => {
        const transfer = await req.payload.findByID({
          collection: 'bank-transfers',
          id,
          req,
        });

        if (transfer?.status === 'approved') {
          throw new Error(
            'BANK_TRANSFER_DELETION_FORBIDDEN_AFTER_APPROVAL: Approved bank transfer records cannot be deleted. They form an immutable financial audit trail.'
          );
        }
      },
    ],
    beforeChange: [
      async ({ req, operation, data, originalDoc }: any) => {
        if (operation === 'create') {
          // STRICT SECURITY:
          // 1. Force submittedBy to authenticated user (never trust client payload or customer input)
          if (!req.user) {
            throw new Error('UNAUTHORIZED: Authentication is required to submit a bank transfer.');
          }
          data.submittedBy = req.user.id;

          // 2. Force initial status to pending_verification and strip privileged verification fields
          data.status = 'pending_verification';
          delete data.internalReconciliationCode;
          delete data.confirmedAmount;
          delete data.verifiedBy;
          delete data.verifiedAt;

          // 3. Validate linked order exists
          const orderId =
            typeof data.order === 'object' && data.order !== null ? data.order.id : data.order;
          if (!orderId) {
            throw new Error('LINKED_ORDER_REQUIRED: Bank transfer submission must be linked to a valid order.');
          }

          const linkedOrder = await req.payload.findByID({
            collection: 'orders',
            id: orderId,
            req,
          });

          if (!linkedOrder) {
            throw new Error(`ORDER_NOT_FOUND: Linked order #${orderId} does not exist.`);
          }

          // 4. Verify order payment method is strictly 'bank_transfer'
          if (linkedOrder.paymentMethod !== 'bank_transfer') {
            throw new Error(
              `INVALID_ORDER_PAYMENT_METHOD: Cannot submit bank transfer for order #${orderId} with payment method '${linkedOrder.paymentMethod}'. Only 'bank_transfer' orders accept bank receipts.`
            );
          }

          // 5. Verify order is not already paid
          if (linkedOrder.paymentStatus === 'paid') {
            throw new Error(
              `ORDER_ALREADY_PAID: Cannot submit bank transfer for order #${orderId} because it is already paid.`
            );
          }

          // 6. Verify order ownership: customer submitting must own the order (unless super_admin/finance)
          const isPrivileged = hasRole(req.user, ['super_admin', 'finance']);
          const orderCustomerId =
            typeof linkedOrder.customer === 'object' && linkedOrder.customer !== null
              ? linkedOrder.customer.id
              : linkedOrder.customer;

          if (!isPrivileged && String(orderCustomerId) !== String(req.user.id)) {
            throw new Error(
              'ORDER_OWNERSHIP_MISMATCH: Forbidden: You cannot submit a bank transfer for an order that belongs to another customer.'
            );
          }

          // 7. Validate claimedAmount if provided
          if (data.claimedAmount !== undefined) {
            toIntegerPiastres(Number(data.claimedAmount), 'Claimed deposit amount');
          }

          // 8. Strict receipt asset ownership validation
          if (data.receiptFile || data.receiptStorageKey) {
            await validateReceiptOwnership(
              req.payload,
              req.user,
              data.receiptFile,
              data.receiptStorageKey,
              req
            );
          }
        }

        if (operation === 'update') {
          // Once approved, the bank transfer record is permanently immutable
          if (originalDoc?.status === 'approved') {
            throw new Error(
              'BANK_TRANSFER_IMMUTABLE_AFTER_APPROVAL: Approved bank transfer records are immutable and cannot be updated, modified, or re-assigned.'
            );
          }

          // Prevent modifying linked order on an existing transfer
          const origOrderId =
            typeof originalDoc?.order === 'object' && originalDoc?.order !== null
              ? originalDoc.order.id
              : originalDoc?.order;
          const nextOrderId =
            typeof data.order === 'object' && data.order !== null
              ? data.order.id
              : data.order;
          if (nextOrderId && origOrderId && String(nextOrderId) !== String(origOrderId)) {
            throw new Error('BANK_TRANSFER_ORDER_IMMUTABLE: Cannot reassign a bank transfer to a different order.');
          }

          // Validate receipt ownership if receipt is being modified
          if (data.receiptFile || data.receiptStorageKey) {
            await validateReceiptOwnership(
              req.payload,
              req.user,
              data.receiptFile,
              data.receiptStorageKey,
              req
            );
          }

          // Strictly enforce RBAC for finance verification
          const isFinanceUser = hasRole(req.user, ['super_admin', 'finance']);
          if (!isFinanceUser) {
            throw new Error('Forbidden: Only finance officers can update bank transfer verification status.');
          }

          if (data.status === 'approved') {
            const recCode = String(data.internalReconciliationCode || '').trim();
            if (!recCode) {
              throw new Error('Reconciliation code is required to approve a bank transfer.');
            }
            data.internalReconciliationCode = recCode;

            // In-process serialization mutex for same reconciliation code
            const previous = reconciliationCodeMutexes.get(recCode) || Promise.resolve();
            let resolveCurrent: () => void;
            const current = new Promise<void>((r) => { resolveCurrent = r; });
            reconciliationCodeMutexes.set(recCode, previous.then(() => current, () => current));
            await previous;

            try {
              let transferDoc = originalDoc;
              const transferId = originalDoc?.id || (req as any)?.id;
              if ((!transferDoc || transferDoc.claimedAmount === undefined || transferDoc.order === undefined) && transferId) {
                try {
                  transferDoc = await req.payload.findByID({
                    collection: 'bank-transfers',
                    id: transferId,
                    req,
                  });
                } catch (_) {}
              }

              // UNICITY GUARD: Prevent duplicate reconciliation of the same bank deposit code across different transfers
              const currentTransferId = transferDoc?.id || originalDoc?.id;
              const existingWithCode = await req.payload.find({
                collection: 'bank-transfers',
                where: {
                  and: [
                    { internalReconciliationCode: { equals: recCode } },
                    { status: { equals: 'approved' } },
                    ...(currentTransferId ? [{ id: { not_equals: currentTransferId } }] : []),
                  ],
                },
                req,
                limit: 1,
              });

              if (existingWithCode && existingWithCode.docs.length > 0) {
                const duplicateDoc = existingWithCode.docs[0];
                throw new Error(
                  `RECONCILIATION_CODE_ALREADY_USED: Bank statement reconciliation code "${recCode}" has already been used to reconcile bank transfer #${duplicateDoc.id}. Each bank statement deposit row can only be reconciled once.`
                );
              }

              if (data.confirmedAmount === undefined || data.confirmedAmount === null) {
                throw new Error(
                  'CONFIRMED_AMOUNT_REQUIRED: A valid confirmed deposit amount must be explicitly recorded by finance to approve a bank transfer. Relying on customer claimed amount is strictly prohibited.'
                );
              }

              const confirmedDeposit = Number(data.confirmedAmount);

              if (!confirmedDeposit || confirmedDeposit <= 0 || isNaN(confirmedDeposit)) {
                throw new Error(
                  'CONFIRMED_AMOUNT_REQUIRED: A valid confirmed deposit amount must be recorded to approve a bank transfer.'
                );
              }

              const orderId =
                typeof (data.order || transferDoc?.order) === 'object' && (data.order || transferDoc?.order) !== null
                  ? (data.order || transferDoc?.order).id
                  : (data.order || transferDoc?.order);

              if (!orderId) {
                throw new Error('LINKED_ORDER_REQUIRED: Bank transfer is not associated with an order.');
              }

              await lockOrderRow(req.payload, req, Number(orderId));
              const linkedOrder = await req.payload.findByID({
                collection: 'orders',
                id: orderId,
                req,
              });

              if (!linkedOrder) {
                throw new Error(`ORDER_NOT_FOUND: Linked order #${orderId} does not exist.`);
              }

              if (linkedOrder.paymentStatus === 'paid') {
                throw new Error(
                  `ORDER_ALREADY_PAID: Cannot approve bank transfer for order #${orderId} because the order has already been settled and paid.`
                );
              }

              if (linkedOrder.paymentMethod !== 'bank_transfer') {
                throw new Error(
                  `INVALID_ORDER_PAYMENT_METHOD: Cannot approve bank transfer for order #${orderId} with payment method '${linkedOrder.paymentMethod}'.`
                );
              }

              const expectedOrderTotal = Number(
                linkedOrder.total || linkedOrder.amount || linkedOrder.financials?.grandTotal || 0
              );

              const confirmedPiastres = toIntegerPiastres(confirmedDeposit, 'Confirmed bank deposit amount');
              const expectedPiastres = toIntegerPiastres(expectedOrderTotal, 'Order grand total');

              if (confirmedPiastres !== expectedPiastres) {
                throw new Error(
                  `BANK_TRANSFER_AMOUNT_MISMATCH: Confirmed bank deposit amount (${confirmedDeposit} EGP / ${confirmedPiastres} piastres) does not match order grand total (${expectedOrderTotal} EGP / ${expectedPiastres} piastres). Exact piastre equality is required.`
                );
              }

              data.confirmedAmount = confirmedDeposit;
              data.verifiedBy = req.user?.id;
              data.verifiedAt = new Date().toISOString();
            } finally {
              reconciliationCodeMutexes.delete(recCode);
              resolveCurrent!();
            }
          } else if (data.status === 'rejected') {
            data.verifiedBy = req.user?.id;
            data.verifiedAt = new Date().toISOString();
          }
        }
        return data;
      },
    ],
    afterChange: [
      async ({ req, doc, previousDoc }) => {
        if (doc.status === 'approved' && previousDoc?.status !== 'approved') {
          if ((req as any)?.simulateOrderUpdateFailure) {
            throw new Error('SIMULATED_ORDER_UPDATE_FAILURE: Order payment status update failed unexpectedly.');
          }

          const orderId = typeof doc.order === 'object' && doc.order !== null ? doc.order.id : doc.order;
          if (orderId) {
            const existingOrder = await req.payload.findByID({
              collection: 'orders',
              id: orderId,
              req,
            });

            if (existingOrder) {
              if (existingOrder.paymentStatus === 'paid') {
                throw new Error(
                  `ORDER_ALREADY_PAID: Order #${orderId} has already been settled and paid.`
                );
              }
              const previousLogs = Array.isArray(existingOrder.auditLog) ? existingOrder.auditLog : [];
              const newEntry = {
                entry: `Payment confirmed via manual Bank Transfer. Bank Ref: ${doc.bankReferenceCode}, Reconciliation Code: ${doc.internalReconciliationCode}, Verified by user #${req.user?.id} at ${new Date().toISOString()}`,
              };

              if (req) {
                req.context = {
                  ...(req.context || {}),
                  isBankTransferVerification: true,
                  bankTransferId: doc.id,
                };
              }

              await req.payload.update({
                collection: 'orders',
                id: orderId,
                data: {
                  paymentStatus: 'paid',
                  paidAt: existingOrder.paidAt || new Date().toISOString(),
                  reconciliationReference: doc.internalReconciliationCode,
                  auditLog: [...previousLogs, newEntry],
                },
                req,
                context: {
                  isBankTransferVerification: true,
                  bankTransferId: doc.id,
                },
              });
            }
          }
        }

        if (doc.status === 'rejected' && previousDoc?.status !== 'rejected') {
          const orderId = typeof doc.order === 'object' && doc.order !== null ? doc.order.id : doc.order;
          if (orderId) {
            const existingOrder = await req.payload.findByID({
              collection: 'orders',
              id: orderId,
              req,
            });

            if (existingOrder && existingOrder.paymentStatus !== 'paid') {
              const previousLogs = Array.isArray(existingOrder.auditLog) ? existingOrder.auditLog : [];
              const reason = doc.rejectionReason || 'No reason provided';
              const newEntry = {
                entry: `Bank Transfer verification rejected. Reason: ${reason}. Reviewed by user #${req.user?.id} at ${new Date().toISOString()}`,
              };

              await req.payload.update({
                collection: 'orders',
                id: orderId,
                data: {
                  paymentStatus: 'failed',
                  auditLog: [...previousLogs, newEntry],
                },
                req,
              });
            }
          }
        }
      },
    ],
  },
};
