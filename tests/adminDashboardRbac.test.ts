import fs from 'node:fs';
import path from 'node:path';
import { sql, type PostgresAdapter } from '@payloadcms/db-postgres';
import { getPayload, type Payload } from 'payload';
import { beforeAll, describe, expect, it } from 'vitest';
import configPromise from '@/payload.config';
import { filterNavGroupsForUser } from '@/modules/admin/config/navigation';
import {
  formatAdminCellStatus,
  formatEgpCurrency,
  formatFulfillmentStatusAr,
  formatOrderStatusAr,
  formatPaymentMethodAr,
  formatPaymentStatusAr,
  formatProofStatusAr,
  formatRemittanceStatusAr,
} from '@/modules/admin/lib/formatters';
import { getDashboardMetrics } from '@/modules/admin/services/dashboardMetrics';
import { queryFinanceTransfersPage } from '@/modules/admin/services/financeOps';
import {
  queryOrdersOpsPage,
  queryPhysicalJobsOpsPage,
  queryServiceJobsOpsPage,
} from '@/modules/admin/services/ordersOps';
import { formatStockStateAr, queryProductsOpsPage } from '@/modules/admin/services/productsOps';
import { getAdminNavBadges } from '@/modules/admin/endpoints/navBadges';
import {
  BankTransfersCollectionRedirect,
  CourierRemittancesCollectionRedirect,
} from '@/modules/admin/views/FinanceCollectionsRedirect';
import {
  FulfillmentJobsCollectionEditRedirect,
  FulfillmentJobsCollectionListRedirect,
} from '@/modules/admin/views/FulfillmentJobsCollectionRedirect';
import {
  OrdersCollectionEditRedirect,
  OrdersCollectionListRedirect,
} from '@/modules/admin/views/OrdersCollectionRedirect';
import { ProductsCollectionListRedirect } from '@/modules/admin/views/ProductsCollectionRedirect';
import { ServiceBriefsCollectionRedirect } from '@/modules/admin/views/ServiceBriefsCollectionRedirect';
import { transitionJob } from '@/modules/fulfillment/services/fulfillmentService';
import { adjustInventoryStock } from '@/modules/inventory/services/inventoryService';

function walkTsxFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkTsxFiles(full));
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

