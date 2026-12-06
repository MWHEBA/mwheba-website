import type { CollectionConfig } from 'payload';
import { hasRole } from '../../identity/access/roles';
import { generatePreviewToken } from '../lib/previewTokens';

export const BlogPosts: CollectionConfig = {
  slug: 'blog-posts',
  labels: {
    singular: { ar: 'مقال', en: 'Blog Post' },
    plural: { ar: 'المقالات', en: 'Blog Posts' },
  },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'author', 'category', '_status', 'updatedAt'],
    description: {
      ar: 'كتابة وإدارة مقالات المدونة والمحتوى التحريري الثنائي اللغة',
      en: 'Manage bilingual editorial blog articles and SEO metadata.',
    },
    preview: (doc, { locale }) => {
      const slug = (doc?.slug as string) || '';
      const token = generatePreviewToken({ slug: `blog/${slug}`, locale });
      return `/api/preview?token=${token}&slug=${encodeURIComponent(`blog/${slug}`)}&locale=${encodeURIComponent(locale)}`;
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
      label: { ar: 'معرّف الرابط (Slug)', en: 'URL Identifier (e.g. "b2b-corporate-branding-trends-2026")' },
      admin: { position: 'sidebar' },
    },
    {
      name: 'author',
      type: 'text',
      required: true,
      defaultValue: 'فريق موهبة التحريري',
      label: { ar: 'اسم الكاتب', en: 'Author Name' },
      admin: { position: 'sidebar' },
    },
    {
      name: 'publishedAt',
      type: 'text',
      label: { ar: 'تاريخ النشر المعروض', en: 'Publication Date Display (e.g. "نوفمبر 2026", "Nov 2026")' },
      admin: { position: 'sidebar' },
    },
    {
      name: 'category',
      type: 'select',
      required: true,
      defaultValue: 'branding',
      options: [
        { label: { ar: 'الهوية البصرية والعلامة التجارية', en: 'Branding & Identity' }, value: 'branding' },
        { label: { ar: 'التسويق الرقمي واستراتيجيات النمو', en: 'Digital Marketing' }, value: 'marketing' },
        { label: { ar: 'الهدايا المؤسسية والطباعة', en: 'Corporate Gifts & Print' }, value: 'merchandise' },
        { label: { ar: 'الإنتاج الإعلامي والمرئي', en: 'Media & Creative Production' }, value: 'media' },
      ],
      label: { ar: 'تصنيف المقال', en: 'Topic Category' },
      admin: { position: 'sidebar' },
    },
    {
      name: 'readingTimeMinutes',
      type: 'number',
      min: 1,
      defaultValue: 4,
      label: { ar: 'مدة القراءة المقدّرة (دقائق)', en: 'Estimated Reading Time in Minutes' },
      admin: { position: 'sidebar' },
    },
    {
      name: 'approvalStatus',
      type: 'select',
      label: { ar: 'حالة الاعتماد', en: 'Approval Status' },
      defaultValue: 'pending_editorial_review',
      options: [
        { label: { ar: 'قيد مراجعة المالك وهيئة التحرير', en: 'Pending Editorial Review' }, value: 'pending_editorial_review' },
        { label: { ar: 'معتمد للنشر', en: 'Approved for Publishing' }, value: 'approved_for_publishing' },
      ],
      admin: {
        position: 'sidebar',
        description: {
          ar: 'حالة الاعتماد التحريري قبل النشر النهائي.',
          en: 'Pre-publishing editorial approval status.',
        },
      },
    },
    {
      type: 'tabs',
      tabs: [
        {
          label: { ar: 'المحتوى', en: 'Content' },
          fields: [
            {
              name: 'title',
              type: 'text',
              required: true,
              localized: true,
              label: { ar: 'عنوان المقال', en: 'Article Title' },
            },
            {
              name: 'excerpt',
              type: 'textarea',
              required: true,
              localized: true,
              label: { ar: 'الملخص التنفيذي / المقتطف', en: 'Executive Summary / Excerpt' },
            },
            {
              name: 'content',
              type: 'textarea',
              required: true,
              localized: true,
              label: { ar: 'نص المقال الكامل', en: 'Full Article Content Body' },
            },
            {
              name: 'tags',
              type: 'array',
              localized: true,
              label: { ar: 'الوسوم والكلمات المفتاحية', en: 'Topic Tags & Keywords' },
              labels: {
                singular: { ar: 'وسم', en: 'Tag' },
                plural: { ar: 'الوسوم', en: 'Tags' },
              },
              fields: [
                {
                  name: 'tag',
                  type: 'text',
                  required: true,
                  label: { ar: 'الوسم', en: 'Tag Name' },
                },
              ],
            },
          ],
        },
        {
          label: { ar: 'صورة الغلاف', en: 'Cover Image' },
          fields: [
            {
              name: 'coverImage',
              type: 'upload',
              relationTo: 'media',
              label: { ar: 'صورة الغلاف', en: 'Cover Image Asset' },
            },
            {
              name: 'coverImageUrl',
              type: 'text',
              label: { ar: 'رابط صورة الغلاف (احتياطي)', en: 'Cover Image URL (Direct / Fallback)' },
            },
            {
              name: 'coverImageAlt',
              type: 'text',
              required: true,
              localized: true,
              label: { ar: 'النص البديل لصورة الغلاف', en: 'Cover Image Alt Text (SEO & Accessibility)' },
            },
          ],
        },
        {
          label: { ar: 'التوثيق والمصدر', en: 'Source & Audit' },
          fields: [
            {
              name: 'sourceOrigin',
              type: 'select',
              label: { ar: 'مصدر المادة', en: 'Source Origin' },
              defaultValue: 'editorial_review_draft',
              options: [
                { label: { ar: 'مسودة تحريرية مقترحة للمراجعة', en: 'Editorial Proposal Draft' }, value: 'editorial_review_draft' },
                { label: { ar: 'محتوى مُرحّل موثق من الموقع السابق', en: 'Legacy Migrated Content' }, value: 'legacy_migrated' },
              ],
              admin: {
                description: {
                  ar: 'مصدر المادة التحريرية وسند توثيقها.',
                  en: 'Editorial content origin and verification reference.',
                },
              },
            },
            {
              name: 'sourceReference',
              type: 'text',
              label: { ar: 'مرجع التوثيق', en: 'Source Reference' },
              admin: {
                description: {
                  ar: 'رقم وثيقة التدقيق أو مستند المصدر المعتمد.',
                  en: 'Audit reference document.',
                },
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
              label: { ar: 'تحسين محركات البحث (SEO)', en: 'SEO Overrides' },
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
              ],
            },
          ],
        },
      ],
    },
  ],
};
