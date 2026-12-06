import { sql, type PostgresAdapter } from '@payloadcms/db-postgres';
import type { Payload } from 'payload';
import { hasRole } from '@/modules/identity/access/roles';
import {
  CAN_READ_CUSTOMERS_ROLES,
  CAN_READ_FINANCE_METRICS_ROLES,
  CAN_READ_INQUIRIES_ROLES,
  CAN_READ_ORDERS_ROLES,
  CAN_READ_POSTS_ROLES,
  CAN_READ_PRODUCTS_ROLES,
} from '../config/navigation';

export interface DailySalesPoint {
  day: string;
  totalEgp: number;
  count: number;
}

export interface ConfirmedOrdersMetrics {
  unavailable: boolean;
  totalValueEgp: number;
  totalCount: number;
  statusBreakdown: Record<string, number>;
  dailySeries30d: DailySalesPoint[];
}

export interface RecordedCollectionsMetrics {
  unavailable: boolean;
  totalEgp: number;
  incompleteBankTransferCount: number;
  channels: {
    bankTransfers: number;
    paymob: number;
    officeCash: number;
    courierRemittances: number;
  };
}

export interface OrderSummaryRow {
  id: number | string;
  orderNumber: string;
  customerName: string;
  paymentMethod: string;
  orderStatus: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  remittanceStatus: string;
  proofStatus: string;
  amount: number;
  createdAt: string;
}

export interface InquirySummaryRow {
  id: number | string;
  label: string;
  createdAt: string;
}

export interface DashboardMetricsResult {
  confirmedOrders?: ConfirmedOrdersMetrics;
  recordedCollections?: RecordedCollectionsMetrics;
  pendingBankTransfersCount?: number | null;
  recentOrders?: { unavailable: boolean; items: OrderSummaryRow[] };
  recentInquiries?: { unavailable: boolean; items: InquirySummaryRow[] };
  productsCount?: number | null;
  postsCount?: number | null;
  customersCount?: number | null;
}

export type SqlExecutor = (query: ReturnType<typeof sql>) => Promise<{ rows: Record<string, unknown>[] }>;

function getDrizzleExecutor(payload: Payload): SqlExecutor {
  const db = payload.db as unknown as PostgresAdapter;
  return (query) => db.drizzle.execute(query) as Promise<{ rows: Record<string, unknown>[] }>;
}

function build30DayWindow(now: Date): { sinceIso: string; untilIso: string; dayKeys: string[] } {
  const untilIso = now.toISOString();
  const since = new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000);
  since.setUTCHours(0, 0, 0, 0);
  const sinceIso = since.toISOString();

  const dayKeys: string[] = [];
  for (let i = 0; i < 30; i += 1) {
    const d = new Date(since.getTime() + i * 24 * 60 * 60 * 1000);
    dayKeys.push(d.toISOString().slice(0, 10));
  }

  return { sinceIso, untilIso, dayKeys };
}

async function safeCount(fn: () => Promise<{ totalDocs: number }>): Promise<number | null> {
  try {
    const res = await fn();
    return res.totalDocs;
  } catch {
    return null;
  }
}

async function loadConfirmedOrdersMetrics(
  executeSql: SqlExecutor,
  sinceIso: string,
  untilIso: string,
  dayKeys: string[]
): Promise<ConfirmedOrdersMetrics> {
  try {
    const [dailyRes, statusRes] = await Promise.all([
      executeSql(sql`
        SELECT
          to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day,
          COALESCE(SUM(amount), 0) AS total_amount,
          COUNT(*)::int AS order_count
        FROM orders
        WHERE created_at >= ${sinceIso}::timestamptz
          AND created_at <= ${untilIso}::timestamptz
          AND order_status IN ('confirmed', 'processing', 'completed')
          AND fulfillment_status NOT IN ('returned_to_origin', 'cancelled')
          AND payment_status != 'refunded'
        GROUP BY 1
        ORDER BY 1 ASC
      `),
      executeSql(sql`
        SELECT
          order_status::text AS order_status,
          COUNT(*)::int AS status_count
        FROM orders
        WHERE created_at >= ${sinceIso}::timestamptz
          AND created_at <= ${untilIso}::timestamptz
        GROUP BY 1
      `),
    ]);

    const dayMap = new Map<string, { totalEgp: number; count: number }>();
    let totalValueEgp = 0;
    let totalCount = 0;

    for (const row of dailyRes.rows) {
      const day = String(row.day ?? '');
      const amount = Number(row.total_amount ?? 0);
      const count = Number(row.order_count ?? 0);
      totalValueEgp += amount;
      totalCount += count;
      dayMap.set(day, { totalEgp: amount, count });
    }

    const dailySeries30d: DailySalesPoint[] = dayKeys.map((day) => {
      const hit = dayMap.get(day);
      return {
        day,
        totalEgp: hit?.totalEgp ?? 0,
        count: hit?.count ?? 0,
      };
    });

    const statusBreakdown: Record<string, number> = {};
    for (const row of statusRes.rows) {
      const key = String(row.order_status ?? '');
      if (key) statusBreakdown[key] = Number(row.status_count ?? 0);
    }

    return {
      unavailable: false,
      totalValueEgp,
      totalCount,
      statusBreakdown,
      dailySeries30d,
    };
  } catch {
    return {
      unavailable: true,
      totalValueEgp: 0,
      totalCount: 0,
      statusBreakdown: {},
      dailySeries30d: [],
    };
  }
}

