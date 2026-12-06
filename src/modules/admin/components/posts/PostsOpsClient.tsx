'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React from 'react';
import {
  AdminPageHeader,
  DataTable,
  FilterBar,
  PaginationBar,
  SectionCard,
  StatusBadge,
  type DataTableColumn,
  type FilterField,
} from '../ui';
import { formatArabicDate } from '../../lib/formatters';
import {
  BLOG_CATEGORY_LABELS_AR,
  formatPostCategoryAr,
  formatPostStateAr,
  type PostOpsRow,
  type PostsOpsPageResult,
} from '../../services/postsOps';

const POST_FILTER_FIELDS: FilterField[] = [
  {
    key: 'category',
    label: 'كل التصنيفات',
    options: Object.entries(BLOG_CATEGORY_LABELS_AR).map(([value, label]) => ({
      value,
      label,
    })),
  },
  {
    key: 'status',
    label: 'كل الحالات',
    options: [
      { label: 'منشور', value: 'published' },
      { label: 'مسودة', value: 'draft' },
    ],
  },
];

export function PostsOpsClient({ data }: { data: PostsOpsPageResult }) {
  const router = useRouter();

  function pushQuery(next: Record<string, string | number | undefined>) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(next)) {
      if (v !== undefined && String(v).trim() !== '') {
        qs.set(k, String(v));
      }
    }
    const query = qs.toString();
    router.push(query ? `/admin/ops-posts?${query}` : '/admin/ops-posts');
  }

  const columns: DataTableColumn<PostOpsRow>[] = [
    {
      key: 'title',
      header: 'عنوان المقال والرابط',
      render: (row) => (
        <div>
          <div className="mwheba-adm-item-row__title">{row.title}</div>
          <div className="mwheba-adm-item-row__meta">{row.slug ? `/blog/${row.slug}` : 'بدون رابط'}</div>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'التصنيف',
      render: (row) => formatPostCategoryAr(row.category),
    },
    {
      key: 'author',
      header: 'الكاتب',
      render: (row) => row.author,
    },
    {
      key: 'publishState',
      header: 'حالة النشر',
      render: (row) => {
        const badge = formatPostStateAr(row.publishState);
        return <StatusBadge label={badge.label} tone={badge.tone} />;
      },
    },
    {
      key: 'updatedAt',
      header: 'آخر تحديث',
      render: (row) => formatArabicDate(row.updatedAt),
    },
    {
      key: 'actions',
      header: 'إجراء',
      render: (row) => (
        <div className="mwheba-adm-pagination__actions">
          <Link
            href={`/admin/collections/blog-posts/${row.id}`}
            className="mwheba-adm-btn mwheba-adm-btn--primary"
          >
            تحرير / نشر
          </Link>
          {row.hasPublishedVersion && row.slug ? (
            <Link
              href={`/ar/blog/${encodeURIComponent(row.slug)}`}
              target="_blank"
              rel="noreferrer"
              className="mwheba-adm-btn mwheba-adm-btn--secondary"
            >
              معاينة
            </Link>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="mwheba-adm-page">
      <AdminPageHeader
        title="إدارة المقالات والمدونة"
        subtitle="إدارة مقالات المدونة ثنائية اللغة ومراجعة المسودات؛ يتم النشر والاعتماد عبر المحرر الكامل لحماية النسخ ثنائية اللغة."
        rightSlot={
          <Link href="/admin/collections/blog-posts/create" className="mwheba-adm-btn mwheba-adm-btn--primary">
            + إضافة مقال جديد
          </Link>
        }
      />

      <SectionCard title="تصفية المقالات">
        <FilterBar
          searchPlaceholder="ابحث بعنوان المقال، الرابط (slug)، أو الكاتب..."
          initialSearch={data.filters.search}
          fields={POST_FILTER_FIELDS}
          initialValues={{
            category: data.filters.category,
            status: data.filters.status,
          }}
          onApply={(values) => pushQuery({ ...values, page: 1 })}
          onReset={() => router.push('/admin/ops-posts')}
        />
      </SectionCard>

      <SectionCard title="قائمة المقالات" noPadding>
        {data.unavailable ? (
          <div className="mwheba-adm-table-empty">تعذر تحميل المقالات حالياً.</div>
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={data.docs}
              getRowKey={(row) => row.id}
              emptyMessage="لا توجد مقالات مطابقة."
            />
            <PaginationBar
              page={data.page}
              totalPages={data.totalPages}
              totalDocs={data.totalDocs}
              onPageChange={(nextPage) =>
                pushQuery({
                  search: data.filters.search,
                  category: data.filters.category,
                  status: data.filters.status,
                  page: nextPage,
                })
              }
            />
          </>
        )}
      </SectionCard>
    </div>
  );
}
