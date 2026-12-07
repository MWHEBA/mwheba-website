import React from 'react';
import styles from '@/modules/admin/styles/adminShell.module.css';

/**
 * Compact 18x18 MWHEBA monogram matching Payload's .step-nav__home box.
 */
export function AdminBrandIcon() {
  return (
    <svg
      className={styles.brandIcon}
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M4 19V5L12 13L20 5V19"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