describe('Phase 2.5: Admin Dashboard RBAC, Arabic Formatters, CSS Tokens & SQL Metrics', () => {
  let payload: Payload;

  beforeAll(async () => {
    payload = await getPayload({ config: configPromise });
  });

  it('enforces role-scoped sidebar visibility in navigation.ts', () => {
    const superAdminIds = filterNavGroupsForUser({ roles: ['super_admin'] }).flatMap((g) =>
      g.items.map((i) => i.id)
    );
    expect(superAdminIds).toContain('orders');
    expect(superAdminIds).toContain('inquiries');
    expect(superAdminIds).toContain('bank-transfers');
    expect(superAdminIds).toContain('courier-remittances');

    const operationsIds = filterNavGroupsForUser({ roles: ['operations'] }).flatMap((g) =>
      g.items.map((i) => i.id)
    );
    expect(operationsIds).toContain('orders');
    expect(operationsIds).toContain('products');
    expect(operationsIds).not.toContain('inquiries');
    expect(operationsIds).not.toContain('bank-transfers');
    expect(operationsIds).not.toContain('courier-remittances');

    const creativeIds = filterNavGroupsForUser({ roles: ['creative_director'] }).flatMap((g) =>
      g.items.map((i) => i.id)
    );
    expect(creativeIds).not.toContain('orders');
    expect(creativeIds).not.toContain('fulfillment');
    expect(creativeIds).toContain('service-jobs');
    expect(creativeIds).toContain('portfolio');

    const customerGroups = filterNavGroupsForUser({ roles: ['customer'] });
    expect(customerGroups).toHaveLength(0);
  });

  it('configures Payload admin i18n to Arabic while preserving bilingual ar/en content localization', async () => {
    const resolvedConfig = await configPromise;
    expect(resolvedConfig.i18n.fallbackLanguage).toBe('ar');
    expect(resolvedConfig.i18n.supportedLanguages).toHaveProperty('ar');

    const localeCodes = resolvedConfig.localization
      ? resolvedConfig.localization.locales.map((l) => (typeof l === 'string' ? l : l.code))
      : [];
    expect(localeCodes).toEqual(expect.arrayContaining(['ar', 'en']));
  });

  it('formats all 5 decoupled order statuses and payment methods in Arabic with safe fallback', () => {
    expect(formatOrderStatusAr('confirmed').label).toBe('مؤكد');
    expect(formatOrderStatusAr('pending').label).toBe('معلّق');
    expect(formatPaymentStatusAr('pending_verification').label).toBe('بانتظار المراجعة المالية');
    expect(formatFulfillmentStatusAr('returned_to_origin').label).toBe('مرتجع للمصدر');
    expect(formatRemittanceStatusAr('collected_by_courier').label).toBe('محصّل لدى المندوب');
    expect(formatRemittanceStatusAr('remitted_to_company').label).toBe('مورّد للشركة');
    expect(formatProofStatusAr('proof_pending').label).toBe('بانتظار اعتماد التصميم');
    expect(formatProofStatusAr('proof_approved').label).toBe('تم اعتماد التصميم');
    expect(formatPaymentMethodAr('cod')).toContain('COD');

    for (const formatter of [
      formatOrderStatusAr,
      formatPaymentStatusAr,
      formatFulfillmentStatusAr,
      formatRemittanceStatusAr,
      formatProofStatusAr,
    ]) {
      expect(formatter(null).label).toBe('غير معروف');
      expect(formatter(undefined).label).toBe('غير معروف');
      expect(formatter('').label).toBe('غير معروف');
      expect(formatter('legacy_unknown_status').label).toBe('غير معروف');
    }

    expect(formatPaymentMethodAr(null)).toBe('غير معروف');
    expect(formatPaymentMethodAr('legacy_method')).toBe('غير معروف');
    expect(formatEgpCurrency(1500)).toContain('ج.م');
  });

  it('contains zero hardcoded hex or rgb/rgba color literals in admin TSX/TS components, views, and external controls', () => {
    const componentsDir = path.join(process.cwd(), 'src', 'modules', 'admin', 'components');
    const viewsDir = path.join(process.cwd(), 'src', 'modules', 'admin', 'views');
    const ordersAdminDir = path.join(process.cwd(), 'src', 'modules', 'orders', 'admin');
    const paymentsAdminDir = path.join(process.cwd(), 'src', 'modules', 'payments', 'admin');
    const inventoryAdminDir = path.join(process.cwd(), 'src', 'modules', 'inventory', 'admin');
    const paymentsUiDir = path.join(process.cwd(), 'src', 'modules', 'payments', 'ui');
    const files = [
      ...walkTsxFiles(componentsDir),
      ...walkTsxFiles(viewsDir),
      ...walkTsxFiles(ordersAdminDir),
      ...walkTsxFiles(paymentsAdminDir),
      ...walkTsxFiles(inventoryAdminDir),
      ...walkTsxFiles(paymentsUiDir),
    ];
    expect(files.length).toBeGreaterThan(0);

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      expect(content, `Hardcoded hex found in ${file}`).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(content, `Hardcoded rgb/rgba found in ${file}`).not.toMatch(/\brgba?\s*\(/i);
      expect(content, `Inline style={{ found in ${file}`).not.toMatch(/\bstyle=\{\{/);
    }

    const nonTokenAdminCssFiles = [
      path.join(process.cwd(), 'src', 'modules', 'admin', 'styles', 'admin.module.css'),
      path.join(process.cwd(), 'src', 'modules', 'admin', 'styles', 'adminShell.module.css'),
      path.join(process.cwd(), 'src', 'modules', 'admin', 'styles', 'payload-shell.css'),
      path.join(process.cwd(), 'src', 'modules', 'admin', 'styles', 'payload-theme.css'),
      path.join(process.cwd(), 'src', 'modules', 'payments', 'admin', 'codAdmin.module.css'),
      path.join(process.cwd(), 'src', 'modules', 'payments', 'ui', 'financeVerification.module.css'),
      path.join(process.cwd(), 'src', 'modules', 'payments', 'ui', 'bankTransferReceiptUpload.module.css'),
      path.join(process.cwd(), 'src', 'modules', 'payments', 'ui', 'paymobRetryPayment.module.css'),
    ];
    for (const cssFile of nonTokenAdminCssFiles) {
      const strippedCss = fs.readFileSync(cssFile, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      expect(strippedCss, `Hardcoded hex color literal found in ${cssFile}`).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(strippedCss, `Hardcoded rgb/rgba literal found in ${cssFile}`).not.toMatch(/\brgba?\s*\(/i);
      expect(strippedCss, `Hardcoded hsl/hsla literal found in ${cssFile}`).not.toMatch(/\bhsla?\s*\(/i);
    }
  });

  it('prevents operations role from executing finance collections SQL queries and surfaces unavailable on DB error', async () => {
    const executedQueries: string[] = [];
    const spyExecutor = async (query: ReturnType<typeof sql>) => {
      const text = JSON.stringify(query);
      executedQueries.push(text);
      return { rows: [] };
    };

    const opsMetrics = await getDashboardMetrics({
      payload,
      user: { id: 999991, roles: ['operations'] },
      executeSql: spyExecutor,
    });

    expect(opsMetrics.confirmedOrders).toBeDefined();
    expect(opsMetrics.recordedCollections).toBeUndefined();
    expect(opsMetrics.pendingBankTransfersCount).toBeUndefined();
    expect(opsMetrics.recentInquiries).toBeUndefined();
    const joined = executedQueries.join('\n');
    expect(joined).not.toContain('courier_remittances');
    expect(joined).not.toContain('bank_transfers');
    expect(joined).not.toContain('payment_collections');

    const failingExecutor = async () => {
      throw new Error('DB_UNAVAILABLE');
    };
    const failedFinance = await getDashboardMetrics({
      payload,
      user: { id: 999992, roles: ['super_admin'] },
      executeSql: failingExecutor,
    });
    expect(failedFinance.confirmedOrders?.unavailable).toBe(true);
    expect(failedFinance.recordedCollections?.unavailable).toBe(true);
  });

  it('computes accurate >50 order Confirmed Order Value and multi-channel Recorded Collections against PostgreSQL', async () => {
    const db = payload.db as unknown as PostgresAdapter;
    // Isolate test records inside a future 30-day window so existing DB fixtures never interfere.
    const now = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);
    const inWindowTs = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString();
    const outOfWindowTs = new Date(now.getTime() - 45 * 24 * 60 * 60 * 1000).toISOString();

    const createdOrderIds: number[] = [];
    const createdTransferIds: number[] = [];
    const createdCollectionIds: number[] = [];
    const createdRemittanceIds: number[] = [];
    const tag = `adm-25-${Date.now()}`;

    try {
      // 1. Insert 55 confirmed orders (100 EGP each = 5500 EGP) to exceed the old 50-row cap
      for (let i = 0; i < 55; i += 1) {
        const res = await db.drizzle.execute(sql`
          INSERT INTO orders (order_number, amount, currency, order_status, payment_status, payment_method, fulfillment_status, remittance_status, created_at, updated_at)
          VALUES (${`${tag}-ok-${i}`}, 100, 'EGP', 'confirmed', 'pending', 'cod', 'unfulfilled', 'pending_collection', ${inWindowTs}::timestamptz, ${inWindowTs}::timestamptz)
          RETURNING id
        `);
        createdOrderIds.push(Number(res.rows[0].id));
      }

      // 2. Pending order (999 EGP) -> excluded from Confirmed Order Value
      const pendingRes = await db.drizzle.execute(sql`
        INSERT INTO orders (order_number, amount, currency, order_status, payment_status, payment_method, fulfillment_status, remittance_status, created_at, updated_at)
        VALUES (${`${tag}-pending`}, 999, 'EGP', 'pending', 'pending', 'cod', 'unfulfilled', 'pending_collection', ${inWindowTs}::timestamptz, ${inWindowTs}::timestamptz)
        RETURNING id
      `);
      createdOrderIds.push(Number(pendingRes.rows[0].id));

      // 3. Cancelled, returned_to_origin, and refunded orders (888 EGP each) -> excluded from Confirmed Order Value
      const excludedDefs = [
        { suffix: 'cancelled', os: 'cancelled', ps: 'cancelled', fs: 'cancelled' },
        { suffix: 'returned', os: 'processing', ps: 'unpaid', fs: 'returned_to_origin' },
        { suffix: 'refunded', os: 'completed', ps: 'refunded', fs: 'delivered' },
      ];
      for (const def of excludedDefs) {
        const r = await db.drizzle.execute(sql`
          INSERT INTO orders (order_number, amount, currency, order_status, payment_status, payment_method, fulfillment_status, remittance_status, created_at, updated_at)
          VALUES (${`${tag}-${def.suffix}`}, 888, 'EGP', ${def.os}, ${def.ps}, 'cod', ${def.fs}, 'not_applicable', ${inWindowTs}::timestamptz, ${inWindowTs}::timestamptz)
          RETURNING id
        `);
        createdOrderIds.push(Number(r.rows[0].id));
      }

      // 4. Unremitted collected_by_courier COD order (700 EGP, completed) -> included in Confirmed Order Value, excluded from Recorded Collections
      const codCourierRes = await db.drizzle.execute(sql`
        INSERT INTO orders (order_number, amount, currency, order_status, payment_status, payment_method, fulfillment_status, remittance_status, paid_at, created_at, updated_at)
        VALUES (${`${tag}-cod-courier`}, 700, 'EGP', 'completed', 'paid', 'cod', 'delivered', 'collected_by_courier', ${inWindowTs}::timestamptz, ${inWindowTs}::timestamptz, ${inWindowTs}::timestamptz)
        RETURNING id
      `);
      const codCourierOrderId = Number(codCourierRes.rows[0].id);
      createdOrderIds.push(codCourierOrderId);

      // 5. Paymob order (250 EGP) paid INSIDE window even if updated_at is different, plus an old Paymob order paid OUTSIDE window with updated_at INSIDE window
      const paymobInRes = await db.drizzle.execute(sql`
        INSERT INTO orders (order_number, amount, currency, order_status, payment_status, payment_method, fulfillment_status, remittance_status, paid_at, created_at, updated_at)
        VALUES (${`${tag}-paymob-in`}, 250, 'EGP', 'confirmed', 'paid', 'paymob', 'unfulfilled', 'not_applicable', ${inWindowTs}::timestamptz, ${inWindowTs}::timestamptz, ${outOfWindowTs}::timestamptz)
        RETURNING id
      `);
      createdOrderIds.push(Number(paymobInRes.rows[0].id));

      const paymobOutRes = await db.drizzle.execute(sql`
        INSERT INTO orders (order_number, amount, currency, order_status, payment_status, payment_method, fulfillment_status, remittance_status, paid_at, created_at, updated_at)
        VALUES (${`${tag}-paymob-out`}, 900, 'EGP', 'completed', 'paid', 'paymob', 'delivered', 'not_applicable', ${outOfWindowTs}::timestamptz, ${outOfWindowTs}::timestamptz, ${inWindowTs}::timestamptz)
        RETURNING id
      `);
      createdOrderIds.push(Number(paymobOutRes.rows[0].id));

      // 6. Bank transfers: one approved with confirmed_amount=350 (claimed=500), one approved with confirmed_amount=NULL (claimed=600)
      const btOk = await db.drizzle.execute(sql`
        INSERT INTO bank_transfers (order_id, claimed_amount, confirmed_amount, bank_reference_code, status, verified_at, created_at, updated_at)
        VALUES (${codCourierOrderId}, 500, 350, ${`${tag}-bt1`}, 'approved', ${inWindowTs}::timestamptz, ${inWindowTs}::timestamptz, ${inWindowTs}::timestamptz)
        RETURNING id
      `);
      createdTransferIds.push(Number(btOk.rows[0].id));

      const btIncomplete = await db.drizzle.execute(sql`
        INSERT INTO bank_transfers (order_id, claimed_amount, confirmed_amount, bank_reference_code, status, verified_at, created_at, updated_at)
        VALUES (${codCourierOrderId}, 600, NULL, ${`${tag}-bt2`}, 'approved', ${inWindowTs}::timestamptz, ${inWindowTs}::timestamptz, ${inWindowTs}::timestamptz)
        RETURNING id
      `);
      createdTransferIds.push(Number(btIncomplete.rows[0].id));

      // 7. Office pickup direct cash (400 EGP) via payment_collections
      const officeCol = await db.drizzle.execute(sql`
        INSERT INTO payment_collections (receipt_reference, order_id, amount, collector_type, collector_name, collected_at, remittance_status, created_at, updated_at)
        VALUES (${`${tag}-office`}, ${codCourierOrderId}, 400, 'office_staff', 'Reception Desk', ${inWindowTs}::timestamptz, 'remitted_to_company', ${inWindowTs}::timestamptz, ${inWindowTs}::timestamptz)
        RETURNING id
      `);
      createdCollectionIds.push(Number(officeCol.rows[0].id));

      // 8. Mixed courier remittance batch with fee deduction (gross=1200, fees=150, net=1050) deposited inside window
      const batchRes = await db.drizzle.execute(sql`
        INSERT INTO courier_remittances (batch_id, courier_company, gross_collected_amount, courier_fee_deductions, other_deductions, net_deposit_amount, deposit_slip_reference, deposit_date, status, variance_approved, created_at, updated_at)
        VALUES (${`${tag}-batch`}, 'Aramex', 1200, 150, 0, 1050, ${`${tag}-slip`}, ${inWindowTs}::timestamptz, 'reconciled', false, ${inWindowTs}::timestamptz, ${inWindowTs}::timestamptz)
        RETURNING id
      `);
      createdRemittanceIds.push(Number(batchRes.rows[0].id));

      const metrics = await getDashboardMetrics({
        payload,
        user: { id: 999993, roles: ['super_admin'] },
        now,
      });

      // Confirmed Order Value: 55*100 (5500) + 700 (cod-courier) + 250 (paymob-in) = 6450 EGP (57 orders)
      expect(metrics.confirmedOrders?.unavailable).toBe(false);
      expect(metrics.confirmedOrders?.totalCount).toBe(57);
      expect(metrics.confirmedOrders?.totalValueEgp).toBe(6450);

      // Recorded Collections: 350 (bank confirmed_amount only) + 250 (paymob-in) + 400 (office) + 1050 (net courier batch) = 2050 EGP
      expect(metrics.recordedCollections?.unavailable).toBe(false);
      expect(metrics.recordedCollections?.channels.bankTransfers).toBe(350);
      expect(metrics.recordedCollections?.channels.paymob).toBe(250);
      expect(metrics.recordedCollections?.channels.officeCash).toBe(400);
      expect(metrics.recordedCollections?.channels.courierRemittances).toBe(1050);
      expect(metrics.recordedCollections?.totalEgp).toBe(2050);
      expect(metrics.recordedCollections?.incompleteBankTransferCount).toBe(1);
    } finally {
      if (createdRemittanceIds.length > 0) {
        await db.drizzle.execute(
          sql.raw(`DELETE FROM courier_remittances WHERE id IN (${createdRemittanceIds.join(',')})`)
        );
      }
      if (createdCollectionIds.length > 0) {
        await db.drizzle.execute(
          sql.raw(`DELETE FROM payment_collections WHERE id IN (${createdCollectionIds.join(',')})`)
        );
      }
      if (createdTransferIds.length > 0) {
        await db.drizzle.execute(
          sql.raw(`DELETE FROM bank_transfers WHERE id IN (${createdTransferIds.join(',')})`)
        );
      }
      if (createdOrderIds.length > 0) {
        await db.drizzle.execute(
          sql.raw(`DELETE FROM orders WHERE id IN (${createdOrderIds.join(',')})`)
        );
      }
    }
  });

  it('enforces Phase 3 RBAC and server-side pre-pagination filtering on /admin/orders', async () => {
    const db = payload.db as unknown as PostgresAdapter;
    const tag = `ops-orders-${Date.now()}`;
    const createdOrderIds: number[] = [];

    try {
      // Create 5 orders; place the target matching order on the OLDEST timestamp so without pre-pagination filtering it sits on page 3 (with limit=2).
      const baseMs = Date.now() + 120 * 24 * 60 * 60 * 1000;
      const targetOrderNumber = `${tag}-target-page3`;
      for (let i = 0; i < 5; i += 1) {
        const ts = new Date(baseMs - i * 60_000).toISOString();
        const orderNum = i === 4 ? targetOrderNumber : `${tag}-filler-${i}`;
        const orderStatus = i === 4 ? 'confirmed' : 'processing';
        const r = await db.drizzle.execute(sql`
          INSERT INTO orders (order_number, amount, currency, order_status, payment_status, payment_method, fulfillment_status, remittance_status, created_at, updated_at)
          VALUES (${orderNum}, 300, 'EGP', ${orderStatus}, 'unpaid', 'cod', 'unfulfilled', 'pending_collection', ${ts}::timestamptz, ${ts}::timestamptz)
          RETURNING id
        `);
        createdOrderIds.push(Number(r.rows[0].id));
      }

      // Denied roles
      for (const deniedRole of ['creative_director', 'marketer', 'catalog_manager', 'customer'] as const) {
        const denied = await queryOrdersOpsPage({
          payload,
          user: { id: 999994, roles: [deniedRole] },
          searchParams: {},
        });
        expect(denied.forbidden).toBe(true);
      }

      // Permitted role with search + orderStatus filter applied server-side BEFORE pagination (page=1, limit=2)
      const filteredPage = await queryOrdersOpsPage({
        payload,
        user: { id: 999995, roles: ['operations'] },
        searchParams: {
          page: '1',
          limit: '2',
          search: targetOrderNumber,
          orderStatus: 'confirmed',
        },
      });
      expect(filteredPage.forbidden).toBe(false);
      expect(filteredPage.docs.map((d) => d.orderNumber)).toEqual([targetOrderNumber]);
      expect(filteredPage.totalDocs).toBe(1);

      // Finance can read orders but receives empty physicalJobs (cannot access fulfillment-jobs)
      const financePage = await queryOrdersOpsPage({
        payload,
        user: { id: 999996, roles: ['finance'] },
        searchParams: { page: '1', limit: '2', search: targetOrderNumber },
      });
      expect(financePage.forbidden).toBe(false);
      expect(financePage.docs).toHaveLength(1);
      expect(financePage.docs[0].physicalJobs).toEqual([]);

      // Deep-link ?orderId=<id> resolves an order even when it is not on page 1
      const deepLinked = await queryOrdersOpsPage({
        payload,
        user: { id: 999996, roles: ['operations'] },
        searchParams: { page: '1', limit: '2', orderId: String(createdOrderIds[4]) },
      });
      expect(deepLinked.forbidden).toBe(false);
      expect(deepLinked.initialSelectedOrder?.id).toBe(createdOrderIds[4]);
      expect(deepLinked.initialSelectedOrder?.orderNumber).toBe(targetOrderNumber);
    } finally {
      if (createdOrderIds.length > 0) {
        await db.drizzle.execute(
          sql.raw(`DELETE FROM orders WHERE id IN (${createdOrderIds.join(',')})`)
        );
      }
    }
  });

  it('enforces Phase 3 service-track isolation on /admin/service-jobs and allows creative_director transition without orders access', async () => {
    const db = payload.db as unknown as PostgresAdapter;
    const tag = `ops-svc-${Date.now()}`;
    let createdOrderId: number | null = null;
    let createdJobId: number | null = null;

    try {
      const orderRes = await db.drizzle.execute(sql`
        INSERT INTO orders (order_number, amount, currency, order_status, payment_status, payment_method, fulfillment_status, created_at, updated_at)
        VALUES (${`${tag}-ord`}, 1500, 'EGP', 'confirmed', 'paid', 'bank_transfer', 'unfulfilled', NOW(), NOW())
        RETURNING id
      `);
      createdOrderId = Number(orderRes.rows[0].id);

      const jobRes = await db.drizzle.execute(sql`
        INSERT INTO fulfillment_jobs (order_id, line_index, track, status, customized, product_title, quantity, created_at, updated_at)
        VALUES (${createdOrderId}, 0, 'service', 'brief_submitted', false, ${`${tag}-Brand-Identity`}, 1, NOW(), NOW())
        RETURNING id
      `);
      createdJobId = Number(jobRes.rows[0].id);

      // Operations, finance, and customer must be forbidden from /admin/service-jobs
      for (const deniedRole of ['operations', 'finance', 'customer'] as const) {
        const denied = await queryServiceJobsOpsPage({
          payload,
          user: { id: 999997, roles: [deniedRole] },
          searchParams: {},
        });
        expect(denied.forbidden).toBe(true);
      }

      // creative_director queries service jobs without needing orders read access
      const creativeUser = { id: 999998, roles: ['creative_director'] };
      const svcPage = await queryServiceJobsOpsPage({
        payload,
        user: creativeUser,
        searchParams: { search: `${tag}-Brand-Identity` },
      });
      expect(svcPage.forbidden).toBe(false);
      expect(svcPage.docs).toHaveLength(1);
      expect(svcPage.docs[0].id).toBe(createdJobId);
      expect(svcPage.docs[0].nextStatuses).toEqual(['in_progress']);

      // operations cannot transition a service job
      await expect(
        transitionJob(payload, {
          jobId: createdJobId,
          to: 'in_progress',
          user: { id: 999999, roles: ['operations'] },
        })
      ).rejects.toThrow(/FORBIDDEN_TRACK/);

      // creative_director transitions service job brief_submitted -> in_progress successfully
      const updatedJob = await transitionJob(payload, {
        jobId: createdJobId,
        to: 'in_progress',
        user: creativeUser,
      });
      expect(updatedJob.status).toBe('in_progress');
    } finally {
      if (createdJobId !== null) {
        await db.drizzle.execute(sql`DELETE FROM fulfillment_jobs WHERE id = ${createdJobId}`);
      }
      if (createdOrderId !== null) {
        await db.drizzle.execute(sql`DELETE FROM orders WHERE id = ${createdOrderId}`);
      }
    }
  });

  it('enforces Phase 4 SKU classification, null-vs-zero semantics, and catalog_manager read-only stock RBAC', async () => {
    const db = payload.db as unknown as PostgresAdapter;
    const tag = `ops-prod-${Date.now()}`;
    const createdProductIds: number[] = [];
    const createdVariantIds: number[] = [];
    const createdTypeIds: number[] = [];
    const createdOptionIds: number[] = [];
    const createdBalanceIds: number[] = [];

    try {
      // 1. Denied roles
      for (const deniedRole of ['finance', 'marketer', 'creative_director', 'customer'] as const) {
        const denied = await queryProductsOpsPage({
          payload,
          user: { id: 999801, roles: [deniedRole] },
          searchParams: {},
        });
        expect(denied.forbidden).toBe(true);
      }

      // 2. Simple physical product with UNINITIALIZED stock (available === null)
      const simpleNull = await payload.create({
        collection: 'products',
        data: {
          title: `${tag} Simple Null`,
          slug: `${tag}-simple-null`,
          sku: `${tag}-SKU-NULL`,
          productType: 'physical',
          itemType: 'physical',
          basePrice: 120,
          minOrderQuantity: 10,
          _status: 'published',
        } as any,
        overrideAccess: true,
      });
      createdProductIds.push(Number(simpleNull.id));

      // 3. Simple physical product with INITIALIZED 0 stock (available === 0)
      const simpleZero = await payload.create({
        collection: 'products',
        data: {
          title: `${tag} Simple Zero`,
          slug: `${tag}-simple-zero`,
          sku: `${tag}-SKU-ZERO`,
          productType: 'physical',
          itemType: 'physical',
          basePrice: 140,
          minOrderQuantity: 10,
          _status: 'published',
        } as any,
        overrideAccess: true,
      });
      createdProductIds.push(Number(simpleZero.id));

      await adjustInventoryStock(payload, {
        actor: { id: 999802, roles: ['operations'] },
        sku: `${tag}-SKU-ZERO`,
        kind: 'opening',
        quantity: 0,
        operationKey: `${tag}-open-zero`,
        reason: 'Phase 4 test zero opening',
      });

      // 4. Variant parent product + 1 sellable variant SKU with opening balance = 12
      const vType = await payload.create({
        collection: 'variantTypes',
        data: { name: `${tag}_color`, label: 'Color' },
        overrideAccess: true,
      });
      createdTypeIds.push(Number(vType.id));

      const vOption = await payload.create({
        collection: 'variantOptions',
        data: { variantType: vType.id, label: 'Black', value: `${tag}_black` },
        overrideAccess: true,
      });
      createdOptionIds.push(Number(vOption.id));

      const parentProd = await payload.create({
        collection: 'products',
        data: {
          title: `${tag} Variant Parent`,
          slug: `${tag}-var-parent`,
          sku: `${tag}-SKU-PARENT`,
          productType: 'physical',
          itemType: 'physical',
          enableVariants: true,
          variantTypes: [vType.id],
          minOrderQuantity: 10,
          _status: 'published',
        } as any,
        overrideAccess: true,
      });
      createdProductIds.push(Number(parentProd.id));

      const variantDoc = await payload.create({
        collection: 'variants',
        data: {
          title: `${tag} Black Variant`,
          product: parentProd.id,
          options: [vOption.id],
          sku: `${tag}-SKU-VAR1`,
          priceInEGP: 250,
          _status: 'published',
        } as any,
        overrideAccess: true,
      });
      createdVariantIds.push(Number(variantDoc.id));

      await adjustInventoryStock(payload, {
        actor: { id: 999802, roles: ['operations'] },
        sku: `${tag}-SKU-VAR1`,
        kind: 'opening',
        quantity: 12,
        operationKey: `${tag}-open-var1`,
        reason: 'Phase 4 test variant opening',
      });

      // 5. Fixed digital service product
      const serviceProd = await payload.create({
        collection: 'products',
        data: {
          title: `${tag} Digital Service`,
          slug: `${tag}-svc`,
          sku: `${tag}-SKU-SVC`,
          productType: 'fixed_service',
          itemType: 'service',
          basePrice: 3000,
          minOrderQuantity: 1,
          _status: 'published',
        } as any,
        overrideAccess: true,
      });
      createdProductIds.push(Number(serviceProd.id));

      // Query as catalog_manager (read-only allowed)
      const catalogPage = await queryProductsOpsPage({
        payload,
        user: { id: 999803, roles: ['catalog_manager'] },
        searchParams: { search: tag },
      });
      expect(catalogPage.forbidden).toBe(false);
      expect(catalogPage.docs).toHaveLength(4);

      const nullRow = catalogPage.docs.find((d) => d.id === simpleNull.id)!;
      const zeroRow = catalogPage.docs.find((d) => d.id === simpleZero.id)!;
      const parentRow = catalogPage.docs.find((d) => d.id === parentProd.id)!;
      const svcRow = catalogPage.docs.find((d) => d.id === serviceProd.id)!;

      expect(nullRow.stockTrackable).toBe(true);
      expect(nullRow.available).toBeNull();
      expect(zeroRow.stockTrackable).toBe(true);
      expect(zeroRow.available).toBe(0);
      expect(formatStockStateAr(null, true).label).not.toBe(formatStockStateAr(0, true).label);
      expect(formatStockStateAr(null, true).label).toContain('غير مهيأ');
      expect(formatStockStateAr(0, true).label).toContain('نفد المخزون');

      // Parent with variants has stockTrackable=false; its variant SKU has stockTrackable=true & balance=12
      expect(parentRow.hasVariants).toBe(true);
      expect(parentRow.stockTrackable).toBe(false);
      expect(parentRow.variants).toHaveLength(1);
      expect(parentRow.variants[0].stockTrackable).toBe(true);
      expect(parentRow.variants[0].available).toBe(12);

      // Service product has stockTrackable=false
      expect(svcRow.productType).toBe('fixed_service');
      expect(svcRow.stockTrackable).toBe(false);
      expect(formatStockStateAr(null, false).label).toBe('لا يُدار بالمخزون');

      // catalog_manager cannot mutate inventory stock
      await expect(
        adjustInventoryStock(payload, {
          actor: { id: 999803, roles: ['catalog_manager'] },
          sku: `${tag}-SKU-VAR1`,
          kind: 'adjustment',
          quantity: 5,
          operationKey: `${tag}-forbidden-adj`,
          reason: 'Should fail for catalog_manager',
        })
      ).rejects.toThrow(/FORBIDDEN_INVENTORY_ACCESS/);
    } finally {
      if (createdProductIds.length > 0) {
        const pBalRes = await db.drizzle.execute(
          sql.raw(`SELECT id FROM inventory_balances WHERE target_type = 'product' AND target_id IN (${createdProductIds.join(',')})`)
        );
        for (const r of pBalRes.rows) createdBalanceIds.push(Number(r.id));
      }
      if (createdVariantIds.length > 0) {
        const vBalRes = await db.drizzle.execute(
          sql.raw(`SELECT id FROM inventory_balances WHERE target_type = 'variant' AND target_id IN (${createdVariantIds.join(',')})`)
        );
        for (const r of vBalRes.rows) createdBalanceIds.push(Number(r.id));
      }
      if (createdBalanceIds.length > 0) {
        await db.drizzle.execute(
          sql.raw(`DELETE FROM inventory_movements WHERE balance_id IN (${createdBalanceIds.join(',')})`)
        );
        await db.drizzle.execute(
          sql.raw(`DELETE FROM inventory_balances WHERE id IN (${createdBalanceIds.join(',')})`)
        );
      }
      if (createdVariantIds.length > 0) {
        await db.drizzle.execute(
          sql.raw(`DELETE FROM catalog_sku_claims WHERE collection = 'variants' AND record_id IN (${createdVariantIds.join(',')})`)
        );
        await db.drizzle.execute(
          sql.raw(`DELETE FROM variants WHERE id IN (${createdVariantIds.join(',')})`)
        );
      }
      if (createdProductIds.length > 0) {
        await db.drizzle.execute(
          sql.raw(`DELETE FROM catalog_sku_claims WHERE collection = 'products' AND record_id IN (${createdProductIds.join(',')})`)
        );
        await db.drizzle.execute(
          sql.raw(`DELETE FROM products WHERE id IN (${createdProductIds.join(',')})`)
        );
      }
      if (createdOptionIds.length > 0) {
        await db.drizzle.execute(
          sql.raw(`DELETE FROM variant_options WHERE id IN (${createdOptionIds.join(',')})`)
        );
      }
      if (createdTypeIds.length > 0) {
        await db.drizzle.execute(
          sql.raw(`DELETE FROM variant_types WHERE id IN (${createdTypeIds.join(',')})`)
        );
      }
    }
  });

  it('removes legacy /admin/ops-posts route duplication and routes dashboard blog KPI to native collection', async () => {
    const resolvedConfig = await configPromise;
    expect(resolvedConfig.admin.components?.views).not.toHaveProperty('opsPosts');

    const rootDir = process.cwd();
    expect(fs.existsSync(path.join(rootDir, 'src', 'modules', 'admin', 'views', 'PostsOpsView.tsx'))).toBe(false);
    expect(fs.existsSync(path.join(rootDir, 'src', 'modules', 'admin', 'services', 'postsOps.ts'))).toBe(false);
    expect(
      fs.existsSync(path.join(rootDir, 'src', 'modules', 'admin', 'components', 'posts', 'PostsOpsClient.tsx'))
    ).toBe(false);

    const dashboardSource = fs.readFileSync(
      path.join(rootDir, 'src', 'modules', 'admin', 'views', 'DashboardView.tsx'),
      'utf8'
    );
    expect(dashboardSource).not.toContain('/admin/ops-posts');
    expect(dashboardSource).toContain('/admin/collections/blog-posts');
  });

  it('enforces Phase 6 finance RBAC, pre-pagination pending filtering (>100 rows), pagination sync, and role-gated nav badges', async () => {
    const db = payload.db as unknown as PostgresAdapter;
    const tag = `ops-fin-${Date.now()}`;
    let createdOrderId: number | null = null;
    const createdTransferIds: number[] = [];

    try {
      // 1. Denied roles for bank transfer verification
      for (const deniedRole of ['operations', 'marketer', 'catalog_manager', 'creative_director', 'customer'] as const) {
        const denied = await queryFinanceTransfersPage({
          payload,
          user: { id: 999601, roles: [deniedRole] },
          searchParams: {},
        });
        expect(denied.forbidden).toBe(true);
      }

      // 2. Insert 1 order + 105 bank transfers: oldest row is pending_verification, 104 newer rows are approved
      const ordRes = await db.drizzle.execute(sql`
        INSERT INTO orders (order_number, amount, currency, order_status, payment_status, payment_method, fulfillment_status, created_at, updated_at)
        VALUES (${`${tag}-ord`}, 500, 'EGP', 'confirmed', 'pending_verification', 'bank_transfer', 'unfulfilled', NOW(), NOW())
        RETURNING id
      `);
      createdOrderId = Number(ordRes.rows[0].id);

      const baseMs = Date.now() - 10 * 24 * 60 * 60 * 1000;
      const oldestTs = new Date(baseMs - 200 * 60_000).toISOString();
      const oldPendingRes = await db.drizzle.execute(sql`
        INSERT INTO bank_transfers (order_id, claimed_amount, bank_reference_code, status, created_at, updated_at)
        VALUES (${createdOrderId}, 500, ${`${tag}-OLD-PENDING`}, 'pending_verification', ${oldestTs}::timestamptz, ${oldestTs}::timestamptz)
        RETURNING id
      `);
      const oldPendingId = Number(oldPendingRes.rows[0].id);
      createdTransferIds.push(oldPendingId);

      // Insert 104 newer approved transfers in a single bulk SQL insert
      const valueRows = Array.from({ length: 104 }, (_, idx) => {
        const ts = new Date(baseMs + idx * 1000).toISOString();
        return sql`(${createdOrderId}, 500, 500, ${`${tag}-APP-${idx}`}, 'approved', ${ts}::timestamptz, ${ts}::timestamptz, ${ts}::timestamptz)`;
      });
      const bulkAppRes = await db.drizzle.execute(sql`
        INSERT INTO bank_transfers (order_id, claimed_amount, confirmed_amount, bank_reference_code, status, verified_at, created_at, updated_at)
        VALUES ${sql.join(valueRows, sql`, `)}
        RETURNING id
      `);
      for (const row of bulkAppRes.rows) {
        createdTransferIds.push(Number(row.id));
      }

      const financeUser = { id: 999602, roles: ['finance'] };

      // Pre-pagination filtering MUST surface the old pending transfer even though 104 newer approved transfers exist
      const pendingPage = await queryFinanceTransfersPage({
        payload,
        user: financeUser,
        searchParams: { tab: 'pending', page: '1', limit: '15' },
      });
      expect(pendingPage.forbidden).toBe(false);
      expect(pendingPage.tab).toBe('pending');
      expect(pendingPage.docs.some((d) => Number(d.id) === oldPendingId)).toBe(true);

      // History tab pagination: page 2 must return distinct records from page 1
      const histPage1 = await queryFinanceTransfersPage({
        payload,
        user: financeUser,
        searchParams: { tab: 'history', page: '1', limit: '15' },
      });
      const histPage2 = await queryFinanceTransfersPage({
        payload,
        user: financeUser,
        searchParams: { tab: 'history', page: '2', limit: '15' },
      });
      expect(histPage1.docs).toHaveLength(15);
      expect(histPage2.docs).toHaveLength(15);
      expect(histPage2.page).toBe(2);
      const page1Ids = new Set(histPage1.docs.map((d) => String(d.id)));
      for (const item of histPage2.docs) {
        expect(page1Ids.has(String(item.id))).toBe(false);
      }

      // 3. Role-gated live sidebar nav badges
      const opsBadges = await getAdminNavBadges({ payload, user: { id: 999603, roles: ['operations'] } });
      expect(typeof opsBadges.pendingOrders).toBe('number');
      expect(opsBadges.pendingTransfers).toBeUndefined();
      expect(opsBadges.newInquiries).toBeUndefined();

      const marketerBadges = await getAdminNavBadges({ payload, user: { id: 999604, roles: ['marketer'] } });
      expect(typeof marketerBadges.newInquiries).toBe('number');
      expect(marketerBadges.pendingOrders).toBeUndefined();
      expect(marketerBadges.pendingTransfers).toBeUndefined();

      const finBadges = await getAdminNavBadges({ payload, user: financeUser });
      expect(typeof finBadges.pendingOrders).toBe('number');
      expect(typeof finBadges.pendingTransfers).toBe('number');
      expect(finBadges.newInquiries).toBeUndefined();

      expect(await getAdminNavBadges({ payload, user: { id: 999605, roles: ['customer'] } })).toEqual({});
      expect(await getAdminNavBadges({ payload, user: null })).toEqual({});
    } finally {
      if (createdTransferIds.length > 0) {
        await db.drizzle.execute(
          sql.raw(`DELETE FROM bank_transfers WHERE id IN (${createdTransferIds.join(',')})`)
        );
      }
      if (createdOrderId !== null) {
        await db.drizzle.execute(sql`DELETE FROM orders WHERE id = ${createdOrderId}`);
      }
    }
  });

  it('enforces unified Payload admin theme, single header, branded login, flat CSS tokens, and distinct finance nav links', async () => {
    const resolvedConfig = await configPromise;
    expect(resolvedConfig.admin.theme).toBe('light');
    expect(resolvedConfig.admin.dateFormat).toBe('d MMM yyyy, HH:mm');
    expect(JSON.stringify(resolvedConfig.admin.components?.graphics?.Logo)).toContain('AdminBrandLogo');
    expect(JSON.stringify(resolvedConfig.admin.components?.graphics?.Icon)).toContain('AdminBrandIcon');
    expect(JSON.stringify(resolvedConfig.admin.components?.beforeLogin)).toContain('AdminLoginHeader');
    expect(JSON.stringify(resolvedConfig.admin.components?.afterLogin)).toContain('AdminLoginFooter');
    expect(resolvedConfig.admin.components?.header ?? []).toHaveLength(0);
    expect(JSON.stringify(resolvedConfig.admin.components?.actions)).toContain('AdminHeaderActions');
    expect(JSON.stringify(resolvedConfig.admin.avatar)).toContain('AdminAccountAvatar');

    const stylesDir = path.join(process.cwd(), 'src', 'modules', 'admin', 'styles');
    expect(fs.existsSync(path.join(stylesDir, 'admin.css'))).toBe(false);
    expect(fs.existsSync(path.join(stylesDir, 'admin-shell.css'))).toBe(false);
    expect(fs.existsSync(path.join(stylesDir, 'admin-primitives.css'))).toBe(false);

    const adminTokensCss = fs.readFileSync(path.join(stylesDir, 'admin-tokens.css'), 'utf8');
    const payloadThemeCss = fs.readFileSync(path.join(stylesDir, 'payload-theme.css'), 'utf8');
    const adminModuleCss = fs.readFileSync(path.join(stylesDir, 'admin.module.css'), 'utf8');
    const adminShellModuleCss = fs.readFileSync(path.join(stylesDir, 'adminShell.module.css'), 'utf8');
    const payloadShellCss = fs.readFileSync(path.join(stylesDir, 'payload-shell.css'), 'utf8');
    const codAdminModuleCss = fs.readFileSync(
      path.join(process.cwd(), 'src', 'modules', 'payments', 'admin', 'codAdmin.module.css'),
      'utf8'
    );
    const financeVerificationCss = fs.readFileSync(
      path.join(process.cwd(), 'src', 'modules', 'payments', 'ui', 'financeVerification.module.css'),
      'utf8'
    );
    const allAdminCss = [
      adminTokensCss,
      payloadThemeCss,
      adminModuleCss,
      adminShellModuleCss,
      payloadShellCss,
      codAdminModuleCss,
      financeVerificationCss,
    ].join('\n');

    expect(adminTokensCss).toContain('@layer payload-default, mwheba-admin;');
    expect(adminModuleCss).toContain('@layer mwheba-admin');
    expect(adminShellModuleCss).toContain('@layer mwheba-admin');
    expect(payloadShellCss).toContain('@layer mwheba-admin');
    expect(codAdminModuleCss).toContain('@layer mwheba-admin');

    expect(allAdminCss).not.toMatch(/(linear|radial)-gradient\s*\(/i);
    expect(payloadThemeCss).toContain('--theme-bg: var(--bg-primary);');
    expect(payloadThemeCss).toContain('--theme-elevation-0: var(--bg-surface);');
    expect(payloadThemeCss).toContain('--theme-text: var(--text-primary);');
    expect(payloadThemeCss).toContain('--font-body: var(--font-primary);');
    expect(payloadThemeCss).toContain('--gutter-h: 24px;');
    expect(payloadShellCss).toContain('.template-minimal__wrap');

    const srcDir = path.join(process.cwd(), 'src');
    const allSrcFiles = [
      ...walkTsxFiles(srcDir),
      ...fs.readdirSync(stylesDir).map((f) => path.join(stylesDir, f)),
      path.join(process.cwd(), 'src', 'modules', 'payments', 'admin', 'codAdmin.module.css'),
    ];
    for (const srcFile of allSrcFiles) {
      const content = fs.readFileSync(srcFile, 'utf8');
      expect(content, `Legacy .mwheba-adm-* reference found in ${srcFile}`).not.toContain('mwheba-adm-');
    }

    const declaredAdmTokens = new Set(
      Array.from(adminTokensCss.matchAll(/(--adm-[a-z0-9-]+)\s*:/g), (match) => match[1])
    );
    const referencedAdmTokens = new Set(
      Array.from(allAdminCss.matchAll(/var\((--adm-[a-z0-9-]+)/g), (match) => match[1])
    );
    for (const token of referencedAdmTokens) {
      expect(declaredAdmTokens.has(token), `Undefined admin CSS token: ${token}`).toBe(true);
    }

    const inventoryDomainDirs = ['lib', 'services', 'endpoints'].map((sub) =>
      path.join(process.cwd(), 'src', 'modules', 'inventory', sub)
    );
    for (const dir of inventoryDomainDirs) {
      if (!fs.existsSync(dir)) continue;
      for (const invFile of walkTsxFiles(dir)) {
        const content = fs.readFileSync(invFile, 'utf8');
        expect(content, `Reverse dependency to admin found in ${invFile}`).not.toContain('@/modules/admin');
      }
    }

    const superAdminItems = filterNavGroupsForUser({ roles: ['super_admin'] }).flatMap((g) => g.items);
    const ordersItem = superAdminItems.find((i) => i.id === 'orders');
    const serviceJobsItem = superAdminItems.find((i) => i.id === 'service-jobs');
    const productsItem = superAdminItems.find((i) => i.id === 'products');
    const bankItem = superAdminItems.find((i) => i.id === 'bank-transfers');
    const codItem = superAdminItems.find((i) => i.id === 'courier-remittances');
    expect(ordersItem?.href).toBe('/admin/orders');
    expect(serviceJobsItem?.href).toBe('/admin/service-jobs');
    expect(productsItem?.href).toBe('/admin/products');
    expect(bankItem?.href).toBe('/admin/finance?section=bank');
    expect(codItem?.href).toBe('/admin/finance?section=cod');
    expect(bankItem?.href).not.toBe(codItem?.href);

    const rootDir = process.cwd();
    const cleanRouteTargets = [
      path.join(rootDir, 'src', 'payload.config.ts'),
      path.join(rootDir, 'src', 'modules', 'admin', 'config', 'navigation.ts'),
      path.join(rootDir, 'src', 'modules', 'admin', 'views', 'DashboardView.tsx'),
    ];
    for (const filePath of cleanRouteTargets) {
      const source = fs.readFileSync(filePath, 'utf8');
      for (const legacySegment of ['/ops-orders', '/ops-service-jobs', '/ops-products', '/ops-finance']) {
        expect(source, `Legacy route ${legacySegment} found in ${filePath}`).not.toContain(legacySegment);
      }
    }

    const noRawOrderLinksTargets = [
      path.join(rootDir, 'src', 'modules', 'admin', 'components', 'orders', 'OrdersOpsClient.tsx'),
      path.join(rootDir, 'src', 'modules', 'admin', 'views', 'DashboardView.tsx'),
    ];
    for (const filePath of noRawOrderLinksTargets) {
      const source = fs.readFileSync(filePath, 'utf8');
      expect(source, `Raw /collections/orders/ link found in ${filePath}`).not.toContain('/collections/orders/');
    }

    expect(
      fs.existsSync(path.join(rootDir, 'src', 'modules', 'inventory', 'admin', 'InventoryControls.tsx'))
    ).toBe(false);
    expect(
      fs.readFileSync(path.join(rootDir, 'src', 'modules', 'admin', 'views', 'DashboardView.tsx'), 'utf8')
    ).not.toContain('InventoryControls');

    const ordersCol = resolvedConfig.collections.find((c) => c.slug === 'orders');
    expect(ordersCol?.admin?.hidden).toBe(true);
    expect(
      ordersCol?.access?.update?.({
        req: { user: { id: 1, roles: ['super_admin'] } } as any,
      })
    ).toBe(false);
    expect(ordersCol?.admin?.components?.beforeList).toContain(
      '@/modules/admin/views/OrdersCollectionRedirect#OrdersCollectionListRedirect'
    );
    expect(ordersCol?.admin?.components?.edit?.beforeDocumentControls).toContain(
      '@/modules/admin/views/OrdersCollectionRedirect#OrdersCollectionEditRedirect'
    );

    const productsCol = resolvedConfig.collections.find((c) => c.slug === 'products');
    expect(productsCol?.admin?.components?.beforeList).toContain(
      '@/modules/admin/views/ProductsCollectionRedirect#ProductsCollectionListRedirect'
    );
    expect(productsCol?.admin?.components?.edit?.beforeDocumentControls).toBeUndefined();

    const fulfillmentCol = resolvedConfig.collections.find((c) => c.slug === 'fulfillment-jobs');
    expect(fulfillmentCol?.admin?.hidden).toBe(true);
    expect(fulfillmentCol?.admin?.components?.beforeList).toContain(
      '@/modules/admin/views/FulfillmentJobsCollectionRedirect#FulfillmentJobsCollectionListRedirect'
    );
    expect(fulfillmentCol?.admin?.components?.edit?.beforeDocumentControls).toContain(
      '@/modules/admin/views/FulfillmentJobsCollectionRedirect#FulfillmentJobsCollectionEditRedirect'
    );

    const bankTransfersCol = resolvedConfig.collections.find((c) => c.slug === 'bank-transfers');
    expect(bankTransfersCol?.admin?.hidden).toBe(true);
    expect(
      bankTransfersCol?.access?.create?.({ req: { user: { id: 1, roles: ['customer'] } } as any })
    ).toBe(false);
    expect(
      bankTransfersCol?.access?.update?.({ req: { user: { id: 1, roles: ['finance'] } } as any })
    ).toBe(false);
    expect(
      bankTransfersCol?.access?.delete?.({ req: { user: { id: 1, roles: ['super_admin'] } } as any })
    ).toBe(false);
    expect(bankTransfersCol?.admin?.components?.beforeList).toContain(
      '@/modules/admin/views/FinanceCollectionsRedirect#BankTransfersCollectionRedirect'
    );
    expect(bankTransfersCol?.admin?.components?.edit?.beforeDocumentControls).toContain(
      '@/modules/admin/views/FinanceCollectionsRedirect#BankTransfersCollectionRedirect'
    );

    const courierRemittancesCol = resolvedConfig.collections.find(
      (c) => c.slug === 'courier-remittances'
    );
    expect(courierRemittancesCol?.admin?.hidden).toBe(true);
    expect(courierRemittancesCol?.admin?.components?.beforeList).toContain(
      '@/modules/admin/views/FinanceCollectionsRedirect#CourierRemittancesCollectionRedirect'
    );
    expect(courierRemittancesCol?.admin?.components?.edit?.beforeDocumentControls).toContain(
      '@/modules/admin/views/FinanceCollectionsRedirect#CourierRemittancesCollectionRedirect'
    );

    const transactionsCol = resolvedConfig.collections.find((c) => c.slug === 'transactions');
    expect(transactionsCol?.admin?.hidden).toBe(true);
    expect(
      transactionsCol?.access?.create?.({ req: { user: { id: 1, roles: ['super_admin'] } } as any })
    ).toBe(false);
    expect(
      transactionsCol?.access?.update?.({ req: { user: { id: 1, roles: ['super_admin'] } } as any })
    ).toBe(false);
    expect(
      transactionsCol?.access?.delete?.({ req: { user: { id: 1, roles: ['super_admin'] } } as any })
    ).toBe(false);

    const paymentEventsCol = resolvedConfig.collections.find((c) => c.slug === 'payment-events');
    expect(
      paymentEventsCol?.access?.delete?.({ req: { user: { id: 1, roles: ['super_admin'] } } as any })
    ).toBe(false);

    const paymentAttemptsCol = resolvedConfig.collections.find((c) => c.slug === 'payment-attempts');
    expect(
      paymentAttemptsCol?.access?.delete?.({
        req: { user: { id: 1, roles: ['super_admin'] } } as any,
      })
    ).toBe(false);

    const paymentCollectionsCol = resolvedConfig.collections.find(
      (c) => c.slug === 'payment-collections'
    );
    expect(typeof paymentCollectionsCol?.admin?.hidden).toBe('function');
    expect(
      (paymentCollectionsCol?.admin?.hidden as (args: { user: any }) => boolean)({
        user: { roles: ['operations'] },
      })
    ).toBe(true);
    expect(
      (paymentCollectionsCol?.admin?.hidden as (args: { user: any }) => boolean)({
        user: { roles: ['super_admin'] },
      })
    ).toBe(false);

    const serviceBriefsCol = resolvedConfig.collections.find((c) => c.slug === 'service-briefs');
    expect(serviceBriefsCol?.admin?.hidden).toBe(true);
    expect(
      serviceBriefsCol?.access?.create?.({ req: { user: { id: 1, roles: ['super_admin'] } } as any })
    ).toBe(false);
    expect(
      serviceBriefsCol?.access?.update?.({ req: { user: { id: 1, roles: ['super_admin'] } } as any })
    ).toBe(false);
    expect(
      serviceBriefsCol?.access?.delete?.({ req: { user: { id: 1, roles: ['super_admin'] } } as any })
    ).toBe(false);
    expect(serviceBriefsCol?.admin?.components?.beforeList).toContain(
      '@/modules/admin/views/ServiceBriefsCollectionRedirect#ServiceBriefsCollectionRedirect'
    );
    expect(serviceBriefsCol?.admin?.components?.edit?.beforeDocumentControls).toContain(
      '@/modules/admin/views/ServiceBriefsCollectionRedirect#ServiceBriefsCollectionRedirect'
    );

    const fulfillmentItem = superAdminItems.find((i) => i.id === 'fulfillment');
    expect(fulfillmentItem?.href).toBe('/admin/fulfillment-jobs');
  });

  it('enforces Western/Latin digits (0-9) with zero Arabic-Indic numerals across all of src/', () => {
    expect(formatEgpCurrency(1500)).not.toMatch(/[\u0660-\u0669\u06F0-\u06F9]/);
    expect(formatEgpCurrency(1500)).toMatch(/[0-9]/);

    const srcFiles = walkTsxFiles(path.join(process.cwd(), 'src'));
    expect(srcFiles.length).toBeGreaterThan(0);

    for (const file of srcFiles) {
      const content = fs.readFileSync(file, 'utf8');
      expect(content, `Literal Arabic-Indic digit found in ${file}`).not.toMatch(/[\u0660-\u0669\u06F0-\u06F9]/);
      expect(content, `Un-localized ar-EG formatter found in ${file}`).not.toMatch(/['"]ar-EG['"]\s*(?!:)/);
      expect(content, `Bare toLocale*String() without explicit locale found in ${file}`).not.toMatch(/\.toLocale(?:Date|Time)?String\(\s*\)/);
    }
  });

  it('resolves domain-scoped Cell statuses, Arabic labels across all 25 collections and 4 globals, and reports sidebar rules', async () => {
    // 1. Domain-scoped status resolution prevents collisions on shared enum strings like "pending"
    expect(formatAdminCellStatus('pending', { collectionSlug: 'inquiries', fieldName: 'emailDeliveryStatus' }).label).toBe('بانتظار الإرسال');
    expect(formatAdminCellStatus('pending', { collectionSlug: 'orders', fieldName: 'orderStatus' }).label).toBe('معلّق');
    expect(formatAdminCellStatus('pending', { collectionSlug: 'orders', fieldName: 'paymentStatus' }).label).toBe('بانتظار الدفع');
    expect(formatAdminCellStatus('pending', { collectionSlug: 'payment-attempts', fieldName: 'status' }).label).toBe('قيد الانتظار');
    expect(formatAdminCellStatus('pending', { collectionSlug: 'artwork-assets', fieldName: 'verificationStatus' }).label).toBe('قيد التحقق');

    expect(formatAdminCellStatus('approved', { collectionSlug: 'bank-transfers', fieldName: 'status' }).tone).toBe('success');
    expect(formatAdminCellStatus('reconciled', { collectionSlug: 'courier-remittances', fieldName: 'status' }).tone).toBe('success');
    expect(formatAdminCellStatus('discrepancy', { collectionSlug: 'courier-remittances', fieldName: 'status' }).tone).toBe('error');
    expect(formatAdminCellStatus('completed', { collectionSlug: 'payment-events', fieldName: 'status' }).tone).toBe('success');
    expect(formatAdminCellStatus('critical', { collectionSlug: 'security-audit-logs', fieldName: 'severity' }).tone).toBe('error');
    expect(formatAdminCellStatus('physical', { collectionSlug: 'fulfillment-jobs', fieldName: 'track' }).tone).toBe('info');
    expect(formatAdminCellStatus('public', { collectionSlug: 'media', fieldName: 'mediaType' }).tone).toBe('success');
    expect(formatAdminCellStatus('percentage', { collectionSlug: 'coupons', fieldName: 'discountType' }).tone).toBe('success');
    expect(formatAdminCellStatus('published', { collectionSlug: 'pages', fieldName: '_status' }).tone).toBe('success');
    expect(formatAdminCellStatus('draft', { collectionSlug: 'pages', fieldName: '_status' }).tone).toBe('neutral');

    // 2. All 25 collections and 4 globals have Arabic ("ar") labels defined
    const resolvedConfig = await configPromise;
    const expectedCollectionSlugs = [
      'users', 'security-audit-logs', 'pages', 'portfolio-projects', 'blog-posts',
      'inquiries', 'rate-limit-events', 'categories', 'product-tags', 'media',
      'artwork-assets', 'bank-transfers', 'payment-events', 'payment-attempts',
      'payment-collections', 'courier-remittances', 'fulfillment-jobs', 'service-briefs',
      'shipping-zones', 'coupons', 'orders', 'products', 'variants', 'carts', 'addresses',
    ];
    for (const slug of expectedCollectionSlugs) {
      const col = resolvedConfig.collections.find((c) => c.slug === slug);
      expect(col, `Collection ${slug} missing`).toBeDefined();
      const plural = col?.labels?.plural;
      expect(
        typeof plural === 'object' && plural !== null && 'ar' in plural && typeof plural.ar === 'string' && plural.ar.trim().length > 0,
        `Collection ${slug} missing Arabic plural label`
      ).toBe(true);
    }

    const expectedGlobalSlugs = ['merchant-profile', 'commerce-settings', 'navigation', 'inquiry-settings'];
    for (const slug of expectedGlobalSlugs) {
      const glob = resolvedConfig.globals.find((g) => g.slug === slug);
      expect(glob, `Global ${slug} missing`).toBeDefined();
      const label = glob?.label;
      expect(
        typeof label === 'object' && label !== null && 'ar' in label && typeof label.ar === 'string' && label.ar.trim().length > 0,
        `Global ${slug} missing Arabic label`
      ).toBe(true);
    }

    // 3. Locked sidebar rules: super_admin sees "reports" group; blog-posts routes directly to collection list
    const superAdminGroups = filterNavGroupsForUser({ roles: ['super_admin'] });
    const reportsGroup = superAdminGroups.find((g) => g.id === 'reports');
    expect(reportsGroup?.title).toBe('التقارير والسجلات');
    expect(reportsGroup?.items.map((i) => i.id)).toEqual([
      'security-audit-logs',
      'payment-events',
      'payment-attempts',
      'payment-collections',
      'artwork-assets',
    ]);
    const blogItem = superAdminGroups.flatMap((g) => g.items).find((i) => i.id === 'blog-posts');
    expect(blogItem?.href).toBe('/admin/collections/blog-posts');

    for (const role of ['operations', 'finance'] as const) {
      const roleGroups = filterNavGroupsForUser({ roles: [role] });
      expect(roleGroups.some((g) => g.id === 'reports')).toBe(false);
    }
  });

  it('enforces zero-gap Arabic localization across all 28 app collections and 4 globals', async () => {
    const resolvedConfig = await configPromise;
    const hasArOrFn = (v: unknown): boolean =>
      typeof v === 'function' ||
      (typeof v === 'object' && v !== null && 'ar' in v && typeof (v as any).ar === 'string' && (v as any).ar.trim().length > 0);
    const isNonEmptyStr = (v: unknown): boolean => typeof v === 'string' && v.trim().length > 0;

    const sysTopFields = new Set([
      'id', 'updatedAt', 'createdAt', 'email', 'resetPasswordToken', 'resetPasswordExpiration',
      'resetPasswordRequestedAt', 'salt', 'hash', 'loginAttempts', 'lockUntil', 'sessions', '_status',
    ]);
    const uploadTopFields = new Set([
      'filename', 'mimeType', 'filesize', 'width', 'height', 'focalX', 'focalY', 'sizes', 'url', 'thumbnailURL',
    ]);
    const payloadInternalCollections = new Set([
      'payload-kv', 'payload-locked-documents', 'payload-preferences', 'payload-migrations',
    ]);

    const walkFields = (
      fields: any[] | undefined,
      prefix: string,
      isUploadCol: boolean,
      isTopLevel: boolean,
      issues: string[],
    ) => {
      for (const f of fields || []) {
        if (!f || typeof f !== 'object') continue;
        if (f.type === 'ui') continue;

        if (f.type === 'tabs') {
          for (const t of f.tabs || []) {
            const tabPath = t.name ? (prefix ? `${prefix}.${t.name}` : t.name) : prefix;
            if (!hasArOrFn(t.label)) issues.push(`${tabPath || '[tab]'} [tab.label]`);
            if (t.description && isNonEmptyStr(t.description)) issues.push(`${tabPath || '[tab]'} [tab.desc]`);
            walkFields(t.fields, tabPath, isUploadCol, isTopLevel && !t.name, issues);
          }
          continue;
        }
        if (f.type === 'row') {
          walkFields(f.fields, prefix, isUploadCol, isTopLevel, issues);
          continue;
        }
        if (f.type === 'collapsible') {
          if (!hasArOrFn(f.label)) issues.push(`${prefix || '[collapsible]'} [collapsible.label]`);
          walkFields(f.fields, prefix, isUploadCol, isTopLevel, issues);
          continue;
        }

        const fname = f.name as string | undefined;
        if (!fname) {
          if (Array.isArray(f.fields)) walkFields(f.fields, prefix, isUploadCol, false, issues);
          continue;
        }
        if (f.admin?.hidden === true) continue;
        if (fname === 'id' || fname === 'blockName' || /^_.*_order$/.test(fname)) continue;
        if (isTopLevel && sysTopFields.has(fname)) continue;
        if (isTopLevel && isUploadCol && uploadTopFields.has(fname)) continue;

        const fieldPath = prefix ? `${prefix}.${fname}` : fname;
        if (!hasArOrFn(f.label) && f.label !== false) {
          issues.push(`${fieldPath} [label=${isNonEmptyStr(f.label) ? f.label : 'MISSING'}]`);
        }
        if (f.admin?.description && isNonEmptyStr(f.admin.description)) {
          issues.push(`${fieldPath} [desc]`);
        }
        if (f.admin?.placeholder && isNonEmptyStr(f.admin.placeholder)) {
          issues.push(`${fieldPath} [placeholder]`);
        }
        if (Array.isArray(f.options)) {
          const badOpts = f.options.filter((o: any) => typeof o === 'string' || !hasArOrFn(o?.label));
          if (badOpts.length > 0) issues.push(`${fieldPath} [options:${badOpts.length}/${f.options.length}]`);
        }
        if (f.type === 'array' && f.labels && (!hasArOrFn(f.labels.singular) || !hasArOrFn(f.labels.plural))) {
          issues.push(`${fieldPath} [array.labels]`);
        }
        if (f.type === 'blocks' && Array.isArray(f.blocks)) {
          for (const b of f.blocks) {
            const blockPath = `${fieldPath}[block:${b.slug}]`;
            if (!hasArOrFn(b.labels?.singular) || !hasArOrFn(b.labels?.plural)) {
              issues.push(`${blockPath} [block.labels]`);
            }
            walkFields(b.fields, blockPath, false, false, issues);
          }
        }
        if (Array.isArray(f.fields)) walkFields(f.fields, fieldPath, false, false, issues);
      }
    };

    const appCollections = resolvedConfig.collections.filter((c) => !payloadInternalCollections.has(c.slug));
    expect(appCollections).toHaveLength(28);
    expect(resolvedConfig.globals).toHaveLength(4);

    const issues: string[] = [];
    for (const col of appCollections) {
      if (!hasArOrFn(col.labels?.singular)) issues.push(`${col.slug}.$col [singular]`);
      if (!hasArOrFn(col.labels?.plural)) issues.push(`${col.slug}.$col [plural]`);
      if (col.admin?.description && isNonEmptyStr(col.admin.description)) issues.push(`${col.slug}.$col [desc]`);
      const colIssues: string[] = [];
      walkFields(col.fields, '', Boolean(col.upload), true, colIssues);
      for (const ci of colIssues) issues.push(`${col.slug}.${ci}`);
    }
    for (const glob of resolvedConfig.globals) {
      if (!hasArOrFn(glob.label)) issues.push(`global:${glob.slug} [label]`);
      if (glob.admin?.description && isNonEmptyStr(glob.admin.description)) issues.push(`global:${glob.slug} [desc]`);
      const globIssues: string[] = [];
      walkFields(glob.fields, '', false, true, globIssues);
      for (const gi of globIssues) issues.push(`global:${glob.slug}.${gi}`);
    }

    expect(issues).toEqual([]);
  });

  it('enforces unified clean admin routes, importMap sync, and collection redirect guards', () => {
    const rootDir = process.cwd();
    const adminFiles = [
      path.join(rootDir, 'src', 'payload.config.ts'),
      ...walkTsxFiles(path.join(rootDir, 'src', 'modules', 'admin')),
    ];
    for (const file of adminFiles) {
      const source = fs.readFileSync(file, 'utf8');
      for (const legacySegment of ['/ops-orders', '/ops-service-jobs', '/ops-products', '/ops-finance']) {
        expect(source, `Legacy route ${legacySegment} found in ${file}`).not.toContain(legacySegment);
      }
    }

    const importMapSource = fs.readFileSync(
      path.join(rootDir, 'src', 'app', '(payload)', 'admin', 'importMap.js'),
      'utf8'
    );
    expect(importMapSource).toContain(
      '@/modules/admin/views/OrdersCollectionRedirect#OrdersCollectionListRedirect'
    );
    expect(importMapSource).toContain(
      '@/modules/admin/views/OrdersCollectionRedirect#OrdersCollectionEditRedirect'
    );
    expect(importMapSource).toContain(
      '@/modules/admin/views/ProductsCollectionRedirect#ProductsCollectionListRedirect'
    );
    expect(importMapSource).toContain(
      '@/modules/admin/views/FulfillmentJobsCollectionRedirect#FulfillmentJobsCollectionListRedirect'
    );
    expect(importMapSource).toContain(
      '@/modules/admin/views/FulfillmentJobsCollectionRedirect#FulfillmentJobsCollectionEditRedirect'
    );
    expect(importMapSource).toContain(
      '@/modules/admin/views/PhysicalJobsOpsView#PhysicalJobsOpsView'
    );
    expect(importMapSource).toContain(
      '@/modules/admin/views/FinanceCollectionsRedirect#BankTransfersCollectionRedirect'
    );
    expect(importMapSource).toContain(
      '@/modules/admin/views/FinanceCollectionsRedirect#CourierRemittancesCollectionRedirect'
    );
    expect(importMapSource).toContain(
      '@/modules/admin/views/ServiceBriefsCollectionRedirect#ServiceBriefsCollectionRedirect'
    );
    expect(importMapSource).not.toContain('CodQueues');
    expect(importMapSource).not.toContain('OrderLifecycleControls');
    expect(importMapSource).not.toContain('CodOrderControls');

    // super_admin ?raw=1 emergency escape hatch
    expect(
      OrdersCollectionListRedirect({ user: { roles: ['super_admin'] }, searchParams: { raw: '1' } })
    ).toBeNull();
    expect(
      OrdersCollectionEditRedirect({
        user: { roles: ['super_admin'] },
        id: 42,
        searchParams: { raw: '1' },
      })
    ).toBeNull();
    expect(
      ProductsCollectionListRedirect({ user: { roles: ['super_admin'] }, searchParams: { raw: '1' } })
    ).toBeNull();

    const expectRedirect = (fn: () => unknown, targetPath: string) => {
      let caught: any;
      try {
        fn();
      } catch (err) {
        caught = err;
      }
      expect(caught).toBeDefined();
      expect(String(caught?.digest ?? '')).toContain(`NEXT_REDIRECT;replace;${targetPath};`);
    };

    expectRedirect(
      () => OrdersCollectionListRedirect({ user: { roles: ['operations'] }, searchParams: { raw: '1' } }),
      '/admin/orders'
    );
    expectRedirect(
      () => OrdersCollectionEditRedirect({ user: { roles: ['operations'] }, id: 42, searchParams: {} }),
      '/admin/orders?orderId=42'
    );
    expectRedirect(
      () => OrdersCollectionListRedirect({ user: { roles: ['super_admin'] }, searchParams: {} }),
      '/admin/orders'
    );
    expectRedirect(
      () => ProductsCollectionListRedirect({ user: { roles: ['catalog_manager'] }, searchParams: { raw: '1' } }),
      '/admin/products'
    );
    expect(
      FulfillmentJobsCollectionListRedirect({ user: { roles: ['super_admin'] }, searchParams: { raw: '1' } })
    ).toBeNull();
    expect(
      FulfillmentJobsCollectionEditRedirect({ user: { roles: ['super_admin'] }, searchParams: { raw: '1' } })
    ).toBeNull();
    expectRedirect(
      () => FulfillmentJobsCollectionListRedirect({ user: { roles: ['operations'] }, searchParams: { raw: '1' } }),
      '/admin/fulfillment-jobs'
    );
    expectRedirect(
      () => FulfillmentJobsCollectionListRedirect({ user: { roles: ['creative_director'] }, searchParams: {} }),
      '/admin/service-jobs'
    );
    expect(
      BankTransfersCollectionRedirect({ user: { roles: ['super_admin'] }, searchParams: { raw: '1' } })
    ).toBeNull();
    expect(
      CourierRemittancesCollectionRedirect({
        user: { roles: ['super_admin'] },
        searchParams: { raw: '1' },
      })
    ).toBeNull();
    expectRedirect(
      () => BankTransfersCollectionRedirect({ user: { roles: ['finance'] }, searchParams: { raw: '1' } }),
      '/admin/finance?section=bank'
    );
    expectRedirect(
      () => CourierRemittancesCollectionRedirect({ user: { roles: ['finance'] }, searchParams: {} }),
      '/admin/finance?section=cod'
    );
    expect(
      ServiceBriefsCollectionRedirect({ user: { roles: ['super_admin'] }, searchParams: { raw: '1' } })
    ).toBeNull();
    expectRedirect(
      () =>
        ServiceBriefsCollectionRedirect({
          user: { roles: ['creative_director'] },
          searchParams: { raw: '1' },
        }),
      '/admin/service-jobs'
    );
    expectRedirect(
      () => ServiceBriefsCollectionRedirect({ user: { roles: ['super_admin'] }, searchParams: {} }),
      '/admin/service-jobs'
    );

    const navAndDashTargets = [
      path.join(rootDir, 'src', 'modules', 'admin', 'config', 'navigation.ts'),
      path.join(rootDir, 'src', 'modules', 'admin', 'views', 'DashboardView.tsx'),
    ];
    for (const filePath of navAndDashTargets) {
      const source = fs.readFileSync(filePath, 'utf8');
      expect(source, `Raw /collections/fulfillment-jobs found in ${filePath}`).not.toContain(
        '/collections/fulfillment-jobs'
      );
    }
  });

  it('enforces Phase 5 physical-track RBAC and nextStatuses on /admin/fulfillment-jobs', async () => {
    const db = payload.db as unknown as PostgresAdapter;
    const tag = `phys-job-${Date.now()}`;
    let createdOrderId: number | null = null;
    const createdJobIds: number[] = [];

    try {
      const orderRes = await db.drizzle.execute(sql`
        INSERT INTO orders (order_number, amount, currency, order_status, payment_status, payment_method, fulfillment_status, delivery_method, created_at, updated_at)
        VALUES (${`${tag}-ord`}, 1800, 'EGP', 'confirmed', 'paid', 'bank_transfer', 'unfulfilled', 'shipping', NOW(), NOW())
        RETURNING id
      `);
      createdOrderId = Number(orderRes.rows[0].id);

      const job1 = await db.drizzle.execute(sql`
        INSERT INTO fulfillment_jobs (order_id, line_index, track, status, customized, product_title, quantity, created_at, updated_at)
        VALUES (${createdOrderId}, 0, 'physical', 'queued', false, ${`${tag}-Standard-Mug`}, 20, NOW(), NOW())
        RETURNING id
      `);
      createdJobIds.push(Number(job1.rows[0].id));

      const job2 = await db.drizzle.execute(sql`
        INSERT INTO fulfillment_jobs (order_id, line_index, track, status, customized, product_title, quantity, created_at, updated_at)
        VALUES (${createdOrderId}, 1, 'physical', 'pending_artwork_approval', true, ${`${tag}-Custom-Box`}, 50, NOW(), NOW())
        RETURNING id
      `);
      createdJobIds.push(Number(job2.rows[0].id));

      for (const deniedRole of ['creative_director', 'finance', 'customer'] as const) {
        const denied = await queryPhysicalJobsOpsPage({
          payload,
          user: { id: 999995, roles: [deniedRole] },
          searchParams: {},
        });
        expect(denied.forbidden).toBe(true);
      }

      const opsPage = await queryPhysicalJobsOpsPage({
        payload,
        user: { id: 999996, roles: ['operations'] },
        searchParams: { search: tag },
      });
      expect(opsPage.forbidden).toBe(false);
      expect(opsPage.docs).toHaveLength(2);

      const queuedRow = opsPage.docs.find((d) => d.status === 'queued');
      const proofRow = opsPage.docs.find((d) => d.status === 'pending_artwork_approval');
      expect(queuedRow?.nextStatuses).toEqual(['in_printing']);
      expect(queuedRow?.orderNumber).toBe(`${tag}-ord`);
      expect(proofRow?.nextStatuses).toEqual([]);
    } finally {
      if (createdJobIds.length > 0) {
        await db.drizzle.execute(
          sql.raw(`DELETE FROM fulfillment_jobs WHERE id IN (${createdJobIds.join(',')})`)
        );
      }
      if (createdOrderId !== null) {
        await db.drizzle.execute(sql.raw(`DELETE FROM orders WHERE id = ${createdOrderId}`));
      }
    }
  });
});
