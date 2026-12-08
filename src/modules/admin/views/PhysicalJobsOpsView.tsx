import { DefaultTemplate } from '@payloadcms/next/templates';
import type { AdminViewServerProps } from 'payload';
import React from 'react';
import { hasRole } from '@/modules/identity/access/roles';
import { AdminStepNav } from '../components/AdminStepNav';
import { PhysicalJobsOpsClient } from '../components/fulfillment/PhysicalJobsOpsClient';
import { queryPhysicalJobsOpsPage } from '../services/ordersOps';
import { AdminForbiddenView, requireOpsViewSession } from './opsViewTemplate';

/**
 * Custom Arabic RTL Physical Fulfillment queue view (/admin/fulfillment-jobs)
 * dedicated to operations and super_admin.
 */
export async function PhysicalJobsOpsView({
  initPageResult,
  params,
  searchParams,
}: AdminViewServerProps) {
  const { payload, user, templateProps } = requireOpsViewSession({
    initPageResult,
    params,
    searchParams,
  });

  if (!hasRole(user, ['super_admin', 'operations'])) {
    return (
      <AdminForbiddenView
        templateProps={templateProps}
        message="403 — هذه الصفحة مخصصة لفريق التشغيل ومدير النظام فقط."
      />
    );
  }

  const data = await queryPhysicalJobsOpsPage({ payload, user, searchParams });

  return (
    <DefaultTemplate {...templateProps}>
      <AdminStepNav label="مهام التنفيذ المادي" />
      <PhysicalJobsOpsClient data={data} />
    </DefaultTemplate>
  );
}
