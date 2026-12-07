import Link from 'next/link';
import styles from '@/modules/admin/styles/admin.module.css';
import React from 'react';

export interface SectionCardProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  headerAction?: React.ReactNode;
  footerLink?: { label: string; href: string };
  noPadding?: boolean;
  children: React.ReactNode;
}

/**
 * Reusable admin section container with optional header action and footer navigation link.
 */
export function SectionCard({
  title,
  subtitle,
  icon,
  headerAction,
  footerLink,
  noPadding = false,
  children,
}: SectionCardProps) {
  return (
    <section className={styles.card}>
      <header className={styles.cardHeader}>
        <div>
          <div className={styles.cardTitleWrap}>
            {icon}
            <h2 className={styles.cardTitle}>{title}</h2>
          </div>
          {subtitle ? <p className={styles.cardSubtitle}>{subtitle}</p> : null}
        </div>
        {headerAction ? <div>{headerAction}</div> : null}
      </header>
      <div className={noPadding ? undefined : styles.cardBody}>{children}</div>
      {footerLink ? (
        <footer className={styles.cardFooter}>
          <Link href={footerLink.href} className={styles.cardFooterLink}>
            {footerLink.label}
          </Link>
        </footer>
      ) : null}
    </section>
  );
}
