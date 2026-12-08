'use client';

import { useConfig } from '@payloadcms/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { OrderLifecyclePanel, orderLifecycleUpdatedEvent } from '@/modules/orders/admin/OrderLifecycleControls';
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
import styles from '@/modules/admin/styles/admin.module.css';

interface OrdersOpsClientProps {
  data: OrdersOpsPageResult;
  canLifecycle: boolean;
  canManageReturns: boolean;
  canPhysicalJobs: boolean;
  showCodQueueTab?: boolean;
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

const TAX_REVIEW_LABELS: Record<string, string> = {
  pending_accountant_review: 'بانتظار مراجعة المحاسب',
  tax_exempt: 'معفى من الضريبة',
  tax_applied: 'تم تطبيق الضريبة',
};

const DELIVERY_METHOD_LABELS: Record<string, string> = {
  shipping: 'شحن قياسي',
  pickup: 'استلام من مقر الوكالة',
};

interface OrderLineDetail {
  id?: string | number;
  productTitle?: string;
  variantTitle?: string;
  sku?: string;
  quantity?: number;
  unitPrice?: number;
  customizationFee?: number;
  printingNotes?: string;
}

interface OrderFullDetail {
  id: number | string;
  orderNumber?: string;
  orderStatus?: string;
  paymentStatus?: string;
  fulfillmentStatus?: string;
  remittanceStatus?: string;
  proofStatus?: string;
  paymentMethod?: string;
  deliveryMethod?: string;
  fulfillmentNotes?: string;
  companyName?: string;
  contactPerson?: string;
  phone?: string;
  taxId?: string;
  customerEmail?: string;
  shippingAddress?: Record<string, unknown> | null;
  appliedTariff?: {
    zoneName?: string;
    rateEgp?: number;
    configurationReference?: string;
  } | null;
  subtotal?: number;
  totalCustomizationFees?: number;
  shippingFee?: number;
  taxAmount?: number;
  taxReviewStatus?: string;
  amount?: number;
  couponCode?: string;
  discountAmount?: number;
  reconciliationReference?: string;
  items?: OrderLineDetail[];
  auditLog?: Array<{ id?: string; entry?: string }>;
}

function formatShippingAddressSummary(addr: Record<string, unknown> | null | undefined): string {
  if (!addr || typeof addr !== 'object') return '—';
  const parts = [
    addr.addressLine1,
    addr.addressLine2,
    addr.city,
    addr.state,
    addr.country,
  ]
    .map((v) => (typeof v === 'string' ? v.trim() : ''))
    .filter(Boolean);
  return parts.length > 0 ? parts.join('، ') : '—';
}

export function OrdersOpsClient({
  data,
  canLifecycle,
  canManageReturns,
  canPhysicalJobs,
  showCodQueueTab = true,
}: OrdersOpsClientProps) {
  const router = useRouter();
  const { config } = useConfig();
  const [activeTab, setActiveTab] = useState<'orders' | 'cod_queue'>('orders');
  const [selectedOrder, setSelectedOrder] = useState<OrdersOpsRow | null>(
    () => data.initialSelectedOrder ?? null
  );
  const [drawerTab, setDrawerTab] = useState<'actions' | 'details' | 'audit'>('actions');
  const [detail, setDetail] = useState<OrderFullDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState(false);
  const [detailRevision, setDetailRevision] = useState(0);
  const [artworkNotice, setArtworkNotice] = useState<string | null>(null);
  const [downloadingJobId, setDownloadingJobId] = useState<string | number | null>(null);

  useEffect(() => {
    if (data.initialSelectedOrder) {
      setSelectedOrder(data.initialSelectedOrder);
      setDrawerTab('actions');
    }
  }, [data.initialSelectedOrder]);

  useEffect(() => {
    const onUpdated = () => setDetailRevision((rev) => rev + 1);
    window.addEventListener(orderLifecycleUpdatedEvent, onUpdated);
    return () => window.removeEventListener(orderLifecycleUpdatedEvent, onUpdated);
  }, []);

  useEffect(() => {
    if (!selectedOrder) {
      setDetail(null);
      setDetailError(false);
      setDetailLoading(false);
      return;
    }

    const controller = new AbortController();
    setDetail((prev) => (prev && String(prev.id) === String(selectedOrder.id) ? prev : null));
    setDetailLoading(true);
    setDetailError(false);

    void fetch(`${config.routes.api}/orders/${selectedOrder.id}?depth=0`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('ORDER_DETAIL_FAILED');
        const json = (await res.json()) as OrderFullDetail;
        if (!controller.signal.aborted) {
          setDetail(json);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setDetailError(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setDetailLoading(false);
        }
      });

    return () => controller.abort();
  }, [config.routes.api, selectedOrder?.id, detailRevision]);

  function handleOpenOrder(row: OrdersOpsRow) {
    setArtworkNotice(null);
    setDrawerTab('actions');
    setSelectedOrder(row);
  }

  function handleCloseDrawer() {
    setSelectedOrder(null);
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.has('orderId')) {
        params.delete('orderId');
        const nextQuery = params.toString();
        router.replace(nextQuery ? `/admin/orders?${nextQuery}` : '/admin/orders');
      }
    }
  }

  function pushQuery(next: Record<string, string | number | undefined>) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(next)) {
      if (v !== undefined && String(v).trim() !== '') {
        qs.set(k, String(v));
      }
    }
    const query = qs.toString();
    router.push(query ? `/admin/orders?${query}` : '/admin/orders');
  }

  function handleApplyFilters(values: Record<string, string>) {
    pushQuery({
      ...values,
      page: 1,
    });
  }

  function handleResetFilters() {
    router.push('/admin/orders');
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
          className={`${styles.btn} ${styles.btnSecondary}`}
          onClick={() => handleOpenOrder(row)}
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
          <div className={styles.itemRowTitle}>{row.customerName}</div>
          <div className={styles.itemRowMeta}>{row.companyName !== '—' ? row.companyName : row.customerEmail}</div>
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
          className={`${styles.btn} ${styles.btnPrimary}`}
          onClick={() => handleOpenOrder(row)}
        >
          إدارة
        </button>
      ),
    },
  ];

  return (
    <div className={styles.page}>
      <AdminPageHeader
        title="إدارة الطلبات والأوردرات"
        subtitle="متابعة حالات الطلب، الدفع، التنفيذ المادي، وطابور الدفع عند الاستلام (COD)."
        rightSlot={
          !showCodQueueTab ? (
            <Link href="/admin/finance?section=cod" className={`${styles.btn} ${styles.btnSecondary}`}>
              طابور تسويات COD
            </Link>
          ) : undefined
        }
      />

      {showCodQueueTab ? (
        <div className={styles.tabs} role="tablist" aria-label="تبويبات إدارة الطلبات">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'orders'}
            className={`${styles.tab}${activeTab === 'orders' ? ` ${styles.tabActive}` : ''}`}
            onClick={() => setActiveTab('orders')}
          >
            قائمة الطلبات والأوردرات
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'cod_queue'}
            className={`${styles.tab}${activeTab === 'cod_queue' ? ` ${styles.tabActive}` : ''}`}
            onClick={() => setActiveTab('cod_queue')}
          >
            طابور طلبات COD المعلقة
          </button>
        </div>
      ) : null}

      {!showCodQueueTab || activeTab === 'orders' ? (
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
              <div className={styles.tableEmpty}>تعذر تحميل الطلبات حالياً.</div>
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
        size="wide"
        title={selectedOrder ? `إدارة الطلب ${selectedOrder.orderNumber}` : ''}
        subtitle={
          selectedOrder
            ? `${selectedOrder.customerName} — ${formatEgpCurrency(detail?.amount ?? selectedOrder.amount)}`
            : undefined
        }
        onClose={handleCloseDrawer}
      >
        {selectedOrder ? (
          <>
            <div className={styles.tabs} role="tablist" aria-label="تبويبات تفاصيل الطلب">
              <button
                type="button"
                role="tab"
                aria-selected={drawerTab === 'actions'}
                className={`${styles.tab}${drawerTab === 'actions' ? ` ${styles.tabActive}` : ''}`}
                onClick={() => setDrawerTab('actions')}
              >
                الإجراءات والتنفيذ
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={drawerTab === 'details'}
                className={`${styles.tab}${drawerTab === 'details' ? ` ${styles.tabActive}` : ''}`}
                onClick={() => setDrawerTab('details')}
              >
                البنود والتفاصيل
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={drawerTab === 'audit'}
                className={`${styles.tab}${drawerTab === 'audit' ? ` ${styles.tabActive}` : ''}`}
                onClick={() => setDrawerTab('audit')}
              >
                سجل التدقيق
              </button>
            </div>

            {drawerTab === 'actions' ? (
              <>
                <div className={styles.kvGrid}>
                  <div>
                    <p className={styles.kvLabel}>حالة الطلب</p>
                    <StatusBadge {...formatOrderStatusAr(detail?.orderStatus ?? selectedOrder.orderStatus)} />
                  </div>
                  <div>
                    <p className={styles.kvLabel}>حالة الدفع</p>
                    <StatusBadge {...formatPaymentStatusAr(detail?.paymentStatus ?? selectedOrder.paymentStatus)} />
                  </div>
                  <div>
                    <p className={styles.kvLabel}>حالة التنفيذ</p>
                    <StatusBadge
                      {...formatFulfillmentStatusAr(detail?.fulfillmentStatus ?? selectedOrder.fulfillmentStatus)}
                    />
                  </div>
                  <div>
                    <p className={styles.kvLabel}>حالة التوريد (COD)</p>
                    <StatusBadge
                      {...formatRemittanceStatusAr(detail?.remittanceStatus ?? selectedOrder.remittanceStatus)}
                    />
                  </div>
                  <div>
                    <p className={styles.kvLabel}>اعتماد التصميم (Proof)</p>
                    <StatusBadge {...formatProofStatusAr(detail?.proofStatus ?? selectedOrder.proofStatus)} />
                  </div>
                  <div>
                    <p className={styles.kvLabel}>طريقة الدفع</p>
                    <p className={styles.kvValue}>
                      {formatPaymentMethodAr(detail?.paymentMethod ?? selectedOrder.paymentMethod)}
                    </p>
                  </div>
                </div>

                {canLifecycle ? (
                  <div className={styles.drawerSection}>
                    <h3 className={styles.drawerSectionTitle}>إجراءات دورة حياة الطلب والتنفيذ المادي</h3>
                    <OrderLifecyclePanel key={`lifecycle-${selectedOrder.id}`} orderId={selectedOrder.id} />
                  </div>
                ) : null}

                {(detail?.paymentMethod ?? selectedOrder.paymentMethod) === 'cod' ? (
                  <div className={styles.drawerSection}>
                    <h3 className={styles.drawerSectionTitle}>تحصيل ورفض الدفع عند الاستلام (COD)</h3>
                    <CodOrderPanel
                      key={`cod-${selectedOrder.id}`}
                      orderId={selectedOrder.id}
                      canManageReturns={canManageReturns}
                    />
                  </div>
                ) : null}

                {canPhysicalJobs && selectedOrder.physicalJobs.length > 0 ? (
                  <div className={styles.drawerSection}>
                    <h3 className={styles.drawerSectionTitle}>ملفات الطباعة للمهام المادية</h3>
                    {artworkNotice ? <div className={styles.alertError}>{artworkNotice}</div> : null}
                    <ul className={styles.itemList}>
                      {selectedOrder.physicalJobs.map((job) => (
                        <li key={job.id} className={styles.itemRow}>
                          <div>
                            <p className={styles.itemRowTitle}>{job.productTitle}</p>
                            <p className={styles.itemRowMeta}>
                              {formatFulfillmentStatusAr(job.status).label}
                            </p>
                          </div>
                          {job.artworkAssetId ? (
                            <button
                              type="button"
                              className={`${styles.btn} ${styles.btnSecondary}`}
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

            {drawerTab === 'details' ? (
              detailLoading && !detail ? (
                <div className={styles.tableEmpty}>جاري تحميل تفاصيل الطلب...</div>
              ) : detailError && !detail ? (
                <div className={styles.alertError}>تعذر تحميل تفاصيل الطلب الكاملة حالياً.</div>
              ) : (
                <>
                  <div className={styles.drawerSection}>
                    <h3 className={styles.drawerSectionTitle}>بيانات العميل والشحن</h3>
                    <div className={styles.kvGrid}>
                      <div>
                        <p className={styles.kvLabel}>الشركة</p>
                        <p className={styles.kvValue}>{detail?.companyName || selectedOrder.companyName}</p>
                      </div>
                      <div>
                        <p className={styles.kvLabel}>الشخص المسؤول</p>
                        <p className={styles.kvValue}>{detail?.contactPerson || '—'}</p>
                      </div>
                      <div>
                        <p className={styles.kvLabel}>رقم الهاتف</p>
                        <p className={styles.kvValue}>{detail?.phone || '—'}</p>
                      </div>
                      <div>
                        <p className={styles.kvLabel}>الرقم الضريبي</p>
                        <p className={styles.kvValue}>{detail?.taxId || '—'}</p>
                      </div>
                      <div>
                        <p className={styles.kvLabel}>طريقة الاستلام</p>
                        <p className={styles.kvValue}>
                          {DELIVERY_METHOD_LABELS[detail?.deliveryMethod ?? ''] ?? detail?.deliveryMethod ?? '—'}
                        </p>
                      </div>
                      <div>
                        <p className={styles.kvLabel}>التعريفة المطبّقة</p>
                        <p className={styles.kvValue}>
                          {detail?.appliedTariff?.zoneName
                            ? `${detail.appliedTariff.zoneName}${
                                typeof detail.appliedTariff.rateEgp === 'number'
                                  ? ` (${formatEgpCurrency(detail.appliedTariff.rateEgp)})`
                                  : ''
                              }`
                            : detail?.appliedTariff?.configurationReference || '—'}
                        </p>
                      </div>
                      <div>
                        <p className={styles.kvLabel}>عنوان الشحن</p>
                        <p className={styles.kvValue}>{formatShippingAddressSummary(detail?.shippingAddress)}</p>
                      </div>
                      <div>
                        <p className={styles.kvLabel}>ملاحظات التنفيذ</p>
                        <p className={styles.kvValue}>{detail?.fulfillmentNotes || '—'}</p>
                      </div>
                    </div>
                  </div>

                  <div className={styles.drawerSection}>
                    <h3 className={styles.drawerSectionTitle}>بنود الطلب المثبّتة</h3>
                    {Array.isArray(detail?.items) && detail.items.length > 0 ? (
                      <ul className={styles.itemList}>
                        {detail.items.map((item, idx) => (
                          <li key={item.id ?? idx} className={styles.itemRow}>
                            <div>
                              <p className={styles.itemRowTitle}>
                                {item.productTitle || `بند #${idx + 1}`}
                                {item.variantTitle ? ` — ${item.variantTitle}` : ''}
                              </p>
                              <p className={styles.itemRowMeta}>
                                {item.sku ? `SKU: ${item.sku} | ` : ''}
                                {`الكمية: ${item.quantity ?? 1} × ${formatEgpCurrency(item.unitPrice ?? 0)}`}
                                {typeof item.customizationFee === 'number' && item.customizationFee > 0
                                  ? ` + تخصيص ${formatEgpCurrency(item.customizationFee)}/وحدة`
                                  : ''}
                              </p>
                              {item.printingNotes ? (
                                <p className={styles.itemRowMeta}>{`ملاحظات الطباعة: ${item.printingNotes}`}</p>
                              ) : null}
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <div className={styles.tableEmpty}>لا توجد بنود مسجلة لهذا الطلب.</div>
                    )}
                  </div>

                  <div className={styles.drawerSection}>
                    <h3 className={styles.drawerSectionTitle}>الملخص المالي والضريبي</h3>
                    <div className={styles.kvGrid}>
                      <div>
                        <p className={styles.kvLabel}>المجموع الفرعي</p>
                        <p className={styles.kvValue}>{formatEgpCurrency(detail?.subtotal ?? 0)}</p>
                      </div>
                      <div>
                        <p className={styles.kvLabel}>رسوم التخصيص</p>
                        <p className={styles.kvValue}>{formatEgpCurrency(detail?.totalCustomizationFees ?? 0)}</p>
                      </div>
                      <div>
                        <p className={styles.kvLabel}>رسوم الشحن</p>
                        <p className={styles.kvValue}>{formatEgpCurrency(detail?.shippingFee ?? 0)}</p>
                      </div>
                      <div>
                        <p className={styles.kvLabel}>الضريبة</p>
                        <p className={styles.kvValue}>{formatEgpCurrency(detail?.taxAmount ?? 0)}</p>
                      </div>
                      {detail?.couponCode || (typeof detail?.discountAmount === 'number' && detail.discountAmount > 0) ? (
                        <div>
                          <p className={styles.kvLabel}>الخصم / الكوبون</p>
                          <p className={styles.kvValue}>
                            {[
                              detail?.couponCode ? `كود: ${detail.couponCode}` : '',
                              typeof detail?.discountAmount === 'number' && detail.discountAmount > 0
                                ? formatEgpCurrency(detail.discountAmount)
                                : '',
                            ]
                              .filter(Boolean)
                              .join(' — ')}
                          </p>
                        </div>
                      ) : null}
                      <div>
                        <p className={styles.kvLabel}>الإجمالي النهائي</p>
                        <p className={styles.kvValue}>{formatEgpCurrency(detail?.amount ?? selectedOrder.amount)}</p>
                      </div>
                      <div>
                        <p className={styles.kvLabel}>المراجعة الضريبية</p>
                        <p className={styles.kvValue}>
                          {TAX_REVIEW_LABELS[detail?.taxReviewStatus ?? ''] ?? detail?.taxReviewStatus ?? '—'}
                        </p>
                      </div>
                      <div>
                        <p className={styles.kvLabel}>مرجع المطابقة المالية</p>
                        <p className={styles.kvValue}>{detail?.reconciliationReference || '—'}</p>
                      </div>
                    </div>
                  </div>
                </>
              )
            ) : null}

            {drawerTab === 'audit' ? (
              detailLoading && !detail ? (
                <div className={styles.tableEmpty}>جاري تحميل سجل التدقيق...</div>
              ) : detailError && !detail ? (
                <div className={styles.alertError}>تعذر تحميل سجل التدقيق حالياً.</div>
              ) : (
                <div className={styles.drawerSection}>
                  <h3 className={styles.drawerSectionTitle}>سجل التدقيق المالي والتنفيذي</h3>
                  {Array.isArray(detail?.auditLog) && detail.auditLog.length > 0 ? (
                    <ul className={styles.itemList}>
                      {[...detail.auditLog].reverse().map((row, idx) => (
                        <li key={row.id ?? idx} className={styles.itemRow}>
                          <p className={styles.itemRowTitle}>{row.entry || '—'}</p>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className={styles.tableEmpty}>لا توجد قيود مسجلة في سجل التدقيق حتى الآن.</div>
                  )}
                </div>
              )
            ) : null}
          </>
        ) : null}
      </ActionDrawer>
    </div>
  );
}
