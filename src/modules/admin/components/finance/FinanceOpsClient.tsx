'use client';

import { useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { CodQueues } from '@/modules/payments/admin/CodQueues';
import { FinanceVerificationPanel } from '@/modules/payments/ui/FinanceVerificationPanel';
import { AdminPageHeader, PaginationBar, SectionCard } from '../ui';
import type { FinanceTransfersPageResult, FinanceTransfersTab } from '../../services/financeOps';

interface FinanceOpsClientProps {
  canVerifyBankTransfers: boolean;
  initialSection: 'bank' | 'cod';
  bankData: FinanceTransfersPageResult | null;
}

export function FinanceOpsClient({
  canVerifyBankTransfers,
  initialSection,
  bankData,
}: FinanceOpsClientProps) {
  const router = useRouter();
  const [section, setSection] = useState<'bank' | 'cod'>(initialSection);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  function handleSectionSelect(next: 'bank' | 'cod') {
    setSection(next);
    router.push(`/admin/ops-finance?section=${next}`);
  }

  function pushBankQuery(tab: FinanceTransfersTab, page: number) {
    const qs = new URLSearchParams({ section: 'bank', tab, page: String(page) });
    router.push(`/admin/ops-finance?${qs.toString()}`);
  }

  function handleVerificationComplete() {
    if (bankData && bankData.tab === 'pending' && bankData.docs.length <= 1 && bankData.page > 1) {
      pushBankQuery('pending', bankData.page - 1);
      return;
    }
    router.refresh();
  }

  return (
    <div className="mwheba-adm-page">
      <AdminPageHeader
        title="المالية والتحصيل"
        subtitle="مراجعة إيصالات التحويلات البنكية المعلقة ومطابقة توريدات المناديب (COD)."
      />

      <div className="mwheba-adm-tabs" role="tablist" aria-label="تبويبات الإدارة المالية">
        {canVerifyBankTransfers ? (
          <button
            type="button"
            role="tab"
            aria-selected={section === 'bank'}
            className={`mwheba-adm-tab${section === 'bank' ? ' mwheba-adm-tab--active' : ''}`}
            onClick={() => handleSectionSelect('bank')}
          >
            التحويلات البنكية
          </button>
        ) : null}
        <button
          type="button"
          role="tab"
          aria-selected={section === 'cod'}
          className={`mwheba-adm-tab${section === 'cod' ? ' mwheba-adm-tab--active' : ''}`}
          onClick={() => handleSectionSelect('cod')}
        >
          تسويات المناديب (COD)
        </button>
      </div>

      {section === 'bank' && canVerifyBankTransfers && bankData ? (
        <SectionCard
          title="مراجعة ومطابقة التحويلات البنكية"
          subtitle="الفلترة والترقيم يتمّان من الخادم لضمان ظهور جميع التحويلات المعلقة مهما كان عدد السجلات السابقة."
          headerAction={
            <div className="mwheba-adm-pagination__actions">
              <button
                type="button"
                className={`mwheba-adm-btn ${bankData.tab === 'pending' ? 'mwheba-adm-btn--primary' : 'mwheba-adm-btn--secondary'}`}
                onClick={() => pushBankQuery('pending', 1)}
              >
                بانتظار المراجعة
              </button>
              <button
                type="button"
                className={`mwheba-adm-btn ${bankData.tab === 'history' ? 'mwheba-adm-btn--primary' : 'mwheba-adm-btn--secondary'}`}
                onClick={() => pushBankQuery('history', 1)}
              >
                سجل المراجعات
              </button>
            </div>
          }
          noPadding
        >
          {bankData.unavailable ? (
            <div className="mwheba-adm-table-empty">تعذر تحميل التحويلات البنكية حالياً.</div>
          ) : (
            <>
              <div className="mwheba-adm-card__body">
                <FinanceVerificationPanel
                  key={`${bankData.tab}-${bankData.page}-${bankData.docs.map((d) => d.id).join(',')}`}
                  transfers={bankData.docs}
                  initialTab={bankData.tab}
                  locale="ar"
                  onVerificationComplete={handleVerificationComplete}
                />
              </div>
              <PaginationBar
                page={bankData.page}
                totalPages={bankData.totalPages}
                totalDocs={bankData.totalDocs}
                onPageChange={(nextPage) => pushBankQuery(bankData.tab, nextPage)}
              />
            </>
          )}
        </SectionCard>
      ) : (
        <SectionCard title="تسويات المناديب وطابور التحصيل النقدي (COD)">
          <CodQueues />
        </SectionCard>
      )}
    </div>
  );
}
