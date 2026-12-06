import { DefaultTemplate } from '@payloadcms/next/templates';
import { redirect } from 'next/navigation';
import type { AdminViewServerProps } from 'payload';
import React from 'react';
import type { User } from '@/payload-types';
import { AdminAccountClient } from '../components/account/AdminAccountClient';
import { AdminStepNav } from '../components/AdminStepNav';
import { getPrimaryRoleLabelAr } from '../config/navigation';

/**
 * Unified Arabic RTL Account view (/admin/account) replacing Payload's default Account view.
 */
export async function AccountView({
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

  const typedUser = user as User;
  const roles = Array.isArray(typedUser.roles) ? typedUser.roles.map(String) : [];

  return (
    <DefaultTemplate
      i18n={i18n}
      locale={locale}
      params={params}
      payload={payload}
      permissions={permissions}
      req={req}
      searchParams={searchParams}
      user={user}
      visibleEntities={{
        collections: visibleEntities?.collections,
        globals: visibleEntities?.globals,
      }}
      viewActions={payload.config.admin.components?.actions}
    >
      <AdminStepNav label="حسابي" />
      <AdminAccountClient
        initialUser={{
          id: typedUser.id,
          email: typedUser.email,
          username: typedUser.username ?? null,
          name: typedUser.name ?? null,
          roles,
        }}
        primaryRoleLabel={getPrimaryRoleLabelAr(typedUser)}
      />
    </DefaultTemplate>
  );
}
