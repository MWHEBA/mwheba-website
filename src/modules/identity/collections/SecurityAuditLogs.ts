import type { CollectionConfig } from 'payload';
import { hasRole, isAdmin } from '../access/roles';

/**
 * Append-only security audit log collection.
 * External API writes, updates, and deletes are strictly forbidden;
 * entries are created exclusively by trusted server-side security hooks and services.
 */
export const SecurityAuditLogs: CollectionConfig = {
  slug: 'security-audit-logs',
  labels: {
    singular: { ar: 'سجل أمان', en: 'Security Audit Log' },
    plural: { ar: 'سجل الأمان والتدقيق', en: 'Security Audit Logs' },
  },
  admin: {
    useAsTitle: 'event',
    defaultColumns: ['event', 'severity', 'actorEmail', 'ipAddress', 'createdAt'],
    group: 'Security',
    description: {
      ar: 'سجل تدقيق أمني غير قابل للتعديل لعمليات الدخول والصلاحيات والحماية',
      en: 'Append-only security audit log for authentication, role changes, and rate limits.',
    },
    hidden: ({ user }) => !hasRole(user, ['super_admin']),
  },
  access: {
    read: isAdmin,
    create: () => false,
    update: () => false,
    delete: () => false,
  },
  fields: [
    {
      name: 'event',
      type: 'select',
      label: { ar: 'الحدث', en: 'Event' },
      required: true,
      index: true,
      options: [
        { label: { ar: 'نجاح تسجيل الدخول', en: 'Login Success' }, value: 'login_success' },
        { label: { ar: 'فشل تسجيل الدخول', en: 'Login Failed' }, value: 'login_failed' },
        { label: { ar: 'قفل الحساب', en: 'Account Locked' }, value: 'account_locked' },
        { label: { ar: 'تسجيل الخروج', en: 'Logout' }, value: 'logout' },
        { label: { ar: 'طلب إعادة تعيين كلمة المرور', en: 'Password Reset Requested' }, value: 'password_reset_requested' },
        { label: { ar: 'إتمام إعادة تعيين كلمة المرور', en: 'Password Reset Completed' }, value: 'password_reset_completed' },
        { label: { ar: 'تغيير كلمة المرور', en: 'Password Changed' }, value: 'password_changed' },
        { label: { ar: 'تغيير الصلاحيات', en: 'Role Changed' }, value: 'role_changed' },
        { label: { ar: 'إلغاء الجلسات', en: 'Sessions Revoked' }, value: 'sessions_revoked' },
        { label: { ar: 'نجاح التحقق الإضافي', en: 'Step-Up Succeeded' }, value: 'step_up_succeeded' },
        { label: { ar: 'فشل التحقق الإضافي', en: 'Step-Up Failed' }, value: 'step_up_failed' },
        { label: { ar: 'حظر تجاوز الحد المسموح', en: 'Rate Limit Blocked' }, value: 'rate_limit_blocked' },
        { label: { ar: 'رفض الوصول', en: 'Access Denied' }, value: 'access_denied' },
      ],
    },
    {
      name: 'severity',
      type: 'select',
      label: { ar: 'درجة الأهمية', en: 'Severity' },
      required: true,
      defaultValue: 'info',
      index: true,
      options: [
        { label: { ar: 'معلومة', en: 'Info' }, value: 'info' },
        { label: { ar: 'تحذير', en: 'Warning' }, value: 'warn' },
        { label: { ar: 'حرج', en: 'Critical' }, value: 'critical' },
      ],
      admin: {
        components: {
          Cell: '@/modules/admin/components/cells/StatusBadgeCell#StatusBadgeCell',
        },
      },
    },
    {
      name: 'actorId',
      type: 'number',
      label: { ar: 'معرّف المنفّذ', en: 'Actor ID' },
      index: true,
    },
    {
      name: 'actorEmail',
      type: 'text',
      label: { ar: 'بريد المنفّذ', en: 'Actor Email' },
      index: true,
    },
    {
      name: 'targetUserId',
      type: 'number',
      label: { ar: 'معرّف المستخدم المستهدف', en: 'Target User ID' },
      index: true,
    },
    {
      name: 'ipAddress',
      type: 'text',
      label: { ar: 'عنوان IP', en: 'IP Address' },
    },
    {
      name: 'userAgent',
      type: 'text',
      label: { ar: 'متصفح / وكيل المستخدم', en: 'User Agent' },
    },
    {
      name: 'route',
      type: 'text',
      label: { ar: 'المسار', en: 'Route' },
    },
    {
      name: 'metadata',
      type: 'json',
      label: { ar: 'بيانات إضافية (JSON)', en: 'Metadata' },
    },
  ],
};
