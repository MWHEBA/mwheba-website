import type { AdminViewServerProps } from 'payload';
import Link from 'next/link';
import React from 'react';
import { AdminIcon } from '../components/AdminIcon';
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
  formatArabicDate,
  formatEgpCurrency,
  formatOrderStatusAr,
  formatPaymentMethodAr,
} from '../lib/formatters';

interface OrderSummaryRow {
  id: number | string;
  customerName: string;
  paymentMethod: string;
  status: string;
  amount: number;
  createdAt: string;
}

async function safeCount(fn: () => Promise<{ totalDocs: number }>): Promise<number | null> {
  try {
    const res = await fn();
    return res.totalDocs;
  } catch {
    return null;
  }
}

async function safeFind<T>(fn: () => Promise<{ docs: T[] }>): Promise<T[]> {
  try {
    const res = await fn();
    return res.docs;
  } catch {
    return [];
  }
}

/**
 * Custom Arabic RTL Dashboard homepage replacing Payload's DefaultDashboard.
 * Uses real PostgreSQL data via Payload Local API with role-scoped access.
 */
export async function DashboardView({ initPageResult }: AdminViewServerProps) {
  const {
    req: { payload, user },
  } = initPageResult;

  const accessOpts = { overrideAccess: false, user } as const;

  const [ordersDocs, productsCount, customersCount, postsCount, pendingTransfersCount, inquiriesDocs] =
    await Promise.all([
      safeFind(() =>
        payload.find({
          collection: 'orders',
          limit: 50,
          sort: '-createdAt',
          depth: 1,
          ...accessOpts,
        })
      ),
      safeCount(() =>
        payload.count({
          collection: 'products',
          ...accessOpts,
        })
      ),
      safeCount(() =>
        payload.count({
          collection: 'users',
          where: { roles: { equals: 'customer' } },
          ...accessOpts,
        })
      ),
      safeCount(() =>
        payload.count({
          collection: 'blog-posts',
          ...accessOpts,
        })
      ),
      safeCount(() =>
        payload.count({
          collection: 'bank-transfers',
          where: { status: { equals: 'pending' } },
          ...accessOpts,
        })
      ),
      safeFind(() =>
        payload.find({
          collection: 'inquiries',
          limit: 4,
          sort: '-createdAt',
          ...accessOpts,
        })
      ),
    ]);

  const totalRevenueEgp = ordersDocs.reduce((acc, doc: any) => {
    if (doc.status === 'cancelled' || doc.status === 'refunded') return acc;
    return acc + (typeof doc.amount === 'number' ? doc.amount / 100 : 0);
  }, 0);

  const recentOrders: OrderSummaryRow[] = ordersDocs.slice(0, 6).map((doc: any) => {
    const customerObj = typeof doc.customer === 'object' && doc.customer ? doc.customer : null;
    const customerName =
      customerObj?.name || customerObj?.email || doc.customerEmail || 'عميل زائر';
    return {
      id: doc.id,
      customerName,
      paymentMethod: formatPaymentMethodAr(doc.paymentMethod),
      status: doc.status || 'processing',
      amount: typeof doc.amount === 'number' ? doc.amount / 100 : 0,
      createdAt: doc.createdAt,
    };
  });

  const statusCounts = ordersDocs.reduce(
    (acc, doc: any) => {
      const key = doc.status || 'processing';
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );

  const completedCount = statusCounts.completed || 0;
  const processingCount = statusCounts.processing || 0;
  const cancelledCount = statusCounts.cancelled || 0;
  const totalOrdersCount = ordersDocs.length;

  const displayName =
    (user as any)?.name?.trim() || (user as any)?.email?.split('@')[0] || 'مدير النظام';
  const todayFormatted = new Intl.DateTimeFormat('ar-EG', {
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
        <Link
          href={`/admin/collections/orders/${row.id}`}
          style={{ color: 'var(--adm-brand-primary)', fontWeight: 700, textDecoration: 'none' }}
        >
          #{row.id}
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
      render: (row) => row.paymentMethod,
    },
    {
      key: 'status',
      header: 'الحالة',
      render: (row) => {
        const badge = formatOrderStatusAr(row.status);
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

  // Build simple 7-bucket SVG polyline points for sales visual
  const dailyTotals = Array.from({ length: 7 }, (_, idx) => {
    const target = new Date();
    target.setDate(target.getDate() - (6 - idx));
    const dayKey = target.toISOString().slice(0, 10);
    return ordersDocs.reduce((sum, doc: any) => {
      if (!doc.createdAt || !String(doc.createdAt).startsWith(dayKey)) return sum;
      if (doc.status === 'cancelled' || doc.status === 'refunded') return sum;
      return sum + (typeof doc.amount === 'number' ? doc.amount / 100 : 0);
    }, 0);
  });
  const maxDaily = Math.max(...dailyTotals, 1);
  const svgPoints = dailyTotals
    .map((val, idx) => {
      const x = 16 + idx * 48;
      const y = 96 - Math.round((val / maxDaily) * 76);
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <div className="mwheba-adm-page">
      <AdminPageHeader
        title={`مرحباً بعودتك، ${displayName}`}
        subtitle="إليك نظرة شاملة على أداء متجرك وموقعك اليوم."
        rightSlot={<span className="mwheba-adm-page-header__date">{todayFormatted}</span>}
      />

      <div className="mwheba-adm-kpi-grid">
        <KpiCard
          title="إجمالي المبيعات (آخر 50 طلب)"
          value={formatEgpCurrency(totalRevenueEgp)}
          subtitle="بالجنيه المصري"
          icon={<AdminIcon name="bank" size={18} />}
          href="/admin/collections/orders"
        />
        <KpiCard
          title="الطلبات المسجلة"
          value={totalOrdersCount}
          subtitle={`${processingCount} قيد التجهيز`}
          icon={<AdminIcon name="orders" size={18} />}
          href="/admin/collections/orders"
        />
        <KpiCard
          title="العملاء"
          value={customersCount ?? '—'}
          subtitle="حسابات العملاء المسجلين"
          icon={<AdminIcon name="users" size={18} />}
          href="/admin/collections/users"
        />
        <KpiCard
          title="المنتجات"
          value={productsCount ?? '—'}
          subtitle="إجمالي منتجات الكتالوج"
          icon={<AdminIcon name="products" size={18} />}
          href="/admin/collections/products"
        />
        <KpiCard
          title="المقالات"
          value={postsCount ?? '—'}
          subtitle="مقالات المدونة"
          icon={<AdminIcon name="posts" size={18} />}
          href="/admin/collections/blog-posts"
        />
      </div>

      <div className="mwheba-adm-main-grid">
        <div className="mwheba-adm-col-stack">
          <div className="mwheba-adm-two-col">
            <SectionCard
              title="تحليل المبيعات (آخر 7 أيام)"
              subtitle="ملخص المبيعات اليومية بالجنيه المصري"
              icon={<AdminIcon name="orders" size={16} />}
            >
              <svg viewBox="0 0 320 110" width="100%" height="120" aria-label="مخطط المبيعات">
                <line x1="16" y1="96" x2="304" y2="96" stroke="#e2e8f0" strokeWidth="1" />
                <line x1="16" y1="58" x2="304" y2="58" stroke="#f1f5f9" strokeWidth="1" />
                <line x1="16" y1="20" x2="304" y2="20" stroke="#f1f5f9" strokeWidth="1" />
                <polyline
                  fill="none"
                  stroke="#01578a"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={svgPoints}
                />
              </svg>
            </SectionCard>

            <SectionCard
              title="توزيع حالات الطلبات"
              subtitle="نسبة الإنجاز من الطلبات الحالية"
              icon={<AdminIcon name="fulfillment" size={16} />}
            >
              <ul className="mwheba-adm-item-list">
                <li className="mwheba-adm-item-row">
                  <span className="mwheba-adm-item-row__title">مكتمل</span>
                  <StatusBadge label={`${completedCount} طلب`} tone="success" />
                </li>
                <li className="mwheba-adm-item-row">
                  <span className="mwheba-adm-item-row__title">قيد التجهيز</span>
                  <StatusBadge label={`${processingCount} طلب`} tone="info" />
                </li>
                <li className="mwheba-adm-item-row">
                  <span className="mwheba-adm-item-row__title">ملغي</span>
                  <StatusBadge label={`${cancelledCount} طلب`} tone="error" />
                </li>
              </ul>
            </SectionCard>
          </div>

          <SectionCard
            title="أحدث الطلبات"
            icon={<AdminIcon name="orders" size={16} />}
            noPadding
            footerLink={{ label: 'عرض جميع الطلبات', href: '/admin/collections/orders' }}
          >
            <DataTable
              columns={orderColumns}
              rows={recentOrders}
              getRowKey={(row) => row.id}
              emptyMessage="لا توجد طلبات مسجلة حتى الآن."
            />
          </SectionCard>
        </div>

        <div className="mwheba-adm-col-stack">
          <SectionCard
            title="إدارة الموقع والمحتوى"
            subtitle="وصول سريع لأهم أدوات المحتوى"
            icon={<AdminIcon name="pages" size={16} />}
          >
            <div className="mwheba-adm-quick-grid">
              <QuickActionTile
                label="إضافة صفحة"
                href="/admin/collections/pages/create"
                icon={<AdminIcon name="pages" size={18} />}
              />
              <QuickActionTile
                label="مكتبة الوسائط"
                href="/admin/collections/media"
                icon={<AdminIcon name="media" size={18} />}
              />
              <QuickActionTile
                label="إضافة مقال"
                href="/admin/collections/blog-posts/create"
                icon={<AdminIcon name="posts" size={18} />}
              />
              <QuickActionTile
                label="معرض الأعمال"
                href="/admin/collections/portfolio-projects"
                icon={<AdminIcon name="portfolio" size={18} />}
              />
            </div>
          </SectionCard>

          <SectionCard
            title="متابعة المالية والتنفيذ"
            icon={<AdminIcon name="bank" size={16} />}
            footerLink={{ label: 'مراجعة التحويلات البنكية', href: '/admin/collections/bank-transfers' }}
          >
            <ul className="mwheba-adm-item-list">
              <li className="mwheba-adm-item-row">
                <div>
                  <p className="mwheba-adm-item-row__title">تحويلات بنكية معلقة</p>
                  <p className="mwheba-adm-item-row__meta">بانتظار مراجعة القسم المالي</p>
                </div>
                <StatusBadge
                  label={`${pendingTransfersCount ?? 0} معلق`}
                  tone={(pendingTransfersCount ?? 0) > 0 ? 'warning' : 'success'}
                />
              </li>
              <li className="mwheba-adm-item-row">
                <div>
                  <p className="mwheba-adm-item-row__title">مهام التنفيذ الجارية</p>
                  <p className="mwheba-adm-item-row__meta">متابعة الطباعة والخدمات</p>
                </div>
                <Link
                  href="/admin/collections/fulfillment-jobs"
                  className="mwheba-adm-btn mwheba-adm-btn--secondary"
                >
                  فتح
                </Link>
              </li>
            </ul>
          </SectionCard>

          <SectionCard
            title="أحدث الاستفسارات"
            icon={<AdminIcon name="inquiries" size={16} />}
            footerLink={{ label: 'عرض كل الاستفسارات', href: '/admin/collections/inquiries' }}
          >
            {inquiriesDocs.length === 0 ? (
              <p className="mwheba-adm-item-row__meta">لا توجد استفسارات حديثة.</p>
            ) : (
              <ul className="mwheba-adm-item-list">
                {inquiriesDocs.map((inq: any) => (
                  <li key={inq.id} className="mwheba-adm-item-row">
                    <div>
                      <p className="mwheba-adm-item-row__title">
                        {inq.name || inq.company || inq.email || `استفسار #${inq.id}`}
                      </p>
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
        </div>
      </div>
    </div>
  );
}
