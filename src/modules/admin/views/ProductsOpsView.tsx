import { DefaultTemplate } from '@payloadcms/next/templates';
import type { AdminViewServerProps } from 'payload';
import React from 'react';
import { hasRole } from '@/modules/identity/access/roles';
import { AdminStepNav } from '../components/AdminStepNav';
import { ProductsOpsClient } from '../components/products/ProductsOpsClient';
import { CAN_READ_PRODUCTS_ROLES } from '../config/navigation';
import { queryProductsOpsPage } from '../services/productsOps';
import { AdminForbiddenView, requireOpsViewSession } from './opsViewTemplate';

/**
 * Custom Arabic RTL Products Catalog & D-018 Inventory view (/admin/ops-products).
 */
export async function ProductsOpsView({
  initPageResult,
  params,
  searchParams,
}: AdminViewServerProps) {
  const { payload, user, templateProps } = requireOpsViewSession({
    initPageResult,
    params,
    searchParams,
  });

  if (!hasRole(user, CAN_READ_PRODUCTS_ROLES)) {
    return (
      <AdminForbiddenView
        templateProps={templateProps}
        message="403 — هذه الصفحة مخصصة لمديري الكتالوج والتشغيل ومدير النظام فقط."
      />
    );
  }

  const data = await queryProductsOpsPage({ payload, user, searchParams });
  const canWriteInventory = hasRole(user, ['super_admin', 'operations']);
  const canEditCatalog = hasRole(user, ['super_admin', 'catalog_manager']);

  return (
    <DefaultTemplate {...templateProps}>
      <AdminStepNav label="المنتجات والمخزون" />
      <ProductsOpsClient
        data={data}
        canWriteInventory={canWriteInventory}
        canEditCatalog={canEditCatalog}
      />
    </DefaultTemplate>
  );
}
