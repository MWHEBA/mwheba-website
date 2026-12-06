import type { Payload, Where } from 'payload';
import { hasRole } from '@/modules/identity/access/roles';
import type { BankTransferItem } from '@/modules/payments/ui/FinanceVerificationPanel';
import { CAN_READ_FINANCE_METRICS_ROLES } from '../config/navigation';

export type FinanceTransfersTab = 'pending' | 'history';

export interface FinanceTransfersPageResult {
  forbidden: boolean;
  unavailable?: boolean;
  tab: FinanceTransfersTab;
  docs: BankTransferItem[];
  page: number;
  totalPages: number;
  totalDocs: number;
}

function readParam(
  params: Record<string, string | string[] | undefined> | undefined,
  key: string
): string {
  const val = params?.[key];
  if (Array.isArray(val)) return (val[0] ?? '').trim();
  return typeof val === 'string' ? val.trim() : '';
}

function parsePositiveInt(raw: string, fallback: number, max: number): number {
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.min(n, max);
}

/**
 * Queries paginated bank transfers with status filtering applied BEFORE pagination
 * so pending transfers older than the latest 100 records are never hidden.
 */
export async function queryFinanceTransfersPage({
  payload,
  user,
  searchParams,
}: {
  payload: Payload;
  user: any;
  searchParams?: Record<string, string | string[] | undefined>;
}): Promise<FinanceTransfersPageResult> {
  const rawTab = readParam(searchParams, 'tab');
  const tab: FinanceTransfersTab = rawTab === 'history' ? 'history' : 'pending';

  if (!user || !hasRole(user, CAN_READ_FINANCE_METRICS_ROLES)) {
    return {
      forbidden: true,
      tab,
      docs: [],
      page: 1,
      totalPages: 1,
      totalDocs: 0,
    };
  }

  const page = parsePositiveInt(readParam(searchParams, 'page'), 1, 10000);
  const limit = parsePositiveInt(readParam(searchParams, 'limit'), 15, 50);

  const where: Where =
    tab === 'pending'
      ? { status: { equals: 'pending_verification' } }
      : { status: { in: ['approved', 'rejected'] } };

  try {
    const result = await payload.find({
      collection: 'bank-transfers',
      where,
      page,
      limit,
      sort: '-createdAt',
      depth: 1,
      overrideAccess: false,
      user,
    });

    const docs: BankTransferItem[] = (result.docs as any[]).map((doc) => {
      const linkedOrder = typeof doc.order === 'object' && doc.order !== null ? doc.order : null;
      const orderId = linkedOrder?.id ?? doc.order;
      const orderTotal = Number(linkedOrder?.total || linkedOrder?.amount || doc.claimedAmount || 0);
      const submitter =
        typeof doc.submittedBy === 'object' && doc.submittedBy !== null ? doc.submittedBy : null;

      return {
        id: doc.id,
        orderId,
        orderNumber: linkedOrder?.orderNumber || `#${orderId}`,
        orderTotal,
        claimedAmount: Number(doc.claimedAmount || 0),
        confirmedAmount: doc.confirmedAmount != null ? Number(doc.confirmedAmount) : undefined,
        bankReferenceCode: doc.bankReferenceCode,
        internalReconciliationCode: doc.internalReconciliationCode,
        receiptStorageKey: doc.receiptStorageKey,
        receiptFileId:
          typeof doc.receiptFile === 'object' && doc.receiptFile !== null
            ? doc.receiptFile.id
            : doc.receiptFile,
        status: doc.status,
        rejectionReason: doc.rejectionReason,
        submittedAt: doc.createdAt,
        customerName: submitter?.name || linkedOrder?.contactPerson || 'عميل',
        customerEmail: submitter?.email || linkedOrder?.customerEmail || undefined,
      };
    });

    return {
      forbidden: false,
      tab,
      docs,
      page: result.page ?? page,
      totalPages: Math.max(1, result.totalPages ?? 1),
      totalDocs: result.totalDocs ?? docs.length,
    };
  } catch {
    return {
      forbidden: false,
      unavailable: true,
      tab,
      docs: [],
      page: 1,
      totalPages: 1,
      totalDocs: 0,
    };
  }
}
