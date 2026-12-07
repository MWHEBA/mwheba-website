import React from 'react';
import styles from '@/modules/admin/styles/adminShell.module.css';

/**
 * Corporate MWHEBA brand lockup rendered on Payload auth screens (Login / Forgot / Reset).
 */
export function AdminBrandLogo() {
  return (
    <div className={styles.brandLogo} dir="rtl">
      <span className={styles.brandLogoMark} aria-hidden="true">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
          <path
            d="M4 19V5L12 13L20 5V19"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span className={styles.brandLogoText}>
        <span className={styles.brandLogoTitle}>MWHEBA</span>
        <span className={styles.brandLogoSub}>لوحة الإدارة والتشغيل</span>
      </span>
    </div>
  );
}
