import { DefaultTemplate } from '@payloadcms/next/templates';
import type { AdminViewServerProps } from 'payload';
import React from 'react';
import { hasRole } from '@/modules/identity/access/roles';
import { AdminStepNav } from '../components/AdminStepNav';
import { FinanceOpsClient } from '../components/finance/FinanceOpsClient';
import { CAN_READ_FINANCE_METRICS_ROLES } from '../config/navigation';
import { queryFinanceTransfersPage } from '../services/financeOps';
import { AdminForbiddenView, requireOpsViewSession } from './opsViewTemplate';

/**
 * Custom Arabic RTL Finance Operations view (/admin/ops-finance) wrapping
 * FinanceVerificationPanel (with pre-pagination pending filtering) and CodQueues.
 */
export async function FinanceOpsView({
  initPageResult,
  params,
  searchParams,
}: AdminViewServerProps) {
  const { payload, user, templateProps } = requireOpsViewSession({
    initPageResult,
    params,
    searchParams,
  });

  if (!hasRole(user, ['super_admin', 'finance', 'operations'])) {
    return (
      <AdminForbiddenView
        templateProps={templateProps}
        message="403 — هذه الصفحة مخصصة للمسؤول المالي والتشغيل ومدير النظام فقط."
      />
    );
  }

  const canVerifyBankTransfers = hasRole(user, CAN_READ_FINANCE_METRICS_ROLES);
  const rawSection = Array.isArray(searchParams?.section)
    ? searchParams.section[0]
    : searchParams?.section;
  const initialSection: 'bank' | 'cod' =
    rawSection === 'cod' || !canVerifyBankTransfers ? 'cod' : 'bank';
  const bankData = canVerifyBankTransfers
    ? await queryFinanceTransfersPage({ payload, user, searchParams })
    : null;

  return (
    <DefaultTemplate {...templateProps}>
      <AdminStepNav label="المالية والتحصيل" />
      <FinanceOpsClient
        canVerifyBankTransfers={canVerifyBankTransfers}
        initialSection={initialSection}
        bankData={bankData}
      />
    </DefaultTemplate>
  );
}
