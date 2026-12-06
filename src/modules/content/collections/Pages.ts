import type { CollectionConfig } from 'payload';
import { hasRole } from '../../identity/access/roles';
import { pageBlocks } from '../blocks';
import { generatePreviewToken } from '../lib/previewTokens';

export const Pages: CollectionConfig = {
  slug: 'pages',
  labels: {
    singular: { ar: 'صفحة', en: 'Page' },
    plural: { ar: 'الصفحات', en: 'Pages' },
  },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'slug', '_status', 'updatedAt'],
    description: {
      ar: 'إدارة صفحات الموقع والمحتوى الثنائي اللغة',
      en: 'Manage bilingual storefront pages and blocks.',
    },
    preview: (doc, { locale }) => {
      const slug = doc?.slug === 'home' ? '' : (doc?.slug as string) || '';
      const token = generatePreviewToken({ slug, locale });
      return `/api/preview?token=${token}&slug=${encodeURIComponent(slug)}&locale=${encodeURIComponent(locale)}`;
    },
  },
  versions: {
    drafts: true,
  },
  access: {
    read: ({ req }) => {
      if (hasRole(req.user, ['super_admin', 'marketer'])) {
        return true;
      }
      return {
        _status: {
          equals: 'published',
        },
      };
    },
    create: ({ req }) => hasRole(req.user, ['super_admin', 'marketer']),
    update: ({ req }) => hasRole(req.user, ['super_admin', 'marketer']),
    delete: ({ req }) => hasRole(req.user, ['super_admin']),
  },
  fields: [
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      label: { ar: 'مسار الصفحة (Slug)', en: 'URL Slug (e.g. "home", "about", "services")' },
      admin: {
        position: 'sidebar',
        description: {
          ar: 'معرّف الرابط الخاص بالصفحة. استخدم "home" للصفحة الرئيسية.',
          en: 'URL identifier for this page. Use "home" for the landing page.',
        },
      },
    },
    {
      name: 'sourceOrigin',
      type: 'select',
      label: { ar: 'مصدر المحتوى', en: 'Source Origin' },
      defaultValue: 'legacy_site_audit_verified',
      options: [
        { label: { ar: 'نصوص معتمدة وموثقة من تدقيق الموقع السابق', en: 'Legacy Site Audit Verified' }, value: 'legacy_site_audit_verified' },
        { label: { ar: 'مسودة صفحة جديدة قيد المراجعة', en: 'New Draft Page' }, value: 'new_draft_page' },
      ],
      admin: {
        position: 'sidebar',
        description: {
          ar: 'مصدر محتوى الصفحة ومرجعية التدقيق.',
          en: 'Page content origin and audit reference.',
        },
      },
    },
    {
      name: 'sourceReference',
      type: 'text',
      label: { ar: 'مرجع التوثيق', en: 'Source Reference' },
      admin: {
        position: 'sidebar',
        description: {
          ar: 'مرجع التوثيق من تقرير تدقيق المحتوى.',
          en: 'Documentation reference from the content audit report.',
        },
      },
    },
    {
      name: 'approvalStatus',
      type: 'select',
      label: { ar: 'حالة الاعتماد', en: 'Approval Status' },
      defaultValue: 'verified_from_v1',
      options: [
        { label: { ar: 'موثق ومعتمد من نصوص الوكالة السابقة', en: 'Verified from v1' }, value: 'verified_from_v1' },
        { label: { ar: 'قيد مراجعة المالك', en: 'Pending Owner Review' }, value: 'pending_owner_review' },
      ],
      admin: {
        position: 'sidebar',
        description: {
          ar: 'حالة الاعتماد التحريري للمحتوى.',
          en: 'Editorial approval status.',
        },
      },
    },
    {
      type: 'tabs',
      tabs: [
        {
          label: { ar: 'محتوى الصفحة', en: 'Page Content' },
          fields: [
            {
              name: 'title',
              type: 'text',
              required: true,
              localized: true,
              label: { ar: 'عنوان الصفحة', en: 'Page Title' },
            },
            {
              name: 'layout',
              type: 'blocks',
              localized: true,
              label: { ar: 'أقسام ومحتوى الصفحة', en: 'Page Content Blocks' },
              blocks: pageBlocks,
              admin: {
                initCollapsed: true,
              },
            },
          ],
        },
        {
          label: { ar: 'تحسين محركات البحث (SEO)', en: 'SEO' },
          fields: [
            {
              name: 'meta',
              type: 'group',
              label: { ar: 'تحسين محركات البحث (SEO)', en: 'SEO & Search Engine Metadata' },
              fields: [
                {
                  name: 'title',
                  type: 'text',
                  localized: true,
                  label: { ar: 'عنوان الميتا', en: 'Meta Title' },
                },
                {
                  name: 'description',
                  type: 'textarea',
                  localized: true,
                  label: { ar: 'وصف الميتا', en: 'Meta Description' },
                },
                {
                  name: 'image',
                  type: 'upload',
                  relationTo: 'media',
                  label: { ar: 'صورة المشاركة (OpenGraph)', en: 'OpenGraph Share Image' },
                },
                {
                  name: 'noIndex',
                  type: 'checkbox',
                  defaultValue: false,
                  label: { ar: 'منع الأرشفة (noindex)', en: 'Prevent Search Engines from Indexing (noindex)' },
                },
              ],
            },
          ],
        },
      ],
    },
  ],
};
