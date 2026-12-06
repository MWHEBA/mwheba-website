import { DefaultTemplate } from '@payloadcms/next/templates';
import { redirect } from 'next/navigation';
import type { AdminViewServerProps } from 'payload';
import React from 'react';
import { hasRole } from '@/modules/identity/access/roles';
import { AdminStepNav } from '../components/AdminStepNav';
import { PostsOpsClient } from '../components/posts/PostsOpsClient';
import { AdminPageHeader } from '../components/ui';
import { CAN_READ_POSTS_ROLES } from '../config/navigation';
import { queryPostsOpsPage } from '../services/postsOps';

/**
 * Custom Arabic RTL Blog Management view (/admin/ops-posts) for marketer & super_admin.
 */
export async function PostsOpsView({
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

  if (!hasRole(user, CAN_READ_POSTS_ROLES)) {
    return (
      <DefaultTemplate {...templateProps}>
        <AdminStepNav label="غير مصرح بالوصول" />
        <div className="mwheba-adm-page">
          <AdminPageHeader title="غير مصرح بالوصول" />
          <div className="mwheba-adm-alert-error" role="alert">
            403 — هذه الصفحة مخصصة لمسؤول التسويق والمحتوى ومدير النظام فقط.
          </div>
        </div>
      </DefaultTemplate>
    );
  }

  const data = await queryPostsOpsPage({ payload, user, searchParams });

  return (
    <DefaultTemplate {...templateProps}>
      <AdminStepNav label="المقالات" />
      <PostsOpsClient data={data} />
    </DefaultTemplate>
  );
}
