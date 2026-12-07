import Link from 'next/link';
import React from 'react';
import styles from '@/modules/admin/styles/admin.module.css';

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
      <div className={styles.kpiCardTop}>
        <span className={styles.kpiCardTitle}>{title}</span>
        {icon ? <span className={styles.kpiCardIcon}>{icon}</span> : null}
      </div>
      <div className={styles.kpiCardValue}>{value}</div>
      {subtitle ? <div className={styles.kpiCardMeta}>{subtitle}</div> : null}
    </>
  );

  if (href) {
    return (
      <Link href={href} className={styles.kpiCard}>
        {content}
      </Link>
    );
  }

  return <div className={styles.kpiCard}>{content}</div>;
}
