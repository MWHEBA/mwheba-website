'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';
import { OrderLifecyclePanel } from '@/modules/orders/admin/OrderLifecycleControls';
import { CodOrderPanel } from '@/modules/payments/admin/CodOrderControls';
import { CodQueues } from '@/modules/payments/admin/CodQueues';
import {
  ActionDrawer,
  AdminPageHeader,
  DataTable,
  FilterBar,
  PaginationBar,
  SectionCard,
  StatusBadge,
  type DataTableColumn,
  type FilterField,
} from '../ui';
import {
  formatArabicDate,
  formatEgpCurrency,
  formatFulfillmentStatusAr,
  formatOrderStatusAr,
  formatPaymentMethodAr,
  formatPaymentStatusAr,
  formatProofStatusAr,
  formatRemittanceStatusAr,
} from '../../lib/formatters';
import type { OrdersOpsPageResult, OrdersOpsRow } from '../../services/ordersOps';

interface OrdersOpsClientProps {
  data: OrdersOpsPageResult;
  canLifecycle: boolean;
  canManageReturns: boolean;
  canPhysicalJobs: boolean;
}

const FILTER_FIELDS: FilterField[] = [
  {
    key: 'orderStatus',
    label: 'كل حالات الطلب',
    options: [
      { label: 'مؤكد', value: 'confirmed' },
      { label: 'قيد التجهيز', value: 'processing' },
      { label: 'مكتمل', value: 'completed' },
      { label: 'معلّق', value: 'pending' },
      { label: 'ملغي', value: 'cancelled' },
    ],
  },
  {
    key: 'paymentStatus',
    label: 'كل حالات الدفع',
    options: [
      { label: 'بانتظار الدفع', value: 'pending' },
      { label: 'غير مدفوع (COD)', value: 'unpaid' },
      { label: 'بانتظار المراجعة المالية', value: 'pending_verification' },
      { label: 'مدفوع', value: 'paid' },
      { label: 'مسترد', value: 'refunded' },
      { label: 'فشل الدفع', value: 'failed' },
    ],
  },
  {
    key: 'paymentMethod',
    label: 'كل طرق الدفع',
    options: [
      { label: 'الدفع عند الاستلام (COD)', value: 'cod' },
      { label: 'تحويل بنكي', value: 'bank_transfer' },
      { label: 'Paymob', value: 'paymob' },
    ],
  },
];

