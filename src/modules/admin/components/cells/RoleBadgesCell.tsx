import type { DefaultServerCellComponentProps } from 'payload';
import React from 'react';
import type { UserRole } from '@/modules/identity/access/roles';
import { ROLE_LABELS_AR } from '../../config/navigation';
import { StatusBadge } from '../ui/StatusBadge';
import styles from '@/modules/admin/styles/admin.module.css';

/**
 * Shared server cell rendering a user's roles array as unified Arabic StatusBadge pills.
 */
export function RoleBadgesCell({ cellData }: DefaultServerCellComponentProps) {
  const roles = Array.isArray(cellData)
    ? cellData.filter((value): value is string => typeof value === 'string' && value.length > 0)
    : typeof cellData === 'string' && cellData.length > 0
      ? [cellData]
      : [];

  if (roles.length === 0) {
    return <span>—</span>;
  }

  return (
    <div className={styles.badgeRow}>
      {roles.map((role) => (
        <StatusBadge
          key={role}
          label={ROLE_LABELS_AR[role as UserRole] ?? role}
          tone={role === 'super_admin' ? 'info' : 'neutral'}
        />
      ))}
    </div>
  );
}
