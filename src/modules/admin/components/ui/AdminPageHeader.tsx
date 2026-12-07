import React from 'react';
import styles from '@/modules/admin/styles/admin.module.css';

export interface AdminPageHeaderProps {
  title: string;
  subtitle?: string;
  rightSlot?: React.ReactNode;
}

/**
 * Shared header for top-level custom admin pages.
 */
export function AdminPageHeader({ title, subtitle, rightSlot }: AdminPageHeaderProps) {
  return (
    <div className={styles.pageHeader}>
      <div>
        <h1 className={styles.pageHeaderTitle}>{title}</h1>
        {subtitle ? <p className={styles.pageHeaderSubtitle}>{subtitle}</p> : null}
      </div>
      {rightSlot ? <div>{rightSlot}</div> : null}
    </div>
  );
}
