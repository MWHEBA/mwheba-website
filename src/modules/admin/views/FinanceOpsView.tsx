import { DefaultTemplate } from '@payloadcms/next/templates';
import { redirect } from 'next/navigation';
import type { AdminViewServerProps } from 'payload';
import React from 'react';
import { hasRole } from '@/modules/identity/access/roles';
import { FinanceOpsClient } from '../components/finance/FinanceOpsClient';
import { AdminPageHeader } from '../components/ui';
import { CAN_READ_FINANCE_METRICS_ROLES } from '../config/navigation';
import { queryFinanceTransfersPage } from '../services/financeOps';

/**
 * Custom Arabic RTL Finance Operations view (/admin/ops-finance) wrapping
 * FinanceVerificationPanel (with pre-pagination pending filtering) and CodQueues.
 */
export async function FinanceOpsView({
  initPageResult,
  params,
  searchParams,
}: AdminViewServerProps) {
  const {
    locale,
    permissions,
    req,
    req: { i18n, payload, user },
    visibleEntities,
  } = initPageResult;

  if (!user) {
    redirect('/admin/login');
  }

  const templateProps = {
    i18n,
    locale,
    params,
    payload,
    permissions,
    req,
    searchParams,
    user,
    visibleEntities: {
      collections: visibleEntities?.collections,
      globals: visibleEntities?.globals,
    },
  };

  if (!hasRole(user, ['super_admin', 'finance', 'operations'])) {
    return (
      <DefaultTemplate {...templateProps}>
        <div className="mwheba-adm-page">
          <AdminPageHeader title="غير مصرح بالوصول" />
          <div className="mwheba-adm-alert-error" role="alert">
            403 — هذه الصفحة مخصصة للمسؤول المالي والتشغيل ومدير النظام فقط.
          </div>
        </div>
      </DefaultTemplate>
    );
  }

  const canVerifyBankTransfers = hasRole(user, CAN_READ_FINANCE_METRICS_ROLES);
  const bankData = canVerifyBankTransfers
    ? await queryFinanceTransfersPage({ payload, user, searchParams })
    : null;

  return (
    <DefaultTemplate {...templateProps}>
      <FinanceOpsClient
        canVerifyBankTransfers={canVerifyBankTransfers}
        bankData={bankData}
      />
    </DefaultTemplate>
  );
}
