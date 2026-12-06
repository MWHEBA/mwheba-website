import type { CollectionConfig } from 'payload';
import { hasRole } from '../../identity/access/roles';
import { generatePreviewToken } from '../lib/previewTokens';

export const PortfolioProjects: CollectionConfig = {
  slug: 'portfolio-projects',
  labels: {
    singular: { ar: 'مشروع', en: 'Portfolio Project' },
    plural: { ar: 'معرض الأعمال', en: 'Portfolio Projects' },
  },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'clientName', 'serviceCategory', '_status', 'updatedAt'],
    description: {
      ar: 'عرض وتوثيق مشاريع الوكالة ودراسات الحالة ونتائج العملاء',
      en: 'Manage agency showcase case studies, client outcomes, and visual galleries.',
    },
    preview: (doc, { locale }) => {
      const slug = (doc?.slug as string) || '';
      const token = generatePreviewToken({ slug: `portfolio/${slug}`, locale });
      return `/api/preview?token=${token}&slug=${encodeURIComponent(`portfolio/${slug}`)}&locale=${encodeURIComponent(locale)}`;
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
      name: 'title',
      type: 'text',
      required: true,
      localized: true,
      label: { ar: 'عنوان المشروع', en: 'Project Title' },
    },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      label: { ar: 'معرّف الرابط (Slug)', en: 'URL Identifier (e.g. "techcorp-brand-transformation")' },
      admin: { position: 'sidebar' },
    },
    {
      name: 'clientName',
      type: 'text',
      required: true,
      localized: true,
      label: { ar: 'اسم العميل / المؤسسة', en: 'Client Name / Enterprise' },
    },
    {
      name: 'industry',
      type: 'text',
      localized: true,
      label: { ar: 'القطاع / المجال', en: 'Industry / Sector (e.g. Fintech, Healthcare, Luxury)' },
    },
    {
      name: 'serviceCategory',
      type: 'select',
      required: true,
      defaultValue: 'branding',
      options: [
        { label: { ar: 'الهوية البصرية والعلامة التجارية', en: 'Branding & Identity' }, value: 'branding' },
        { label: { ar: 'التسويق الرقمي والنمو', en: 'Digital Marketing' }, value: 'digital_marketing' },
        { label: { ar: 'الهدايا المؤسسية والمطبوعات', en: 'Corporate Gifts' }, value: 'corporate_gifts' },
        { label: { ar: 'الإنتاج المرئي والإعلامي', en: 'Media & Video' }, value: 'media_production' },
      ],
      label: { ar: 'التصنيف الرئيسي للخدمة', en: 'Primary Service Category' },
      admin: { position: 'sidebar' },
    },
    {
      name: 'projectDate',
      type: 'text',
      label: { ar: 'تاريخ / فترة التنفيذ', en: 'Execution Timeline / Year (e.g. "2026", "Q1 2026")' },
      admin: { position: 'sidebar' },
    },
    {
      name: 'featured',
      type: 'checkbox',
      defaultValue: false,
      label: { ar: 'تمييز في المعرض الرئيسي', en: 'Highlight in Featured Showcase' },
      admin: { position: 'sidebar' },
    },
    {
      name: 'summary',
      type: 'textarea',
      required: true,
      localized: true,
      label: { ar: 'ملخص المشروع والتحدي', en: 'Executive Summary / Business Challenge' },
    },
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
      label: { ar: 'النص البديل لصورة الغلاف', en: 'Cover Image Alt Text (Required for Accessibility & SEO)' },
    },
    {
      name: 'deliverables',
      type: 'array',
      localized: true,
      label: { ar: 'المخرجات الرئيسية', en: 'Key Deliverables' },
      labels: {
        singular: { ar: 'مخرج', en: 'Deliverable' },
        plural: { ar: 'المخرجات الرئيسية', en: 'Key Deliverables' },
      },
      fields: [
        {
          name: 'item',
          type: 'text',
          required: true,
          label: { ar: 'اسم المخرج', en: 'Deliverable Name' },
        },
      ],
    },
    {
      name: 'results',
      type: 'array',
      localized: true,
      label: { ar: 'النتائج ومؤشرات الأداء', en: 'Business Outcomes & ROI Metrics' },
      labels: {
        singular: { ar: 'مؤشر أداء', en: 'Outcome Metric' },
        plural: { ar: 'النتائج ومؤشرات الأداء', en: 'Business Outcomes & ROI Metrics' },
      },
      fields: [
        {
          name: 'metric',
          type: 'text',
          required: true,
          label: { ar: 'قيمة المؤشر', en: 'Metric Value (e.g. "+240%", "3.5x", "120K+")' },
        },
        {
          name: 'label',
          type: 'text',
          required: true,
          label: { ar: 'وصف المؤشر', en: 'Metric Description' },
        },
      ],
    },
    {
      name: 'narrative',
      type: 'textarea',
      localized: true,
      label: { ar: 'قصة التنفيذ ودراسة الحالة', en: 'Case Study Narrative Story & Strategic Execution' },
    },
    {
      name: 'sourceOrigin',
      type: 'select',
      label: { ar: 'مصدر الدراسة', en: 'Source Origin' },
      defaultValue: 'case_study_draft_pending_owner_data',
      options: [
        { label: { ar: 'شعار عميل موثق + مسودة قيد اعتماد المالك', en: 'Draft Pending Owner Data' }, value: 'case_study_draft_pending_owner_data' },
        { label: { ar: 'دراسة حالة حقيقية معتمدة بأرقام موثقة', en: 'Verified & Documented Case Study' }, value: 'verified_case_study' },
      ],
      admin: {
        description: {
          ar: 'مصدر دراسة الحالة والتحقق من واقعية الأرقام والمخرجات.',
          en: 'Case study origin and metrics verification.',
        },
      },
    },
    {
      name: 'sourceReference',
      type: 'text',
      label: { ar: 'مرجع التدقيق', en: 'Source Reference' },
      admin: {
        description: {
          ar: 'مرجع التدقيق (مثال: docs/audit/03-content-and-media-audit.md: Section 3.C).',
          en: 'Audit reference path.',
        },
      },
    },
    {
      name: 'approvalStatus',
      type: 'select',
      label: { ar: 'حالة الاعتماد', en: 'Approval Status' },
      defaultValue: 'pending_case_study_data',
      options: [
        { label: { ar: 'معلق بانتظار أرقام وموافقة المالك', en: 'Pending Stakeholder Data' }, value: 'pending_case_study_data' },
        { label: { ar: 'معتمد للنشر', en: 'Approved for Publishing' }, value: 'approved_for_publishing' },
      ],
      admin: {
        position: 'sidebar',
        description: {
          ar: 'حالة الاعتماد قبل النشر.',
          en: 'Pre-publishing approval state.',
        },
      },
    },
    {
      name: 'gallery',
      type: 'array',
      localized: true,
      label: { ar: 'معرض صور المشروع', en: 'Project Visual Gallery' },
      labels: {
        singular: { ar: 'صورة', en: 'Gallery Item' },
        plural: { ar: 'معرض صور المشروع', en: 'Project Visual Gallery' },
      },
      fields: [
        {
          name: 'image',
          type: 'upload',
          relationTo: 'media',
          label: { ar: 'ملف الصورة', en: 'Visual Asset' },
        },
        {
          name: 'imageUrl',
          type: 'text',
          label: { ar: 'رابط الصورة (احتياطي)', en: 'Image URL (Direct / Fallback)' },
        },
        {
          name: 'alt',
          type: 'text',
          required: true,
          label: { ar: 'النص البديل للصورة', en: 'Image Alt Text (SEO & Accessibility)' },
        },
        {
          name: 'caption',
          type: 'text',
          label: { ar: 'تعليق توضيحي', en: 'Caption / Context' },
        },
      ],
    },
  ],
};
