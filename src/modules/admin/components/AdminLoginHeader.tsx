import React from 'react';
import styles from '@/modules/admin/styles/adminShell.module.css';

/**
 * Arabic RTL heading and staff access subtitle rendered above the Payload login form.
 */
export function AdminLoginHeader() {
  return (
    <div className={styles.loginHeader} dir="rtl">
      <h1 className={styles.loginHeaderTitle}>تسجيل الدخول</h1>
      <p className={styles.loginHeaderSubtitle}>
        أدخل بيانات حساب فريق العمل للوصول إلى لوحة إدارة MWHEBA.
      </p>
    </div>
  );
}
