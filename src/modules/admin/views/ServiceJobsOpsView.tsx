import { DefaultTemplate } from '@payloadcms/next/templates';
import { redirect } from 'next/navigation';
import type { AdminViewServerProps } from 'payload';
import React from 'react';
import { hasRole } from '@/modules/identity/access/roles';
import { AdminStepNav } from '../components/AdminStepNav';
import { ServiceJobsOpsClient } from '../components/fulfillment/ServiceJobsOpsClient';
import { AdminPageHeader } from '../components/ui';
import styles from '@/modules/admin/styles/admin.module.css';
import { queryServiceJobsOpsPage } from '../services/ordersOps';

/**
 * Custom Arabic RTL Service Fulfillment queue view (/admin/ops-service-jobs)
 * dedicated to creative_director and super_admin without requiring orders read access.
 */
export async function ServiceJobsOpsView({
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
    viewActions: payload.config.admin.components?.actions,
  };

  if (!hasRole(user, ['super_admin', 'creative_director'])) {
    return (
      <DefaultTemplate {...templateProps}>
        <AdminStepNav label="غير مصرح بالوصول" />
        <div className={styles.page}>
          <AdminPageHeader title="غير مصرح بالوصول" />
          <div className={styles.alertError} role="alert">
            403 — هذه الصفحة مخصصة للمدير الإبداعي ومدير النظام فقط.
          </div>
        </div>
      </DefaultTemplate>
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