export function OrdersOpsClient({
  data,
  canLifecycle,
  canManageReturns,
  canPhysicalJobs,
}: OrdersOpsClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'orders' | 'cod_queue'>('orders');
  const [selectedOrder, setSelectedOrder] = useState<OrdersOpsRow | null>(null);
  const [artworkNotice, setArtworkNotice] = useState<string | null>(null);
  const [downloadingJobId, setDownloadingJobId] = useState<string | number | null>(null);

  function pushQuery(next: Record<string, string | number | undefined>) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(next)) {
      if (v !== undefined && String(v).trim() !== '') {
        qs.set(k, String(v));
      }
    }
    const query = qs.toString();
    router.push(query ? `/admin/ops-orders?${query}` : '/admin/ops-orders');
  }

  function handleApplyFilters(values: Record<string, string>) {
    pushQuery({
      ...values,
      page: 1,
    });
  }

  function handleResetFilters() {
    router.push('/admin/ops-orders');
  }

  function handlePageChange(nextPage: number) {
    pushQuery({
      search: data.filters.search,
      orderStatus: data.filters.orderStatus,
      paymentStatus: data.filters.paymentStatus,
      paymentMethod: data.filters.paymentMethod,
      page: nextPage,
    });
  }

  async function handleDownloadArtwork(jobId: string | number) {
    setDownloadingJobId(jobId);
    setArtworkNotice(null);
    try {
      const response = await fetch(`/api/fulfillment/jobs/${jobId}/artwork-link`, {
        method: 'POST',
      });
      const result = await response.json();
      if (!response.ok || !result?.url) {
        throw new Error(result?.error ?? 'تعذر إنشاء رابط تحميل ملف الطباعة.');
      }
      window.open(result.url, '_blank', 'noopener,noreferrer');
    } catch (error) {
      setArtworkNotice(error instanceof Error ? error.message : 'تعذر تحميل ملف الطباعة.');
    } finally {
      setDownloadingJobId(null);
    }
  }

  const columns: DataTableColumn<OrdersOpsRow>[] = [
    {
      key: 'orderNumber',
      header: 'رقم الطلب',
      render: (row) => (
        <button
          type="button"
          className="mwheba-adm-btn mwheba-adm-btn--secondary"
          onClick={() => {
            setArtworkNotice(null);
            setSelectedOrder(row);
          }}
        >
          {row.orderNumber}
        </button>
      ),
    },
    {
      key: 'customer',
      header: 'العميل / الشركة',
      render: (row) => (
        <div>
          <div className="mwheba-adm-item-row__title">{row.customerName}</div>
          <div className="mwheba-adm-item-row__meta">{row.companyName !== '—' ? row.companyName : row.customerEmail}</div>
        </div>
      ),
    },
    {
      key: 'paymentMethod',
      header: 'الدفع',
      render: (row) => formatPaymentMethodAr(row.paymentMethod),
    },
    {
      key: 'orderStatus',
      header: 'حالة الطلب',
      render: (row) => {
        const b = formatOrderStatusAr(row.orderStatus);
        return <StatusBadge label={b.label} tone={b.tone} />;
      },
    },
    {
      key: 'paymentStatus',
      header: 'حالة الدفع',
      render: (row) => {
        const b = formatPaymentStatusAr(row.paymentStatus);
        return <StatusBadge label={b.label} tone={b.tone} />;
      },
    },
    {
      key: 'fulfillmentStatus',
      header: 'التنفيذ',
      render: (row) => {
        const b = formatFulfillmentStatusAr(row.fulfillmentStatus);
        return <StatusBadge label={b.label} tone={b.tone} />;
      },
    },
    {
      key: 'proofStatus',
      header: 'البروفة',
      render: (row) => {
        const b = formatProofStatusAr(row.proofStatus);
        return <StatusBadge label={b.label} tone={b.tone} />;
      },
    },
    {
      key: 'amount',
      header: 'الإجمالي',
      render: (row) => formatEgpCurrency(row.amount),
    },
    {
      key: 'createdAt',
      header: 'التاريخ',
      render: (row) => formatArabicDate(row.createdAt),
    },
    {
      key: 'action',
      header: 'إجراء',
      render: (row) => (
        <button
          type="button"
          className="mwheba-adm-btn mwheba-adm-btn--primary"
          onClick={() => {
            setArtworkNotice(null);
            setSelectedOrder(row);
          }}
        >
          إدارة
        </button>
      ),
    },
  ];

  return (
    <div className="mwheba-adm-page">
      <AdminPageHeader
        title="إدارة الطلبات والأوردرات"
        subtitle="متابعة حالات الطلب، الدفع، التنفيذ المادي، وطابور الدفع عند الاستلام (COD)."
      />

      <div className="mwheba-adm-tabs" role="tablist" aria-label="تبويبات إدارة الطلبات">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'orders'}
          className={`mwheba-adm-tab${activeTab === 'orders' ? ' mwheba-adm-tab--active' : ''}`}
          onClick={() => setActiveTab('orders')}
        >
          قائمة الطلبات والأوردرات
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'cod_queue'}
          className={`mwheba-adm-tab${activeTab === 'cod_queue' ? ' mwheba-adm-tab--active' : ''}`}
          onClick={() => setActiveTab('cod_queue')}
        >
          طابور طلبات COD المعلقة
        </button>
      </div>

      {activeTab === 'orders' ? (
        <>
          <SectionCard title="تصفية الطلبات">
            <FilterBar
              searchPlaceholder="ابحث برقم الطلب، الإيميل، أو اسم الشركة..."
              initialSearch={data.filters.search}
              fields={FILTER_FIELDS}
              initialValues={{
                orderStatus: data.filters.orderStatus,
                paymentStatus: data.filters.paymentStatus,
                paymentMethod: data.filters.paymentMethod,
              }}
              onApply={handleApplyFilters}
              onReset={handleResetFilters}
            />
          </SectionCard>

          <SectionCard title="جدول الطلبات" noPadding>
            {data.unavailable ? (
              <div className="mwheba-adm-table-empty">تعذر تحميل الطلبات حالياً.</div>
            ) : (
              <>
                <DataTable
                  columns={columns}
                  rows={data.docs}
                  getRowKey={(row) => row.id}
                  emptyMessage="لا توجد طلبات مطابقة للبحث أو الفلاتر الحالية."
                />
                <PaginationBar
                  page={data.page}
                  totalPages={data.totalPages}
                  totalDocs={data.totalDocs}
                  onPageChange={handlePageChange}
                />
              </>
            )}
          </SectionCard>
        </>
      ) : (
        <SectionCard title="طابور طلبات الدفع عند الاستلام (COD) وتسويات المناديب">
          <CodQueues />
        </SectionCard>
      )}

      <ActionDrawer
        open={Boolean(selectedOrder)}
        title={selectedOrder ? `إدارة الطلب ${selectedOrder.orderNumber}` : ''}
        subtitle={selectedOrder ? `${selectedOrder.customerName} — ${formatEgpCurrency(selectedOrder.amount)}` : undefined}
        onClose={() => setSelectedOrder(null)}
      >
        {selectedOrder ? (
          <>
            <div className="mwheba-adm-kv-grid">
              <div>
                <p className="mwheba-adm-kv-label">حالة الطلب</p>
                <StatusBadge {...formatOrderStatusAr(selectedOrder.orderStatus)} />
              </div>
              <div>
                <p className="mwheba-adm-kv-label">حالة الدفع</p>
                <StatusBadge {...formatPaymentStatusAr(selectedOrder.paymentStatus)} />
              </div>
              <div>
                <p className="mwheba-adm-kv-label">حالة التنفيذ</p>
                <StatusBadge {...formatFulfillmentStatusAr(selectedOrder.fulfillmentStatus)} />
              </div>
              <div>
                <p className="mwheba-adm-kv-label">حالة التوريد (COD)</p>
                <StatusBadge {...formatRemittanceStatusAr(selectedOrder.remittanceStatus)} />
              </div>
              <div>
                <p className="mwheba-adm-kv-label">اعتماد التصميم (Proof)</p>
                <StatusBadge {...formatProofStatusAr(selectedOrder.proofStatus)} />
              </div>
              <div>
                <p className="mwheba-adm-kv-label">طريقة الدفع</p>
                <p className="mwheba-adm-kv-value">{formatPaymentMethodAr(selectedOrder.paymentMethod)}</p>
              </div>
            </div>

            <div>
              <Link
                href={`/admin/collections/orders/${selectedOrder.id}`}
                className="mwheba-adm-btn mwheba-adm-btn--secondary"
              >
                فتح سجل الطلب الكامل في بايلود
              </Link>
            </div>

            {canLifecycle ? (
              <div className="mwheba-adm-drawer-section">
                <h3 className="mwheba-adm-drawer-section__title">إجراءات دورة حياة الطلب والتنفيذ المادي</h3>
                <OrderLifecyclePanel key={`lifecycle-${selectedOrder.id}`} orderId={selectedOrder.id} />
              </div>
            ) : null}

            {selectedOrder.paymentMethod === 'cod' ? (
              <div className="mwheba-adm-drawer-section">
                <h3 className="mwheba-adm-drawer-section__title">تحصيل ورفض الدفع عند الاستلام (COD)</h3>
                <CodOrderPanel
                  key={`cod-${selectedOrder.id}`}
                  orderId={selectedOrder.id}
                  canManageReturns={canManageReturns}
                />
              </div>
            ) : null}

            {canPhysicalJobs && selectedOrder.physicalJobs.length > 0 ? (
              <div className="mwheba-adm-drawer-section">
                <h3 className="mwheba-adm-drawer-section__title">ملفات الطباعة للمهام المادية</h3>
                {artworkNotice ? <div className="mwheba-adm-alert-error">{artworkNotice}</div> : null}
                <ul className="mwheba-adm-item-list">
                  {selectedOrder.physicalJobs.map((job) => (
                    <li key={job.id} className="mwheba-adm-item-row">
                      <div>
                        <p className="mwheba-adm-item-row__title">{job.productTitle}</p>
                        <p className="mwheba-adm-item-row__meta">
                          {formatFulfillmentStatusAr(job.status).label}
                        </p>
                      </div>
                      {job.artworkAssetId ? (
                        <button
                          type="button"
                          className="mwheba-adm-btn mwheba-adm-btn--secondary"
                          disabled={downloadingJobId === job.id}
                          onClick={() => void handleDownloadArtwork(job.id)}
                        >
                          {downloadingJobId === job.id ? 'جاري التحضير...' : 'تحميل ملف التصميم'}
                        </button>
                      ) : (
                        <StatusBadge label="بدون ملف" tone="neutral" />
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </>
        ) : null}
      </ActionDrawer>
    </div>
  );
}
