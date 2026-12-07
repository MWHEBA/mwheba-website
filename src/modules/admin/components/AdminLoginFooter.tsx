import Link from 'next/link';
import React from 'react';
import styles from '@/modules/admin/styles/adminShell.module.css';

/**
 * Arabic RTL footer link and agency note rendered below the Payload login form.
 */
export function AdminLoginFooter() {
  return (
    <div className={styles.loginFooter} dir="rtl">
      <Link href="/ar" className={styles.loginFooterLink}>
        العودة إلى الموقع الرئيسي
      </Link>
      <span className={styles.loginFooterMeta}>
        MWHEBA Agency — نظام الإدارة والتشغيل
      </span>
    </div>
  );
}