async function loadRecordedCollectionsMetrics(
  executeSql: SqlExecutor,
  sinceIso: string,
  untilIso: string
): Promise<RecordedCollectionsMetrics> {
  try {
    const [bankRes, paymobRes, officeRes, courierRes] = await Promise.all([
      executeSql(sql`
        SELECT
          COALESCE(SUM(
            CASE
              WHEN confirmed_amount IS NOT NULL
                AND verified_at IS NOT NULL
                AND verified_at >= ${sinceIso}::timestamptz
                AND verified_at <= ${untilIso}::timestamptz
              THEN confirmed_amount
              ELSE 0
            END
          ), 0) AS total_amount,
          COUNT(
            CASE
              WHEN confirmed_amount IS NULL
                AND COALESCE(verified_at, created_at) >= ${sinceIso}::timestamptz
                AND COALESCE(verified_at, created_at) <= ${untilIso}::timestamptz
              THEN 1
            END
          )::int AS incomplete_count
        FROM bank_transfers
        WHERE status = 'approved'
      `),
      executeSql(sql`
        SELECT COALESCE(SUM(amount), 0) AS total_amount
        FROM orders
        WHERE payment_method = 'paymob'
          AND payment_status IN ('paid', 'refunded')
          AND paid_at IS NOT NULL
          AND paid_at >= ${sinceIso}::timestamptz
          AND paid_at <= ${untilIso}::timestamptz
      `),
      executeSql(sql`
        SELECT COALESCE(SUM(amount), 0) AS total_amount
        FROM payment_collections
        WHERE collector_type != 'courier'
          AND remittance_status = 'remitted_to_company'
          AND collected_at >= ${sinceIso}::timestamptz
          AND collected_at <= ${untilIso}::timestamptz
      `),
      executeSql(sql`
        SELECT COALESCE(SUM(net_deposit_amount), 0) AS total_amount
        FROM courier_remittances
        WHERE (status = 'reconciled' OR (status = 'discrepancy' AND variance_approved = true))
          AND deposit_date >= ${sinceIso}::timestamptz
          AND deposit_date <= ${untilIso}::timestamptz
      `),
    ]);

    const bankTransfers = Number(bankRes.rows[0]?.total_amount ?? 0);
    const incompleteBankTransferCount = Number(bankRes.rows[0]?.incomplete_count ?? 0);
    const paymob = Number(paymobRes.rows[0]?.total_amount ?? 0);
    const officeCash = Number(officeRes.rows[0]?.total_amount ?? 0);
    const courierRemittances = Number(courierRes.rows[0]?.total_amount ?? 0);

    return {
      unavailable: false,
      totalEgp: bankTransfers + paymob + officeCash + courierRemittances,
      incompleteBankTransferCount,
      channels: {
        bankTransfers,
        paymob,
        officeCash,
        courierRemittances,
      },
    };
  } catch {
    return {
      unavailable: true,
      totalEgp: 0,
      incompleteBankTransferCount: 0,
      channels: {
        bankTransfers: 0,
        paymob: 0,
        officeCash: 0,
        courierRemittances: 0,
      },
    };
  }
}

/**
 * Fetches role-gated dashboard metrics using PostgreSQL SQL aggregates and
 * Payload Local API with `overrideAccess: false`.
 */
