'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';
import { PHYSICAL_STATUSES } from '@/modules/fulfillment/logic/stateMachine';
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
import { formatArabicDate, formatFulfillmentStatusAr } from '../../lib/formatters';
import type { PhysicalJobOpsRow, PhysicalJobsOpsPageResult } from '../../services/ordersOps';
import styles from '@/modules/admin/styles/admin.module.css';

const PHYSICAL_FILTER_FIELDS: FilterField[] = [
  {
    key: 'status',
    label: 'كل حالات التنفيذ المادي',
    options: PHYSICAL_STATUSES.map((value) => ({
      label: formatFulfillmentStatusAr(value).label,
      value,
    })),
  },
  {
    key: 'customized',
    label: 'كل أنواع التخصيص',
    options: [
      { label: 'مخصّص بتصميم', value: 'true' },
      { label: 'بدون تخصيص', value: 'false' },
    ],
  },
];

export function PhysicalJobsOpsClient({ data }: { data: PhysicalJobsOpsPageResult }) {
  const router = useRouter();
  const [selectedJob, setSelectedJob] = useState<PhysicalJobOpsRow | null>(null);
  const [busyJobId, setBusyJobId] = useState<string | number | null>(null);
  const [downloadingJobId, setDownloadingJobId] = useState<string | number | null>(null);
  const [notice, setNotice] = useState<{ error: boolean; text: string } | null>(null);

  function pushQuery(next: Record<string, string | number | undefined>) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(next)) {
      if (v !== undefined && String(v).trim() !== '') {
        qs.set(k, String(v));
      }
    }
    const query = qs.toString();
    router.push(query ? `/admin/fulfillment-jobs?${query}` : '/admin/fulfillment-jobs');
  }

  async function handleTransition(jobId: string | number, toStatus: string) {
    setBusyJobId(jobId);
    setNotice(null);
    try {
      const response = await fetch(`/api/fulfillment/jobs/${jobId}/transition`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: toStatus }),
      });
      const result = await response.json();
      if (!response.ok || !result?.success) {
        throw new Error(result?.error ?? 'تعذر تحديث حالة مهمة التنفيذ المادي.');
      }
      setNotice({
        error: false,
        text: `تم نقل المهمة #${jobId} إلى "${formatFulfillmentStatusAr(toStatus).label}".`,
      });
      setSelectedJob(null);
      router.refresh();
    } catch (error) {
      setNotice({
        error: true,
        text: error instanceof Error ? error.message : 'تعذر تحديث حالة المهمة.',
      });
    } finally {
      setBusyJobId(null);
    }
  }

  async function handleDownloadArtwork(jobId: string | number) {
    setDownloadingJobId(jobId);
    setNotice(null);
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
      setNotice({
        error: true,
        text: error instanceof Error ? error.message : 'تعذر تحميل ملف الطباعة.',
      });
    } finally {
      setDownloadingJobId(null);
    }
  }

  const columns: DataTableColumn<PhysicalJobOpsRow>[] = [
    {
      key: 'id',
      header: 'رقم المهمة',
      render: (row) => <span className={styles.num}>{`#${row.id}`}</span>,
    },
    {
      key: 'orderNumber',
      header: 'الطلب',
      render: (row) =>
        row.orderId ? (
          <Link href={`/admin/orders?orderId=${row.orderId}`} className={styles.orderLink}>
            {row.orderNumber}
          </Link>
        ) : (
          <span>{row.orderNumber}</span>
        ),
    },
    {
      key: 'productTitle',
      header: 'المنتج والكمية',
      render: (row) => (
        <div>
          <div className={styles.cellMain}>{row.productTitle}</div>
          <div className={styles.cellSub}>{`الكمية: ${row.quantity}`}</div>
        </div>
      ),
    },
    {
      key: 'customized',
      header: 'التخصيص',
      render: (row) => (
        <StatusBadge
          label={row.customized ? 'مخصّص بتصميم' : 'قياسي'}
          tone={row.customized ? 'info' : 'neutral'}
        />
      ),
    },
    {
      key: 'status',
      header: 'الحالة',
      render: (row) => <StatusBadge {...formatFulfillmentStatusAr(row.status)} />,
    },
    {
      key: 'createdAt',
      header: 'تاريخ الإنشاء',
      render: (row) => <span className={styles.num}>{formatArabicDate(row.createdAt)}</span>,
    },
    {
      key: 'actions',
      header: 'الإجراء',
      render: (row) => (
        <button
          type="button"
          className={`${styles.btn} ${styles.btnSecondary}`}
          onClick={() => {
            setNotice(null);
            setSelectedJob(row);
          }}
        >
          إدارة المهمة
        </button>
      ),
    },
  ];

  return (
    <div className={styles.page}>
      <AdminPageHeader
        title="مهام التنفيذ المادي والطباعة"
        subtitle="متابعة خطوط الإنتاج المادي، تنزيل ملفات التصميم المعتمدة، وتحديث مراحل التجهيز والتسليم."
      />

      {notice ? (
        <div className={notice.error ? styles.alertError : styles.alertSuccess} role="status">
          {notice.text}
        </div>
      ) : null}

      <SectionCard title="تصفية مهام التنفيذ المادي">
        <FilterBar
          searchPlaceholder="ابحث باسم المنتج..."
          initialSearch={data.filters.search}
          fields={PHYSICAL_FILTER_FIELDS}
          initialValues={{
            status: data.filters.status,
            customized: data.filters.customized,
          }}
          onApply={(values) => pushQuery({ ...values, page: 1 })}
          onReset={() => router.push('/admin/fulfillment-jobs')}
        />
      </SectionCard>

      <SectionCard title="قائمة مهام الإنتاج والتجهيز المادي" noPadding>
        {data.unavailable ? (
          <div className={styles.tableEmpty}>تعذر تحميل مهام التنفيذ المادي حالياً.</div>
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={data.docs}
              getRowKey={(row) => row.id}
              emptyMessage="لا توجد مهام تنفيذ مادي مطابقة."
            />
            <PaginationBar
              page={data.page}
              totalPages={data.totalPages}
              totalDocs={data.totalDocs}
              onPageChange={(nextPage) =>
                pushQuery({
                  status: data.filters.status,
                  customized: data.filters.customized,
                  search: data.filters.search,
                  page: nextPage,
                })
              }
            />
          </>
        )}
      </SectionCard>

      <ActionDrawer
        open={Boolean(selectedJob)}
        title={selectedJob ? `مهمة تنفيذ #${selectedJob.id}` : ''}
        subtitle={selectedJob ? selectedJob.productTitle : undefined}
        onClose={() => setSelectedJob(null)}
      >
        {selectedJob ? (
          <>
            <div className={styles.kvGrid}>
              <div>
                <p className={styles.kvLabel}>الحالة الحالية</p>
                <StatusBadge {...formatFulfillmentStatusAr(selectedJob.status)} />
              </div>
              <div>
                <p className={styles.kvLabel}>الكمية</p>
                <p className={styles.kvValue}>{selectedJob.quantity}</p>
              </div>
              <div>
                <p className={styles.kvLabel}>طريقة الاستلام</p>
                <p className={styles.kvValue}>
                  {selectedJob.deliveryMethod === 'pickup' ? 'استلام من مقر الوكالة' : 'شحن قياسي'}
                </p>
              </div>
              <div>
                <p className={styles.kvLabel}>الطلب المرتبط</p>
                {selectedJob.orderId ? (
                  <Link href={`/admin/orders?orderId=${selectedJob.orderId}`} className={styles.orderLink}>
                    {selectedJob.orderNumber}
                  </Link>
                ) : (
                  <p className={styles.kvValue}>{selectedJob.orderNumber}</p>
                )}
              </div>
            </div>

            {selectedJob.customized ? (
              <div className={styles.drawerSection}>
                <h3 className={styles.drawerSectionTitle}>ملف التصميم والطباعة</h3>
                {selectedJob.artworkAssetId ? (
                  <button
                    type="button"
                    className={`${styles.btn} ${styles.btnSecondary}`}
                    disabled={downloadingJobId === selectedJob.id}
                    onClick={() => void handleDownloadArtwork(selectedJob.id)}
                  >
                    {downloadingJobId === selectedJob.id ? 'جاري التحضير...' : 'تحميل ملف التصميم'}
                  </button>
                ) : (
                  <StatusBadge label="بانتظار رفع ملف التصميم" tone="neutral" />
                )}
              </div>
            ) : null}

            <div className={styles.drawerSection}>
              <h3 className={styles.drawerSectionTitle}>نقل المرحلة</h3>
              {selectedJob.status === 'pending_artwork_approval' ? (
                <div className={styles.tableEmpty}>
                  بانتظار اعتماد العميل للبروفة (Proof) قبل بدء الطباعة والتنفيذ.
                </div>
              ) : selectedJob.nextStatuses.length > 0 ? (
                <div className={styles.toolbarActions}>
                  {selectedJob.nextStatuses.map((nextStatus) => (
                    <button
                      key={nextStatus}
                      type="button"
                      className={`${styles.btn} ${styles.btnPrimary}`}
                      disabled={busyJobId === selectedJob.id}
                      onClick={() => void handleTransition(selectedJob.id, nextStatus)}
                    >
                      {busyJobId === selectedJob.id
                        ? 'جاري التحديث...'
                        : `نقل إلى: ${formatFulfillmentStatusAr(nextStatus).label}`}
                    </button>
                  ))}
                </div>
              ) : (
                <div className={styles.tableEmpty}>لا توجد مراحل تالية متاحة لهذه المهمة.</div>
              )}
            </div>
          </>
        ) : null}
      </ActionDrawer>
    </div>
  );
}
