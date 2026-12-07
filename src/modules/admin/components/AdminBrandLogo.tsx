import React from 'react';
import styles from '@/modules/admin/styles/adminShell.module.css';
import { AdminBrandMark } from './AdminIcon';

/**
 * Corporate MWHEBA brand lockup rendered on Payload auth screens (Login / Forgot / Reset).
 */
export function AdminBrandLogo() {
  return (
    <div className={styles.brandLogo} dir="rtl">
      <span className={styles.brandLogoMark} aria-hidden="true">
        <AdminBrandMark size={22} />
      </span>
      <span className={styles.brandLogoText}>
        <span className={styles.brandLogoTitle}>MWHEBA</span>
        <span className={styles.brandLogoSub}>لوحة الإدارة والتشغيل</span>
      </span>
    </div>
  );
}
