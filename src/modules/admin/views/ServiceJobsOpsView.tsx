import { DefaultTemplate } from '@payloadcms/next/templates';
import type { AdminViewServerProps } from 'payload';
import React from 'react';
import { hasRole } from '@/modules/identity/access/roles';
import { AdminStepNav } from '../components/AdminStepNav';
import { ServiceJobsOpsClient } from '../components/fulfillment/ServiceJobsOpsClient';
import { queryServiceJobsOpsPage } from '../services/ordersOps';
import { AdminForbiddenView, requireOpsViewSession } from './opsViewTemplate';

/**
 * Custom Arabic RTL Service Fulfillment queue view (/admin/ops-service-jobs)
 * dedicated to creative_director and super_admin without requiring orders read access.
 */
export async function ServiceJobsOpsView({
  initPageResult,
  params,
  searchParams,
}: AdminViewServerProps) {
  const { payload, user, templateProps } = requireOpsViewSession({
    initPageResult,
    params,
    searchParams,
  });

  if (!hasRole(user, ['super_admin', 'creative_director'])) {
    return (
      <AdminForbiddenView
        templateProps={templateProps}
        message="403 — هذه الصفحة مخصصة للمدير الإبداعي ومدير النظام فقط."
      />
    );
  }

  const data = await queryServiceJobsOpsPage({ payload, user, searchParams });

  return (
    <DefaultTemplate {...templateProps}>
      <AdminStepNav label="مهام الخدمات والـ Briefs" />
      <ServiceJobsOpsClient data={data} />
    </DefaultTemplate>
  );
}
