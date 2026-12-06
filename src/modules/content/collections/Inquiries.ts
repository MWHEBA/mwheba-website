import type { CollectionConfig } from 'payload';
import { hasRole } from '../../identity/access/roles';

export const Inquiries: CollectionConfig = {
  slug: 'inquiries',
  labels: {
    singular: { ar: 'استفسار / طلب تواصل', en: 'Lead / Inquiry' },
    plural: { ar: 'الاستفسارات وطلبات التواصل', en: 'Inquiries & Leads' },
  },
  admin: {
    useAsTitle: 'fullName',
    defaultColumns: ['fullName', 'companyName', 'email', 'serviceInterest', 'status', 'emailDeliveryStatus', 'createdAt'],
    description: {
      ar: 'متابعة استفسارات العملاء وطلبات عروض الأسعار وحالة إشعارات البريد',
      en: 'Track incoming customer inquiries, quote leads, and email notification delivery.',
    },
  },
  access: {
    create: () => true,
    read: ({ req }) => hasRole(req.user, ['super_admin', 'marketer']),
    update: ({ req }) => hasRole(req.user, ['super_admin', 'marketer']),
    delete: ({ req }) => hasRole(req.user, ['super_admin']),
  },
  fields: [
    {
      name: 'fullName',
      type: 'text',
      required: true,
      label: { ar: 'الاسم الكامل', en: 'Full Name' },
    },
    {
      name: 'email',
      type: 'email',
      required: true,
      label: { ar: 'البريد الإلكتروني', en: 'Work Email' },
    },
    {
      name: 'phone',
      type: 'text',
      required: true,
      label: { ar: 'رقم الهاتف', en: 'Phone Number' },
    },
    {
      name: 'companyName',
      type: 'text',
      label: { ar: 'اسم الشركة', en: 'Company Name' },
    },
    {
      name: 'serviceInterest',
      type: 'select',
      required: true,
      defaultValue: 'general',
      options: [
        { label: { ar: 'الهوية البصرية والعلامة التجارية', en: 'Branding & Visual Identity' }, value: 'branding' },
        { label: { ar: 'التسويق الرقمي والنمو', en: 'Digital Marketing & Growth' }, value: 'marketing' },
        { label: { ar: 'الهدايا المؤسسية والمطبوعات', en: 'Corporate Merchandise & Executive Gifts' }, value: 'merchandise' },
        { label: { ar: 'الإنتاج المرئي والفيديو', en: 'Media & Video Production' }, value: 'media' },
        { label: { ar: 'استشارة مؤسسية عامة', en: 'General Corporate Consultation' }, value: 'general' },
      ],
      label: { ar: 'الخدمة المطلوبة', en: 'Service Interest' },
    },
    {
      name: 'estimatedBudget',
      type: 'select',
      options: [
        { label: { ar: 'أقل من 50,000 ج.م', en: 'Under 50,000 EGP' }, value: 'under_50k' },
        { label: { ar: '50,000 - 150,000 ج.م', en: '50,000 - 150,000 EGP' }, value: '50k_150k' },
        { label: { ar: '150,000 - 500,000 ج.م', en: '150,000 - 500,000 EGP' }, value: '150k_500k' },
        { label: { ar: 'أكثر من 500,000 ج.م', en: 'Above 500,000 EGP' }, value: 'above_500k' },
        { label: { ar: 'غير محددة / تُناقش مع الفريق', en: 'Undisclosed / Discuss with team' }, value: 'undisclosed' },
      ],
      label: { ar: 'الميزانية التقديرية', en: 'Estimated Budget' },
    },
    {
      name: 'projectDetails',
      type: 'textarea',
      required: true,
      label: { ar: 'تفاصيل المشروع', en: 'Project Details / Scope' },
    },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'new',
      options: [
        { label: { ar: 'جديد', en: 'New Lead' }, value: 'new' },
        { label: { ar: 'قيد المراجعة', en: 'In Review / In Progress' }, value: 'in_progress' },
        { label: { ar: 'تم التواصل', en: 'Client Contacted' }, value: 'contacted' },
        { label: { ar: 'مغلق / محوّل', en: 'Closed / Converted' }, value: 'closed' },
        { label: { ar: 'رسالة مزعجة', en: 'Spam / Filtered' }, value: 'spam' },
      ],
      label: { ar: 'حالة الطلب', en: 'Lead Status' },
      admin: {
        components: {
          Cell: '@/modules/admin/components/cells/StatusBadgeCell#StatusBadgeCell',
        },
      },
    },
    {
      name: 'ipAddress',
      type: 'text',
      label: { ar: 'عنوان الـ IP', en: 'Submitter IP Address' },
      admin: {
        readOnly: true,
      },
    },
    {
      name: 'emailDeliveryStatus',
      type: 'select',
      defaultValue: 'pending',
      options: [
        { label: { ar: 'بانتظار الإرسال', en: 'Pending' }, value: 'pending' },
        { label: { ar: 'تم الإرسال', en: 'Sent Successfully' }, value: 'sent' },
        { label: { ar: 'فشل الإرسال', en: 'Failed (Flagged for Retry)' }, value: 'failed' },
        { label: { ar: 'متابعة يدوية', en: 'Requires Manual Follow-up' }, value: 'requires_manual_followup' },
        { label: { ar: 'تخطي (وضع المراجعة)', en: 'Skipped (Review Mode Active)' }, value: 'skipped_review_mode' },
      ],
      label: { ar: 'حالة إشعار البريد', en: 'Email Notification Status' },
      admin: {
        components: {
          Cell: '@/modules/admin/components/cells/StatusBadgeCell#StatusBadgeCell',
        },
      },
    },
    {
      name: 'emailDeliveryError',
      type: 'textarea',
      label: { ar: 'سجل خطأ الإرسال', en: 'Email Delivery Error Log' },
    },
    {
      name: 'emailDeliveryAttempts',
      type: 'number',
      defaultValue: 0,
      label: { ar: 'محاولات الإرسال', en: 'Delivery Attempts' },
    },
    {
      name: 'emailDeliveredAt',
      type: 'date',
      label: { ar: 'تاريخ الإرسال', en: 'Delivered At' },
    },
    {
      name: 'emailRecipient',
      type: 'text',
      label: { ar: 'المستلم المُبلّغ', en: 'Notified Recipient' },
    },
    {
      name: 'notes',
      type: 'textarea',
      label: { ar: 'ملاحظات المبيعات الداخلية', en: 'Internal Sales Notes' },
    },
  ],
};
