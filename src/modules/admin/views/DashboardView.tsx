import type { AdminViewServerProps } from 'payload';
import Link from 'next/link';
import React from 'react';
import { hasRole } from '@/modules/identity/access/roles';
import { InventoryControls } from '@/modules/inventory/admin/InventoryControls';
import { AdminIcon } from '../components/AdminIcon';
import { AdminStepNav } from '../components/AdminStepNav';
import {
  AdminPageHeader,
  DataTable,
  KpiCard,
  QuickActionTile,
  SectionCard,
  StatusBadge,
  type DataTableColumn,
} from '../components/ui';
import {
  CAN_READ_CUSTOMERS_ROLES,
  CAN_READ_FINANCE_METRICS_ROLES,
  CAN_READ_INQUIRIES_ROLES,
  CAN_READ_INVENTORY_ROLES,
  CAN_READ_ORDERS_ROLES,
  CAN_READ_POSTS_ROLES,
  CAN_READ_PRODUCTS_ROLES,
} from '../config/navigation';
import {
  formatArabicDate,
  formatEgpCurrency,
  formatFulfillmentStatusAr,
  formatOrderStatusAr,
  formatPaymentMethodAr,
  formatPaymentStatusAr,
} from '../lib/formatters';
import { getDashboardMetrics, type OrderSummaryRow } from '../services/dashboardMetrics';

function buildChartPolylinePoints(totals: number[]): string {
  if (totals.length === 0) return '16,96';
  const maxDaily = Math.max(...totals, 1);
  const stepX = totals.length > 1 ? 288 / (totals.length - 1) : 0;
  return totals
    .map((val, idx) => {
      const x = Math.round(16 + idx * stepX);
      const y = 96 - Math.round((val / maxDaily) * 76);
      return `${x},${y}`;
    })
    .join(' ');
}

/**
 * Custom Arabic RTL Dashboard homepage replacing Payload's DefaultDashboard.
 * Binds strictly to role-gated PostgreSQL metrics and restores InventoryControls.
 */
