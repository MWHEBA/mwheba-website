import { DefaultTemplate } from '@payloadcms/next/templates';
import { redirect } from 'next/navigation';
import type { AdminViewServerProps } from 'payload';
import React from 'react';
import { hasRole } from '@/modules/identity/access/roles';
import { ProductsOpsClient } from '../components/products/ProductsOpsClient';
import { AdminPageHeader } from '../components/ui';
import { CAN_READ_PRODUCTS_ROLES } from '../config/navigation';
import { queryProductsOpsPage } from '../services/productsOps';

/**
 * Custom Arabic RTL Products Catalog & D-018 Inventory view (/admin/ops-products).
 */
export async function ProductsOpsView({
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

  if (!hasRole(user, CAN_READ_PRODUCTS_ROLES)) {
    return (
      <DefaultTemplate {...templateProps}>
        <div className="mwheba-adm-page">
          <AdminPageHeader title="غير مصرح بالوصول" />
          <div className="mwheba-adm-alert-error" role="alert">
            403 — هذه الصفحة مخصصة لمديري الكتالوج والتشغيل ومدير النظام فقط.
          </div>
        </div>
      </DefaultTemplate>
    );
  }

  const data = await queryProductsOpsPage({ payload, user, searchParams });
  const canWriteInventory = hasRole(user, ['super_admin', 'operations']);
  const canEditCatalog = hasRole(user, ['super_admin', 'catalog_manager']);

  return (
    <DefaultTemplate {...templateProps}>
      <ProductsOpsClient
        data={data}
        canWriteInventory={canWriteInventory}
        canEditCatalog={canEditCatalog}
      />
    </DefaultTemplate>
  );
}
