'use client';

import React, { useEffect } from 'react';
import styles from '@/modules/admin/styles/admin.module.css';

export interface ActionDrawerProps {
  open: boolean;
  title: string;
  subtitle?: string;
  size?: 'default' | 'wide';
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * Reusable accessible slide-over drawer for inspecting items and running
 * operational actions without full-page navigation.
 */
export function ActionDrawer({
  open,
  title,
  subtitle,
  size = 'default',
  onClose,
  children,
}: ActionDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className={styles.drawerBackdrop} onClick={onClose} role="presentation">
      <div
        className={`${styles.drawer}${size === 'wide' ? ` ${styles.drawerWide}` : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
      >
        <header className={styles.drawerHeader}>
          <div>
            <h2 className={styles.drawerTitle}>{title}</h2>
            {subtitle ? <p className={styles.drawerSubtitle}>{subtitle}</p> : null}
          </div>
          <button
            type="button"
            className={`${styles.btn} ${styles.btnSecondary}`}
            onClick={onClose}
            aria-label="إغلاق"
          >
            إغلاق
          </button>
        </header>
        <div className={styles.drawerBody}>{children}</div>
      </div>
    </div>
  );
}
