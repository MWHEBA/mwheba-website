'use client';

import { useRouter } from 'next/navigation';
import React, { useState } from 'react';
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
import type { ServiceJobOpsRow, ServiceJobsOpsPageResult } from '../../services/ordersOps';

const SERVICE_FILTER_FIELDS: FilterField[] = [
  {
    key: 'status',
    label: 'كل حالات مهام الخدمات',
    options: [
      { label: 'بانتظار الـ Brief', value: 'pending_brief' },
      { label: 'تم استلام الـ Brief', value: 'brief_submitted' },
      { label: 'قيد التنفيذ الإبداعي', value: 'in_progress' },
      { label: 'قيد المراجعة', value: 'review' },
      { label: 'مكتمل', value: 'completed' },
    ],
  },
];

const BRIEF_ANSWER_LABELS: Record<string, string> = {
  targetAudience: 'الجمهور المستهدف',
  brandValues: 'قيم وهوية العلامة التجارية',
  existingGuidelines: 'دليل الهوية الحالي',
  notes: 'ملاحظات إضافية',
};

export function ServiceJobsOpsClient({ data }: { data: ServiceJobsOpsPageResult }) {
  const router = useRouter();
  const [selectedJob, setSelectedJob] = useState<ServiceJobOpsRow | null>(null);
  const [busyJobId, setBusyJobId] = useState<string | number | null>(null);
  const [downloadingAssetId, setDownloadingAssetId] = useState<string | number | null>(null);
  const [notice, setNotice] = useState<{ error: boolean; text: string } | null>(null);

  function pushQuery(next: Record<string, string | number | undefined>) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(next)) {
      if (v !== undefined && String(v).trim() !== '') {
        qs.set(k, String(v));
      }
    }
    const query = qs.toString();
    router.push(query ? `/admin/ops-service-jobs?${query}` : '/admin/ops-service-jobs');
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
        throw new Error(result?.error ?? 'تعذر تحديث حالة مهمة الخدمة.');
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
        text: error instanceof Error ? error.message : 'تعذر تحديث حالة مهمة الخدمة.',
      });
    } finally {
      setBusyJobId(null);
    }
  }

  async function handleDownloadBriefAttachment(briefId: string | number, assetId: string | number) {
    setDownloadingAssetId(assetId);
    setNotice(null);
    try {
      const response = await fetch(`/api/fulfillment/briefs/${briefId}/attachments/${assetId}/link`, {
        method: 'POST',
      });
      const result = await response.json();
      if (!response.ok || !result?.url) {
        throw new Error(result?.error ?? 'تعذر إنشاء رابط تحميل المرفق.');
      }
      window.open(result.url, '_blank', 'noopener,noreferrer');
    } catch (error) {
      setNotice({
        error: true,
        text: error instanceof Error ? error.message : 'تعذر تحميل المرفق.',
      });
    } finally {
      setDownloadingAssetId(null);
    }
  }

  const columns: DataTableColumn<ServiceJobOpsRow>[] = [
    {
      key: 'id',
      header: 'رقم المهمة',
      render: (row) => `#${row.id}`,
    },
    {
      key: 'productTitle',
      header: 'الخدمة',
      render: (row) => row.productTitle,
    },
    {
      key: 'status',
      header: 'الحالة الحالية',
      render: (row) => {
        const b = formatFulfillmentStatusAr(row.status);
        return <StatusBadge label={b.label} tone={b.tone} />;
      },
    },
    {
      key: 'brief',
      header: 'حالة الـ Brief',
      render: (row) =>
        row.brief ? (
          <StatusBadge label={`مستلم (${formatArabicDate(row.brief.submittedAt)})`} tone="success" />
        ) : (
          <StatusBadge label="لم يُرسل بعد" tone="warning" />
        ),
    },
    {
      key: 'actions',
      header: 'الانتقال والإدارة',
      render: (row) => (
        <div className="mwheba-adm-pagination__actions">
          {row.nextStatuses.map((next) => (
            <button
              key={next}
              type="button"
              className="mwheba-adm-btn mwheba-adm-btn--primary"
              disabled={busyJobId === row.id}
              onClick={() => void handleTransition(row.id, next)}
            >
              {busyJobId === row.id ? 'جاري التنفيذ...' : formatFulfillmentStatusAr(next).label}
            </button>
          ))}
          <button
            type="button"
            className="mwheba-adm-btn mwheba-adm-btn--secondary"
            onClick={() => setSelectedJob(row)}
          >
            تفاصيل الـ Brief
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="mwheba-adm-page">
      <AdminPageHeader
        title="مهام الخدمات والـ Briefs"
        subtitle="متابعة تنفيذ باقات الخدمات الإبداعية، مراجعة الـ Briefs ومرفقاتها، وتحديث مراحل الإنجاز."
      />

      {notice ? (
        <div
          className={notice.error ? 'mwheba-adm-alert-error' : 'mwheba-adm-alert-success'}
          role={notice.error ? 'alert' : 'status'}
        >
          {notice.text}
        </div>
      ) : null}

      <SectionCard title="تصفية مهام الخدمات">
        <FilterBar
          searchPlaceholder="ابحث باسم الخدمة..."
          initialSearch={data.filters.search}
          fields={SERVICE_FILTER_FIELDS}
          initialValues={{ status: data.filters.status }}
          onApply={(values) => pushQuery({ ...values, page: 1 })}
          onReset={() => router.push('/admin/ops-service-jobs')}
        />
      </SectionCard>

      <SectionCard title="قائمة مهام الخدمات" noPadding>
        {data.unavailable ? (
          <div className="mwheba-adm-table-empty">تعذر تحميل مهام الخدمات حالياً.</div>
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={data.docs}
              getRowKey={(row) => row.id}
              emptyMessage="لا توجد مهام خدمات مطابقة."
            />
            <PaginationBar
              page={data.page}
              totalPages={data.totalPages}
              totalDocs={data.totalDocs}
              onPageChange={(nextPage) =>
                pushQuery({ status: data.filters.status, search: data.filters.search, page: nextPage })
              }
            />
          </>
        )}
      </SectionCard>

      <ActionDrawer
        open={Boolean(selectedJob)}
        title={selectedJob ? `مهمة خدمة #${selectedJob.id}` : ''}
        subtitle={selectedJob?.productTitle}
        onClose={() => setSelectedJob(null)}
      >
        {selectedJob ? (
          <>
            <div className="mwheba-adm-kv-grid">
              <div>
                <p className="mwheba-adm-kv-label">الحالة</p>
                <StatusBadge {...formatFulfillmentStatusAr(selectedJob.status)} />
              </div>
              <div>
                <p className="mwheba-adm-kv-label">الكمية</p>
                <p className="mwheba-adm-kv-value">{selectedJob.quantity}</p>
              </div>
            </div>

            {selectedJob.nextStatuses.length > 0 ? (
              <div className="mwheba-adm-drawer-section">
                <h3 className="mwheba-adm-drawer-section__title">نقل مرحلة التنفيذ</h3>
                <div className="mwheba-adm-pagination__actions">
                  {selectedJob.nextStatuses.map((next) => (
                    <button
                      key={next}
                      type="button"
                      className="mwheba-adm-btn mwheba-adm-btn--primary"
                      disabled={busyJobId === selectedJob.id}
                      onClick={() => void handleTransition(selectedJob.id, next)}
                    >
                      {`نقل إلى: ${formatFulfillmentStatusAr(next).label}`}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="mwheba-adm-drawer-section">
              <h3 className="mwheba-adm-drawer-section__title">بيانات الـ Creative Brief</h3>
              {!selectedJob.brief ? (
                <p className="mwheba-adm-item-row__meta">لم يقم العميل بإرسال الـ Brief بعد.</p>
              ) : (
                <>
                  <ul className="mwheba-adm-item-list">
                    {Object.entries(selectedJob.brief.answers).map(([k, v]) => (
                      <li key={k} className="mwheba-adm-item-row">
                        <div>
                          <p className="mwheba-adm-item-row__title">{BRIEF_ANSWER_LABELS[k] ?? k}</p>
                          <p className="mwheba-adm-item-row__meta">{String(v ?? '—')}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                  {selectedJob.brief.attachmentAssetIds.length > 0 ? (
                    <div>
                      <p className="mwheba-adm-kv-label">مرفقات الـ Brief</p>
                      <div className="mwheba-adm-pagination__actions">
                        {selectedJob.brief.attachmentAssetIds.map((assetId) => (
                          <button
                            key={String(assetId)}
                            type="button"
                            className="mwheba-adm-btn mwheba-adm-btn--secondary"
                            disabled={downloadingAssetId === assetId}
                            onClick={() => void handleDownloadBriefAttachment(selectedJob.brief!.id, assetId)}
                          >
                            {downloadingAssetId === assetId ? 'جاري التحضير...' : `تحميل مرفق #${assetId}`}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </>
              )}
            </div>
          </>
        ) : null}
      </ActionDrawer>
    </div>
  );
}
