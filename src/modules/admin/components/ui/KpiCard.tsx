import Link from 'next/link';
import React from 'react';

export interface KpiCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: React.ReactNode;
  href?: string;
}

/**
 * Shared KPI summary card used across the dashboard overview and module summaries.
 */
export function KpiCard({ title, value, subtitle, icon, href }: KpiCardProps) {
  const content = (
    <>
      <div className="mwheba-adm-kpi-card__top">
        <span className="mwheba-adm-kpi-card__title">{title}</span>
        {icon ? <span className="mwheba-adm-kpi-card__icon">{icon}</span> : null}
      </div>
      <div className="mwheba-adm-kpi-card__value">{value}</div>
      {subtitle ? <div className="mwheba-adm-kpi-card__meta">{subtitle}</div> : null}
    </>
  );

  if (href) {
    return (
      <Link href={href} className="mwheba-adm-kpi-card">
        {content}
      </Link>
    );
  }

  return <div className="mwheba-adm-kpi-card">{content}</div>;
}
