import React from 'react';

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
    <div className="mwheba-adm-page-header">
      <div>
        <h1 className="mwheba-adm-page-header__title">{title}</h1>
        {subtitle ? <p className="mwheba-adm-page-header__subtitle">{subtitle}</p> : null}
      </div>
      {rightSlot ? <div>{rightSlot}</div> : null}
    </div>
  );
}
