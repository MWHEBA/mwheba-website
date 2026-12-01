import Link from 'next/link';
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
    <section className="mwheba-adm-card">
      <header className="mwheba-adm-card__header">
        <div>
          <div className="mwheba-adm-card__title-wrap">
            {icon}
            <h2 className="mwheba-adm-card__title">{title}</h2>
          </div>
          {subtitle ? <p className="mwheba-adm-card__subtitle">{subtitle}</p> : null}
        </div>
        {headerAction ? <div>{headerAction}</div> : null}
      </header>
      <div className={noPadding ? undefined : 'mwheba-adm-card__body'}>{children}</div>
      {footerLink ? (
        <footer className="mwheba-adm-card__footer">
          <Link href={footerLink.href} className="mwheba-adm-card__footer-link">
            {footerLink.label}
          </Link>
        </footer>
      ) : null}
    </section>
  );
}
