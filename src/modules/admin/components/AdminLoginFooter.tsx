import Link from 'next/link';
import React from 'react';

/**
 * Arabic RTL footer link and agency note rendered below the Payload login form.
 */
export function AdminLoginFooter() {
  return (
    <div className="mwheba-adm-login-footer" dir="rtl">
      <Link href="/ar" className="mwheba-adm-login-footer__link">
        العودة إلى الموقع الرئيسي
      </Link>
      <span className="mwheba-adm-login-footer__meta">
        MWHEBA Agency — نظام الإدارة والتشغيل
      </span>
    </div>
  );
}
