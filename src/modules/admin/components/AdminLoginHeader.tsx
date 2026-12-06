import React from 'react';

/**
 * Arabic RTL heading and staff access subtitle rendered above the Payload login form.
 */
export function AdminLoginHeader() {
  return (
    <div className="mwheba-adm-login-header" dir="rtl">
      <h1 className="mwheba-adm-login-header__title">تسجيل الدخول</h1>
      <p className="mwheba-adm-login-header__subtitle">
        أدخل بيانات حساب فريق العمل للوصول إلى لوحة إدارة MWHEBA.
      </p>
    </div>
  );
}