export async function DashboardView({ initPageResult }: AdminViewServerProps) {
  const {
    req: { payload, user },
  } = initPageResult;

  const metrics = await getDashboardMetrics({ payload, user });

  const canReadOrders = hasRole(user, CAN_READ_ORDERS_ROLES);
  const canReadFinance = hasRole(user, CAN_READ_FINANCE_METRICS_ROLES);
  const canReadInquiries = hasRole(user, CAN_READ_INQUIRIES_ROLES);
  const canReadInventory = hasRole(user, CAN_READ_INVENTORY_ROLES);
  const canReadProducts = hasRole(user, CAN_READ_PRODUCTS_ROLES);
  const canReadPosts = hasRole(user, CAN_READ_POSTS_ROLES);
  const canReadCustomers = hasRole(user, CAN_READ_CUSTOMERS_ROLES);
  const canReadFulfillment = hasRole(user, ['super_admin', 'operations', 'creative_director']);
  const canAccessMedia = hasRole(user, ['super_admin', 'marketer', 'catalog_manager', 'creative_director']);
  const canAccessPortfolio = hasRole(user, ['super_admin', 'marketer', 'creative_director']);

  const displayName =
    (user as any)?.name?.trim() || (user as any)?.email?.split('@')[0] || 'فريق الإدارة';
  const todayFormatted = new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date());

  const orderColumns: DataTableColumn<OrderSummaryRow>[] = [
    {
      key: 'id',
      header: 'رقم الطلب',
      render: (row) => (
        <Link href={`/admin/collections/orders/${row.id}`} className="mwheba-adm-order-link">
          {row.orderNumber}
        </Link>
      ),
    },
    {
      key: 'customer',
      header: 'العميل',
      render: (row) => row.customerName,
    },
    {
      key: 'paymentMethod',
      header: 'طريقة الدفع',
      render: (row) => formatPaymentMethodAr(row.paymentMethod),
    },
    {
      key: 'orderStatus',
      header: 'حالة الطلب',
      render: (row) => {
        const badge = formatOrderStatusAr(row.orderStatus);
        return <StatusBadge label={badge.label} tone={badge.tone} />;
      },
    },
    {
      key: 'paymentStatus',
      header: 'حالة الدفع',
      render: (row) => {
        const badge = formatPaymentStatusAr(row.paymentStatus);
        return <StatusBadge label={badge.label} tone={badge.tone} />;
      },
    },
    {
      key: 'fulfillmentStatus',
      header: 'التنفيذ',
      render: (row) => {
        const badge = formatFulfillmentStatusAr(row.fulfillmentStatus);
        return <StatusBadge label={badge.label} tone={badge.tone} />;
      },
    },
    {
      key: 'amount',
      header: 'المبلغ',
      render: (row) => formatEgpCurrency(row.amount),
    },
    {
      key: 'createdAt',
      header: 'التاريخ',
      render: (row) => formatArabicDate(row.createdAt),
    },
  ];

  const confirmed = metrics.confirmedOrders;
  const collections = metrics.recordedCollections;
  const dailyTotals = confirmed && !confirmed.unavailable ? confirmed.dailySeries30d.map((d) => d.totalEgp) : [];
  const svgPoints = buildChartPolylinePoints(dailyTotals);

  const countLabel = (val: number | null | undefined) => (val == null ? 'غير متاح' : val);

  return (
    <div className="mwheba-adm-page mwheba-adm-page--dashboard">
      <AdminStepNav label="الرئيسية" />
      <AdminPageHeader
        title={`مرحباً بعودتك، ${displayName}`}
        subtitle="إليك نظرة شاملة على أداء متجرك وموقعك اليوم."
        rightSlot={<span className="mwheba-adm-page-header__date">{todayFormatted}</span>}
      />

      <div className="mwheba-adm-kpi-grid">
        {canReadOrders ? (
          <KpiCard
            title="قيمة الطلبات المؤكدة (30 يوم)"
            value={confirmed && !confirmed.unavailable ? formatEgpCurrency(confirmed.totalValueEgp) : 'غير متاح'}
            subtitle={
              confirmed && !confirmed.unavailable
                ? `${confirmed.totalCount} طلب مؤكد (مستبعد الملغي والمرتجع والمسترد)`
                : 'تعذر تحميل بيانات الطلبات'
            }
            icon={<AdminIcon name="orders" size={18} />}
            href="/admin/ops-orders"
          />
        ) : null}

        {canReadFinance ? (
          <KpiCard
            title="أحداث التحصيل والتوريد المسجّلة"
            value={collections && !collections.unavailable ? formatEgpCurrency(collections.totalEgp) : 'غير متاح'}
            subtitle="قبل تسويات الاسترداد (آخر 30 يوم)"
            icon={<AdminIcon name="bank" size={18} />}
            href="/admin/ops-finance?section=bank"
          />
        ) : null}

        {canReadCustomers ? (
          <KpiCard
            title="العملاء"
            value={countLabel(metrics.customersCount)}
            subtitle="حسابات العملاء المسجلين"
            icon={<AdminIcon name="users" size={18} />}
            href="/admin/collections/users"
          />
        ) : null}

        {canReadProducts ? (
          <KpiCard
            title="المنتجات"
            value={countLabel(metrics.productsCount)}
            subtitle="إجمالي منتجات الكتالوج"
            icon={<AdminIcon name="products" size={18} />}
            href="/admin/ops-products"
          />
        ) : null}

        {canReadPosts ? (
          <KpiCard
            title="المقالات"
            value={countLabel(metrics.postsCount)}
            subtitle="مقالات المدونة"
            icon={<AdminIcon name="posts" size={18} />}
            href="/admin/collections/blog-posts"
          />
        ) : null}
      </div>

      {canReadFinance && collections && !collections.unavailable && collections.incompleteBankTransferCount > 0 ? (
        <div className="mwheba-adm-notice-warn" role="status">
          {`تنبيه مالي: يوجد ${collections.incompleteBankTransferCount} تحويل بنكي معتمد بدون مبلغ مؤكد (confirmedAmount) — لم يتم احتسابه تلقائياً، يرجى استكماله.`}
        </div>
      ) : null}

      <div className="mwheba-adm-main-grid">
        <div className="mwheba-adm-col-stack">
          {canReadOrders ? (
            <>
              <div className="mwheba-adm-two-col">
                <SectionCard
                  title="قيمة الطلبات المؤكدة (آخر 30 يوم)"
                  subtitle="تجميع يومي بالجنيه المصري"
                  icon={<AdminIcon name="orders" size={16} />}
                >
                  {confirmed && !confirmed.unavailable ? (
                    <svg viewBox="0 0 320 110" width="100%" height="120" aria-label="مخطط الطلبات المؤكدة">
                      <line x1="16" y1="96" x2="304" y2="96" className="mwheba-adm-chart-axis" />
                      <line x1="16" y1="58" x2="304" y2="58" className="mwheba-adm-chart-grid" />
                      <line x1="16" y1="20" x2="304" y2="20" className="mwheba-adm-chart-grid" />
                      <polyline className="mwheba-adm-chart-line" points={svgPoints} />
                    </svg>
                  ) : (
                    <p className="mwheba-adm-item-row__meta">بيانات المخطط غير متاحة حالياً.</p>
                  )}
                </SectionCard>

                <SectionCard
                  title="توزيع حالات الطلبات (30 يوم)"
                  subtitle="ملخص حالات الطلبات"
                  icon={<AdminIcon name="fulfillment" size={16} />}
                >
                  {confirmed && !confirmed.unavailable ? (
                    <ul className="mwheba-adm-item-list">
                      {(['confirmed', 'processing', 'completed', 'pending', 'cancelled'] as const).map((key) => {
                        const badge = formatOrderStatusAr(key);
                        const count = confirmed.statusBreakdown[key] ?? 0;
                        return (
                          <li key={key} className="mwheba-adm-item-row">
                            <span className="mwheba-adm-item-row__title">{badge.label}</span>
                            <StatusBadge label={`${count} طلب`} tone={badge.tone} />
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="mwheba-adm-item-row__meta">بيانات التوزيع غير متاحة حالياً.</p>
                  )}
                </SectionCard>
              </div>

              <SectionCard
                title="أحدث الطلبات"
                icon={<AdminIcon name="orders" size={16} />}
                noPadding
                footerLink={{ label: 'عرض جميع الطلبات', href: '/admin/ops-orders' }}
              >
                {metrics.recentOrders && !metrics.recentOrders.unavailable ? (
                  <DataTable
                    columns={orderColumns}
                    rows={metrics.recentOrders.items}
                    getRowKey={(row) => row.id}
                    emptyMessage="لا توجد طلبات مسجلة حتى الآن."
                  />
                ) : (
                  <div className="mwheba-adm-table-empty">تعذر تحميل أحدث الطلبات حالياً.</div>
                )}
              </SectionCard>
            </>
          ) : null}

          {canReadInventory ? (
            <SectionCard
              title="إدارة المخزون السريعة (D-018)"
              subtitle="الاستعلام عن رصيد الـ SKU وتسجيل الحركات المعتمدة"
              icon={<AdminIcon name="products" size={16} />}
            >
              <InventoryControls />
            </SectionCard>
          ) : null}
        </div>

        <div className="mwheba-adm-col-stack">
          {canReadPosts || canAccessMedia || canAccessPortfolio ? (
            <SectionCard
              title="إدارة الموقع والمحتوى"
              subtitle="وصول سريع لأهم أدوات المحتوى"
              icon={<AdminIcon name="pages" size={16} />}
            >
              <div className="mwheba-adm-quick-grid">
                {canReadPosts ? (
                  <QuickActionTile
                    label="إضافة صفحة"
                    href="/admin/collections/pages/create"
                    icon={<AdminIcon name="pages" size={18} />}
                  />
                ) : null}
                {canAccessMedia ? (
                  <QuickActionTile
                    label="مكتبة الوسائط"
                    href="/admin/collections/media"
                    icon={<AdminIcon name="media" size={18} />}
                  />
                ) : null}
                {canReadPosts ? (
                  <QuickActionTile
                    label="إضافة مقال"
                    href="/admin/collections/blog-posts/create"
                    icon={<AdminIcon name="posts" size={18} />}
                  />
                ) : null}
                {canAccessPortfolio ? (
                  <QuickActionTile
                    label="معرض الأعمال"
                    href="/admin/collections/portfolio-projects"
                    icon={<AdminIcon name="portfolio" size={18} />}
                  />
                ) : null}
              </div>
            </SectionCard>
          ) : null}

          {canReadFinance || canReadFulfillment ? (
            <SectionCard
              title="متابعة المالية والتنفيذ"
              icon={<AdminIcon name="bank" size={16} />}
              footerLink={
                canReadFinance
                  ? { label: 'مراجعة التحويلات البنكية', href: '/admin/ops-finance?section=bank' }
                  : {
                      label: 'عرض مهام التنفيذ',
                      href: hasRole(user, ['super_admin', 'creative_director'])
                        ? '/admin/ops-service-jobs'
                        : '/admin/collections/fulfillment-jobs',
                    }
              }
            >
              <ul className="mwheba-adm-item-list">
                {canReadFinance ? (
                  <li className="mwheba-adm-item-row">
                    <div>
                      <p className="mwheba-adm-item-row__title">تحويلات بنكية معلقة</p>
                      <p className="mwheba-adm-item-row__meta">بانتظار مراجعة القسم المالي</p>
                    </div>
                    {metrics.pendingBankTransfersCount == null ? (
                      <StatusBadge label="غير متاح" tone="neutral" />
                    ) : (
                      <StatusBadge
                        label={`${metrics.pendingBankTransfersCount} معلق`}
                        tone={metrics.pendingBankTransfersCount > 0 ? 'warning' : 'success'}
                      />
                    )}
                  </li>
                ) : null}
                {canReadFulfillment ? (
                  <li className="mwheba-adm-item-row">
                    <div>
                      <p className="mwheba-adm-item-row__title">مهام التنفيذ الجارية</p>
                      <p className="mwheba-adm-item-row__meta">متابعة الطباعة والخدمات</p>
                    </div>
                    <Link
                      href={
                        hasRole(user, ['super_admin', 'creative_director']) && !hasRole(user, ['operations'])
                          ? '/admin/ops-service-jobs'
                          : '/admin/collections/fulfillment-jobs'
                      }
                      className="mwheba-adm-btn mwheba-adm-btn--secondary"
                    >
                      فتح
                    </Link>
                  </li>
                ) : null}
              </ul>
            </SectionCard>
          ) : null}

          {canReadInquiries ? (
            <SectionCard
              title="أحدث الاستفسارات"
              icon={<AdminIcon name="inquiries" size={16} />}
              footerLink={{ label: 'عرض كل الاستفسارات', href: '/admin/collections/inquiries' }}
            >
              {metrics.recentInquiries?.unavailable ? (
                <p className="mwheba-adm-item-row__meta">تعذر تحميل الاستفسارات حالياً.</p>
              ) : !metrics.recentInquiries || metrics.recentInquiries.items.length === 0 ? (
                <p className="mwheba-adm-item-row__meta">لا توجد استفسارات حديثة.</p>
              ) : (
                <ul className="mwheba-adm-item-list">
                  {metrics.recentInquiries.items.map((inq) => (
                    <li key={inq.id} className="mwheba-adm-item-row">
                      <div>
                        <p className="mwheba-adm-item-row__title">{inq.label}</p>
                        <p className="mwheba-adm-item-row__meta">{formatArabicDate(inq.createdAt)}</p>
                      </div>
                      <Link
                        href={`/admin/collections/inquiries/${inq.id}`}
                        className="mwheba-adm-btn mwheba-adm-btn--secondary"
                      >
                        عرض
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </SectionCard>
          ) : null}
        </div>
      </div>
    </div>
  );
}