export async function getDashboardMetrics({
  payload,
  user,
  now = new Date(),
  executeSql,
}: {
  payload: Payload;
  user: any;
  now?: Date;
  executeSql?: SqlExecutor;
}): Promise<DashboardMetricsResult> {
  const executor = executeSql ?? getDrizzleExecutor(payload);
  const { sinceIso, untilIso, dayKeys } = build30DayWindow(now);
  const accessOpts = { overrideAccess: false, user } as const;

  const canReadOrders = hasRole(user, CAN_READ_ORDERS_ROLES);
  const canReadFinance = hasRole(user, CAN_READ_FINANCE_METRICS_ROLES);
  const canReadInquiries = hasRole(user, CAN_READ_INQUIRIES_ROLES);
  const canReadProducts = hasRole(user, CAN_READ_PRODUCTS_ROLES);
  const canReadPosts = hasRole(user, CAN_READ_POSTS_ROLES);
  const canReadCustomers = hasRole(user, CAN_READ_CUSTOMERS_ROLES);

  const [
    confirmedOrders,
    recordedCollections,
    pendingBankTransfersCount,
    recentOrders,
    recentInquiries,
    productsCount,
    postsCount,
    customersCount,
  ] = await Promise.all([
    canReadOrders ? loadConfirmedOrdersMetrics(executor, sinceIso, untilIso, dayKeys) : Promise.resolve(undefined),
    canReadFinance ? loadRecordedCollectionsMetrics(executor, sinceIso, untilIso) : Promise.resolve(undefined),
    canReadFinance
      ? safeCount(() =>
          payload.count({
            collection: 'bank-transfers',
            where: { status: { equals: 'pending_verification' } },
            ...accessOpts,
          })
        )
      : Promise.resolve(undefined),
    canReadOrders
      ? (async (): Promise<{ unavailable: boolean; items: OrderSummaryRow[] }> => {
          try {
            const res = await payload.find({
              collection: 'orders',
              limit: 6,
              sort: '-createdAt',
              depth: 1,
              ...accessOpts,
            });
            return {
              unavailable: false,
              items: res.docs.map((doc: any) => {
                const customerObj = typeof doc.customer === 'object' && doc.customer ? doc.customer : null;
                return {
                  id: doc.id,
                  orderNumber: doc.orderNumber || `#${doc.id}`,
                  customerName: customerObj?.name || customerObj?.email || doc.customerEmail || 'عميل زائر',
                  paymentMethod: doc.paymentMethod || '',
                  orderStatus: doc.orderStatus || '',
                  paymentStatus: doc.paymentStatus || '',
                  fulfillmentStatus: doc.fulfillmentStatus || '',
                  remittanceStatus: doc.remittanceStatus || '',
                  proofStatus: doc.proofStatus || '',
                  amount: typeof doc.amount === 'number' ? doc.amount : 0,
                  createdAt: doc.createdAt,
                };
              }),
            };
          } catch {
            return { unavailable: true, items: [] };
          }
        })()
      : Promise.resolve(undefined),
    canReadInquiries
      ? (async (): Promise<{ unavailable: boolean; items: InquirySummaryRow[] }> => {
          try {
            const res = await payload.find({
              collection: 'inquiries',
              limit: 4,
              sort: '-createdAt',
              ...accessOpts,
            });
            return {
              unavailable: false,
              items: res.docs.map((inq: any) => ({
                id: inq.id,
                label: inq.name || inq.company || inq.email || `استفسار #${inq.id}`,
                createdAt: inq.createdAt,
              })),
            };
          } catch {
            return { unavailable: true, items: [] };
          }
        })()
      : Promise.resolve(undefined),
    canReadProducts ? safeCount(() => payload.count({ collection: 'products', ...accessOpts })) : Promise.resolve(undefined),
    canReadPosts ? safeCount(() => payload.count({ collection: 'blog-posts', ...accessOpts })) : Promise.resolve(undefined),
    canReadCustomers
      ? safeCount(() =>
          payload.count({
            collection: 'users',
            where: { roles: { equals: 'customer' } },
            ...accessOpts,
          })
        )
      : Promise.resolve(undefined),
  ]);

  return {
    confirmedOrders,
    recordedCollections,
    pendingBankTransfersCount,
    recentOrders,
    recentInquiries,
    productsCount,
    postsCount,
    customersCount,
  };
}
