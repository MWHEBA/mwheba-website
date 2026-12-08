import { DefaultTemplate } from '@payloadcms/next/templates';
import type { AdminViewServerProps } from 'payload';
import React from 'react';
import { hasRole } from '@/modules/identity/access/roles';
import { AdminStepNav } from '../components/AdminStepNav';
import { OrdersOpsClient } from '../components/orders/OrdersOpsClient';
import { CAN_READ_ORDERS_ROLES } from '../config/navigation';
import { queryOrdersOpsPage } from '../services/ordersOps';
import { AdminForbiddenView, requireOpsViewSession } from './opsViewTemplate';

/**
 * Custom Arabic RTL Orders & COD Operations view (/admin/orders).
 */
export async function OrdersOpsView({
  initPageResult,
  params,
  searchParams,
}: AdminViewServerProps) {
  const { payload, user, templateProps } = requireOpsViewSession({
    initPageResult,
    params,
    searchParams,
  });

  if (!hasRole(user, CAN_READ_ORDERS_ROLES)) {
    return (
      <AdminForbiddenView
        templateProps={templateProps}
        message="403 — هذه الصفحة مخصصة لأدوار التشغيل والمالية ومدير النظام فقط."
      />
    );
  }

  const data = await queryOrdersOpsPage({ payload, user, searchParams });
  const canLifecycle = hasRole(user, ['super_admin', 'operations']);
  const canManageReturns = hasRole(user, ['super_admin', 'operations']);
  const canPhysicalJobs = hasRole(user, ['super_admin', 'operations']);
  const showCodQueueTab =
    hasRole(user, ['operations']) && !hasRole(user, ['super_admin', 'finance']);

  return (
    <DefaultTemplate {...templateProps}>
      <AdminStepNav label="الطلبات والأوردرات" />
      <OrdersOpsClient
        data={data}
        canLifecycle={canLifecycle}
        canManageReturns={canManageReturns}
        canPhysicalJobs={canPhysicalJobs}
        showCodQueueTab={showCodQueueTab}
      />
    </DefaultTemplate>
  );
}
