import type { Payload, Where } from 'payload';
import { allowedNext, type ServiceStatus } from '@/modules/fulfillment/logic/stateMachine';
import { hasRole } from '@/modules/identity/access/roles';
import { CAN_READ_ORDERS_ROLES } from '../config/navigation';

export interface PhysicalJobSummary {
  id: number | string;
  productTitle: string;
  status: string;
  customized: boolean;
  artworkAssetId: string | null;
}

export interface OrdersOpsRow {
  id: number | string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  companyName: string;
  paymentMethod: string;
  orderStatus: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  remittanceStatus: string;
  proofStatus: string;
  amount: number;
  createdAt: string;
  physicalJobs: PhysicalJobSummary[];
}

export interface OrdersOpsPageResult {
  forbidden: boolean;
  unavailable?: boolean;
  docs: OrdersOpsRow[];
  page: number;
  totalPages: number;
  totalDocs: number;
  filters: {
    search: string;
    orderStatus: string;
    paymentStatus: string;
    paymentMethod: string;
  };
}

export interface ServiceBriefSummary {
  id: number | string;
  answers: Record<string, unknown>;
  attachmentAssetIds: Array<string | number>;
  submittedAt: string;
}

export interface ServiceJobOpsRow {
  id: number | string;
  productTitle: string;
  status: string;
  quantity: number;
  nextStatuses: string[];
  brief: ServiceBriefSummary | null;
}

