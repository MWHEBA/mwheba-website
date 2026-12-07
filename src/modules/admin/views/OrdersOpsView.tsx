import { DefaultTemplate } from '@payloadcms/next/templates';
import { redirect } from 'next/navigation';
import type { AdminViewServerProps } from 'payload';
import React from 'react';
import { hasRole } from '@/modules/identity/access/roles';
import { AdminStepNav } from '../components/AdminStepNav';
import { OrdersOpsClient } from '../components/orders/OrdersOpsClient';
import { AdminPageHeader } from '../components/ui';
import styles from '@/modules/admin/styles/admin.module.css';
import { CAN_READ_ORDERS_ROLES } from '../config/navigation';
import { queryOrdersOpsPage } from '../services/ordersOps';

/**
 * Custom Arabic RTL Orders & COD Operations view (/admin/ops-orders).
 */
export async function OrdersOpsView({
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

  if (!hasRole(user, CAN_READ_ORDERS_ROLES)) {
    return (
      <DefaultTemplate {...templateProps}>
        <AdminStepNav label="غير مصرح بالوصول" />
        <div className={styles.page}>
          <AdminPageHeader title="غير مصرح بالوصول" />
          <div className={styles.alertError} role="alert">
            403 — هذه الصفحة مخصصة لأدوار التشغيل والمالية ومدير النظام فقط.
          </div>
        </div>
      </DefaultTemplate>
    );
  }

  const data = await queryOrdersOpsPage({ payload, user, searchParams });
  const canLifecycle = hasRole(user, ['super_admin', 'operations']);
  const canManageReturns = hasRole(user, ['super_admin', 'operations']);
  const canPhysicalJobs = hasRole(user, ['super_admin', 'operations']);

  return (
    <DefaultTemplate {...templateProps}>
      <AdminStepNav label="الطلبات والأوردرات" />
      <OrdersOpsClient
        data={data}
        canLifecycle={canLifecycle}
        canManageReturns={canManageReturns}
        canPhysicalJobs={canPhysicalJobs}
      />
    </DefaultTemplate>
  );
}
