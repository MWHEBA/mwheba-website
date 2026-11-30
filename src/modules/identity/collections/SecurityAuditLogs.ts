import type { CollectionConfig } from 'payload';
import { hasRole, isAdmin } from '../access/roles';

/**
 * Append-only security audit log collection.
 * External API writes, updates, and deletes are strictly forbidden;
 * entries are created exclusively by trusted server-side security hooks and services.
 */
export const SecurityAuditLogs: CollectionConfig = {
  slug: 'security-audit-logs',
  admin: {
    useAsTitle: 'event',
    defaultColumns: ['event', 'severity', 'actorEmail', 'ipAddress', 'createdAt'],
    group: 'Security',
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
      required: true,
      index: true,
      options: [
        { label: 'Login Success', value: 'login_success' },
        { label: 'Login Failed', value: 'login_failed' },
        { label: 'Account Locked', value: 'account_locked' },
        { label: 'Logout', value: 'logout' },
        { label: 'Password Reset Requested', value: 'password_reset_requested' },
        { label: 'Password Reset Completed', value: 'password_reset_completed' },
        { label: 'Password Changed', value: 'password_changed' },
        { label: 'Role Changed', value: 'role_changed' },
        { label: 'Sessions Revoked', value: 'sessions_revoked' },
        { label: 'Step-Up Succeeded', value: 'step_up_succeeded' },
        { label: 'Step-Up Failed', value: 'step_up_failed' },
        { label: 'Rate Limit Blocked', value: 'rate_limit_blocked' },
        { label: 'Access Denied', value: 'access_denied' },
      ],
    },
    {
      name: 'severity',
      type: 'select',
      required: true,
      defaultValue: 'info',
      index: true,
      options: [
        { label: 'Info', value: 'info' },
        { label: 'Warning', value: 'warn' },
        { label: 'Critical', value: 'critical' },
      ],
    },
    {
      name: 'actorId',
      type: 'number',
      index: true,
    },
    {
      name: 'actorEmail',
      type: 'text',
      index: true,
    },
    {
      name: 'targetUserId',
      type: 'number',
      index: true,
    },
    {
      name: 'ipAddress',
      type: 'text',
    },
    {
      name: 'userAgent',
      type: 'text',
    },
    {
      name: 'route',
      type: 'text',
    },
    {
      name: 'metadata',
      type: 'json',
    },
  ],
};
