import type { GlobalConfig } from 'payload';
import { hasRole } from '../../identity/access/roles';

export const InquirySettings: GlobalConfig = {
  slug: 'inquiry-settings',
  label: { ar: 'إعدادات الاستفسارات والإشعارات', en: 'Lead Capture & Notification Settings' },
  admin: {
    description: {
      ar: 'ضبط بريد استقبال طلبات التواصل وقوالب إشعارات فريق المبيعات',
      en: 'Configure sales notification recipient and lead email templates.',
    },
  },
  access: {
    read: ({ req }) => hasRole(req.user, ['super_admin', 'marketer']),
    update: ({ req }) => hasRole(req.user, ['super_admin']),
  },
  fields: [
    {
      name: 'recipientEmail',
      type: 'text',
      defaultValue: '',
      required: false,
      label: { ar: 'بريد استقبال إشعارات المبيعات', en: 'Sales Team Notification Recipient Email' },
    },
    {
      name: 'emailSubjectTemplate',
      type: 'text',
      defaultValue: '[New Lead] استفسار مشروع جديد من {{fullName}} ({{companyName}})',
      required: true,
      label: { ar: 'قالب عنوان بريد الإشعار', en: 'Notification Email Subject Template' },
    },
    {
      name: 'emailBodyTemplate',
      type: 'textarea',
      defaultValue: 'تم استلام استفسار مشروع جديد من العميل:\nالاسم: {{fullName}}\nالشركة: {{companyName}}\nالبريد: {{email}}\nالهاتف: {{phone}}\nالخدمة: {{serviceInterest}}\nالميزانية: {{estimatedBudget}}\nالتفاصيل:\n{{projectDetails}}',
      required: true,
      label: { ar: 'قالب نص بريد الإشعار', en: 'Notification Email Body Template' },
    },
    {
      name: 'enableRealDispatch',
      type: 'checkbox',
      defaultValue: false,
      label: { ar: 'تفعيل الإرسال الفعلي للبريد', en: 'Enable Live Real Email Dispatch' },
    },
  ],
};
