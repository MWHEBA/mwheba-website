import { DefaultTemplate } from '@payloadcms/next/templates';
import { redirect } from 'next/navigation';
import type { AdminViewServerProps } from 'payload';
import React from 'react';
import { AdminStepNav } from '../components/AdminStepNav';
import { AdminPageHeader } from '../components/ui';
import styles from '@/modules/admin/styles/admin.module.css';

/**
 * Authenticates an admin OpsView request and builds Payload DefaultTemplate props.
 */
export function requireOpsViewSession({
  initPageResult,
  params,
  searchParams,
}: Pick<AdminViewServerProps, 'initPageResult' | 'params' | 'searchParams'>) {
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

  return { payload, user, templateProps };
}

type OpsTemplateProps = ReturnType<typeof requireOpsViewSession>['templateProps'];

/**
 * Shared 403 unauthorized view rendered by role-gated admin OpsViews.
 */
export function AdminForbiddenView({
  templateProps,
  message,
}: {
  templateProps: OpsTemplateProps;
  message: string;
}) {
  return (
    <DefaultTemplate {...templateProps}>
      <AdminStepNav label="غير مصرح بالوصول" />
      <div className={styles.page}>
        <AdminPageHeader title="غير مصرح بالوصول" />
        <div className={styles.alertError} role="alert">
          {message}
        </div>
      </div>
    </DefaultTemplate>
  );
}