export interface ServiceJobsOpsPageResult {
  forbidden: boolean;
  unavailable?: boolean;
  docs: ServiceJobOpsRow[];
  page: number;
  totalPages: number;
  totalDocs: number;
  filters: {
    status: string;
    search: string;
  };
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
 * Queries paginated orders with ALL active filters applied server-side BEFORE pagination.
 */
export async function queryOrdersOpsPage({
  payload,
  user,
  searchParams,
}: {
  payload: Payload;
  user: any;
  searchParams?: Record<string, string | string[] | undefined>;
}): Promise<OrdersOpsPageResult> {
  const filters = {
    search: readParam(searchParams, 'search'),
    orderStatus: readParam(searchParams, 'orderStatus'),
    paymentStatus: readParam(searchParams, 'paymentStatus'),
    paymentMethod: readParam(searchParams, 'paymentMethod'),
  };

  if (!user || !hasRole(user, CAN_READ_ORDERS_ROLES)) {
    return {
      forbidden: true,
      docs: [],
      page: 1,
      totalPages: 1,
      totalDocs: 0,
      filters,
    };
  }

  const page = parsePositiveInt(readParam(searchParams, 'page'), 1, 10000);
  const limit = parsePositiveInt(readParam(searchParams, 'limit'), 15, 50);

  const clauses: Where[] = [];
  if (filters.orderStatus) {
    clauses.push({ orderStatus: { equals: filters.orderStatus } });
  }
  if (filters.paymentStatus) {
    clauses.push({ paymentStatus: { equals: filters.paymentStatus } });
  }
  if (filters.paymentMethod) {
    clauses.push({ paymentMethod: { equals: filters.paymentMethod } });
  }
  if (filters.search) {
    clauses.push({
      or: [
        { orderNumber: { contains: filters.search } },
        { customerEmail: { contains: filters.search } },
        { companyName: { contains: filters.search } },
      ],
    });
  }

  const where: Where | undefined = clauses.length > 0 ? { and: clauses } : undefined;
  const accessOpts = { overrideAccess: false, user } as const;

  try {
    const result = await payload.find({
      collection: 'orders',
      where,
      page,
      limit,
      sort: '-createdAt',
      depth: 1,
      ...accessOpts,
    });

    const canReadPhysicalJobs = hasRole(user, ['super_admin', 'operations']);
    const orderIds = result.docs.map((doc: any) => doc.id);
    const jobsByOrderId = new Map<string, PhysicalJobSummary[]>();

    if (canReadPhysicalJobs && orderIds.length > 0) {
      const jobsRes = await payload.find({
        collection: 'fulfillment-jobs',
        where: {
          and: [
            { track: { equals: 'physical' } },
            { order: { in: orderIds } },
          ],
        },
        limit: Math.max(orderIds.length * 10, 50),
        depth: 0,
        ...accessOpts,
      });

      for (const job of jobsRes.docs as any[]) {
        const orderKey = String(typeof job.order === 'object' && job.order ? job.order.id : job.order);
        const list = jobsByOrderId.get(orderKey) ?? [];
        list.push({
          id: job.id,
          productTitle: job.productTitle || `مهمة #${job.id}`,
          status: job.status || '',
          customized: Boolean(job.customized),
          artworkAssetId: job.artworkAssetId || null,
        });
        jobsByOrderId.set(orderKey, list);
      }
    }

    const docs: OrdersOpsRow[] = (result.docs as any[]).map((doc) => {
      const customerObj = typeof doc.customer === 'object' && doc.customer ? doc.customer : null;
      return {
        id: doc.id,
        orderNumber: doc.orderNumber || `#${doc.id}`,
        customerName: customerObj?.name || customerObj?.email || doc.customerEmail || 'عميل زائر',
        customerEmail: doc.customerEmail || customerObj?.email || '—',
        companyName: doc.companyName || '—',
        paymentMethod: doc.paymentMethod || '',
        orderStatus: doc.orderStatus || '',
        paymentStatus: doc.paymentStatus || '',
        fulfillmentStatus: doc.fulfillmentStatus || '',
        remittanceStatus: doc.remittanceStatus || '',
        proofStatus: doc.proofStatus || '',
        amount: typeof doc.amount === 'number' ? doc.amount : 0,
        createdAt: doc.createdAt,
        physicalJobs: jobsByOrderId.get(String(doc.id)) ?? [],
      };
    });

    return {
      forbidden: false,
      docs,
      page: result.page ?? page,
      totalPages: Math.max(1, result.totalPages ?? 1),
      totalDocs: result.totalDocs ?? docs.length,
      filters,
    };
  } catch {
    return {
      forbidden: false,
      unavailable: true,
      docs: [],
      page: 1,
      totalPages: 1,
      totalDocs: 0,
      filters,
    };
  }
}

/**
 * Queries service-track fulfillment jobs and briefs directly for creative_director & super_admin
 * without requiring read access to the orders collection.
 */
export async function queryServiceJobsOpsPage({
  payload,
  user,
  searchParams,
}: {
  payload: Payload;
  user: any;
  searchParams?: Record<string, string | string[] | undefined>;
}): Promise<ServiceJobsOpsPageResult> {
  const filters = {
    status: readParam(searchParams, 'status'),
    search: readParam(searchParams, 'search'),
  };

  if (!user || !hasRole(user, ['super_admin', 'creative_director'])) {
    return {
      forbidden: true,
      docs: [],
      page: 1,
      totalPages: 1,
      totalDocs: 0,
      filters,
    };
  }

  const page = parsePositiveInt(readParam(searchParams, 'page'), 1, 10000);
  const limit = parsePositiveInt(readParam(searchParams, 'limit'), 15, 50);

  const clauses: Where[] = [{ track: { equals: 'service' } }];
  if (filters.status) {
    clauses.push({ status: { equals: filters.status } });
  }
  if (filters.search) {
    clauses.push({ productTitle: { contains: filters.search } });
  }

  const accessOpts = { overrideAccess: false, user } as const;

  try {
    const result = await payload.find({
      collection: 'fulfillment-jobs',
      where: { and: clauses },
      page,
      limit,
      sort: '-createdAt',
      depth: 0,
      ...accessOpts,
    });

    const jobIds = result.docs.map((doc: any) => doc.id);
    const briefByJobId = new Map<string, ServiceBriefSummary>();

    if (jobIds.length > 0) {
      const briefsRes = await payload.find({
        collection: 'service-briefs',
        where: { job: { in: jobIds } },
        limit: Math.max(jobIds.length, 20),
        depth: 0,
        ...accessOpts,
      });

      for (const brief of briefsRes.docs as any[]) {
        const jobKey = String(typeof brief.job === 'object' && brief.job ? brief.job.id : brief.job);
        briefByJobId.set(jobKey, {
          id: brief.id,
          answers: typeof brief.answers === 'object' && brief.answers ? brief.answers : {},
          attachmentAssetIds: Array.isArray(brief.attachmentAssetIds) ? brief.attachmentAssetIds : [],
          submittedAt: brief.submittedAt,
        });
      }
    }

    const docs: ServiceJobOpsRow[] = (result.docs as any[]).map((job) => {
      const status = String(job.status || '');
      // Customer submits brief (pending_brief -> brief_submitted); staff start from brief_submitted onward.
      const nextStatuses =
        status === 'pending_brief'
          ? []
          : allowedNext({
              track: 'service',
              from: status as ServiceStatus,
              deliveryMethod: 'shipping',
            });

      return {
        id: job.id,
        productTitle: job.productTitle || `خدمة #${job.id}`,
        status,
        quantity: typeof job.quantity === 'number' ? job.quantity : 1,
        nextStatuses,
        brief: briefByJobId.get(String(job.id)) ?? null,
      };
    });

    return {
      forbidden: false,
      docs,
      page: result.page ?? page,
      totalPages: Math.max(1, result.totalPages ?? 1),
      totalDocs: result.totalDocs ?? docs.length,
      filters,
    };
  } catch {
    return {
      forbidden: false,
      unavailable: true,
      docs: [],
      page: 1,
      totalPages: 1,
      totalDocs: 0,
      filters,
    };
  }
}
