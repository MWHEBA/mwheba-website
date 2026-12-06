import React from 'react';

/**
 * Corporate MWHEBA brand lockup rendered on Payload auth screens (Login / Forgot / Reset).
 */
export function AdminBrandLogo() {
  return (
    <div className="mwheba-adm-brand-logo" dir="rtl">
      <span className="mwheba-adm-brand-logo__mark" aria-hidden="true">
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
      <span className="mwheba-adm-brand-logo__text">
        <span className="mwheba-adm-brand-logo__title">MWHEBA</span>
        <span className="mwheba-adm-brand-logo__sub">لوحة الإدارة والتشغيل</span>
      </span>
    </div>
  );
}
