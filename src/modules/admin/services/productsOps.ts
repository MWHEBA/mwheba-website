import { sql, type PostgresAdapter } from '@payloadcms/db-postgres';
import type { Payload, Where } from 'payload';
import { hasRole } from '@/modules/identity/access/roles';
import type { BadgeTone } from '../components/ui/StatusBadge';
import { CAN_READ_PRODUCTS_ROLES } from '../config/navigation';

export interface ProductVariantOpsRow {
  id: number | string;
  title: string;
  sku: string;
  priceEgp: number;
  stockTrackable: boolean;
  available: number | null;
}

export interface ProductOpsRow {
  id: number | string;
  title: string;
  storefrontTitle: string;
  slug: string;
  sku: string;
  productType: 'physical' | 'fixed_service';
  hasVariants: boolean;
  priceEgp: number;
  customizationFee: number;
  minOrderQuantity: number;
  status: string;
  stockTrackable: boolean;
  available: number | null;
  variants: ProductVariantOpsRow[];
}

export interface ProductsOpsPageResult {
  forbidden: boolean;
  unavailable?: boolean;
  docs: ProductOpsRow[];
  page: number;
  totalPages: number;
  totalDocs: number;
  filters: {
    search: string;
    productType: string;
    status: string;
  };
}

export function formatStockStateAr(
  available: number | null,
  trackable: boolean
): { label: string; tone: BadgeTone } {
  if (!trackable) return { label: 'لا يُدار بالمخزون', tone: 'neutral' };
  if (available === null) return { label: 'غير مهيأ (غير متاح للبيع)', tone: 'warning' };
  if (available === 0) return { label: 'نفد المخزون (0)', tone: 'error' };
  return { label: `متاح (${available})`, tone: 'success' };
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
 * Queries paginated products, sellable variants, and live D-018 inventory balances
 * with server-side filtering applied before pagination.
 */
export async function queryProductsOpsPage({
  payload,
  user,
  searchParams,
}: {
  payload: Payload;
  user: any;
  searchParams?: Record<string, string | string[] | undefined>;
}): Promise<ProductsOpsPageResult> {
  const filters = {
    search: readParam(searchParams, 'search'),
    productType: readParam(searchParams, 'productType'),
    status: readParam(searchParams, 'status'),
  };

  if (!user || !hasRole(user, CAN_READ_PRODUCTS_ROLES)) {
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
  if (filters.productType === 'physical' || filters.productType === 'fixed_service') {
    clauses.push({ productType: { equals: filters.productType } });
  }
  if (filters.status === 'published' || filters.status === 'draft') {
    clauses.push({ _status: { equals: filters.status } });
  }
  if (filters.search) {
    clauses.push({
      or: [
        { title: { contains: filters.search } },
        { sku: { contains: filters.search } },
        { slug: { contains: filters.search } },
      ],
    });
  }

  const where: Where | undefined = clauses.length > 0 ? { and: clauses } : undefined;
  const accessOpts = { overrideAccess: false, user } as const;

  try {
    const result = await payload.find({
      collection: 'products',
      where,
      page,
      limit,
      sort: '-updatedAt',
      depth: 0,
      ...accessOpts,
    });

    const rawProducts = result.docs as any[];
    const variantParentIds = rawProducts
      .filter((doc) => Boolean(doc.enableVariants))
      .map((doc) => doc.id);

    const variantsByParent = new Map<string, any[]>();
    const variantIds: number[] = [];

    if (variantParentIds.length > 0) {
      const variantsRes = await payload.find({
        collection: 'variants',
        where: { product: { in: variantParentIds } },
        limit: Math.max(variantParentIds.length * 20, 50),
        depth: 0,
        ...accessOpts,
      });

      for (const variant of variantsRes.docs as any[]) {
        const parentKey = String(
          typeof variant.product === 'object' && variant.product ? variant.product.id : variant.product
        );
        const list = variantsByParent.get(parentKey) ?? [];
        list.push(variant);
        variantsByParent.set(parentKey, list);
        if (typeof variant.id === 'number') {
          variantIds.push(variant.id);
        }
      }
    }

    const simpleProductIds = rawProducts
      .filter((doc) => {
        const isSvc = doc.productType === 'fixed_service' || doc.itemType === 'service';
        return !isSvc && !doc.enableVariants && typeof doc.id === 'number';
      })
      .map((doc) => doc.id as number);

    const balanceMap = new Map<string, number>();
    if (simpleProductIds.length > 0 || variantIds.length > 0) {
      const db = payload.db as unknown as PostgresAdapter;
      const conds: ReturnType<typeof sql>[] = [];
      if (simpleProductIds.length > 0) {
        const pIds = sql.join(simpleProductIds.map((id) => sql`${id}`), sql`, `);
        conds.push(sql`(target_type = 'product' AND target_id IN (${pIds}))`);
      }
      if (variantIds.length > 0) {
        const vIds = sql.join(variantIds.map((id) => sql`${id}`), sql`, `);
        conds.push(sql`(target_type = 'variant' AND target_id IN (${vIds}))`);
      }
      const { rows } = await db.drizzle.execute(sql`
        SELECT target_type, target_id, available
        FROM inventory_balances
        WHERE ${sql.join(conds, sql` OR `)}
      `);
      for (const row of rows as Array<{ target_type: string; target_id: number; available: number }>) {
        balanceMap.set(`${row.target_type}:${row.target_id}`, Number(row.available));
      }
    }

    const docs: ProductOpsRow[] = rawProducts.map((doc) => {
      const isService = doc.productType === 'fixed_service' || doc.itemType === 'service';
      const hasVariants = Boolean(doc.enableVariants);
      const sku = typeof doc.sku === 'string' ? doc.sku : '';
      const stockTrackable = !isService && !hasVariants && Boolean(sku);
      const available = stockTrackable ? (balanceMap.get(`product:${doc.id}`) ?? null) : null;

      const rawVariants = variantsByParent.get(String(doc.id)) ?? [];
      const variants: ProductVariantOpsRow[] = rawVariants.map((v) => {
        const vSku = typeof v.sku === 'string' ? v.sku : '';
        const vTrackable = !isService && Boolean(vSku);
        const vAvailable = vTrackable ? (balanceMap.get(`variant:${v.id}`) ?? null) : null;
        return {
          id: v.id,
          title: v.title || vSku || `متغير #${v.id}`,
          sku: vSku,
          priceEgp: typeof v.priceInEGP === 'number' ? v.priceInEGP : 0,
          stockTrackable: vTrackable,
          available: vAvailable,
        };
      });

      return {
        id: doc.id,
        title: doc.title || `منتج #${doc.id}`,
        storefrontTitle: typeof doc.storefrontTitle === 'string' ? doc.storefrontTitle : '',
        slug: typeof doc.slug === 'string' ? doc.slug : '',
        sku,
        productType: isService ? 'fixed_service' : 'physical',
        hasVariants,
        priceEgp:
          typeof doc.priceInEGP === 'number' && doc.priceInEGP > 0
            ? doc.priceInEGP
            : typeof doc.basePrice === 'number'
              ? doc.basePrice
              : 0,
        customizationFee: typeof doc.customizationFee === 'number' ? doc.customizationFee : 0,
        minOrderQuantity: typeof doc.minOrderQuantity === 'number' ? doc.minOrderQuantity : isService ? 1 : 10,
        status: doc._status || 'draft',
        stockTrackable,
        available,
        variants,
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
