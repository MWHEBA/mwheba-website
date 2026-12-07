import Link from 'next/link';
import React from 'react';
import styles from '@/modules/admin/styles/admin.module.css';

export interface QuickActionTileProps {
  label: string;
  href: string;
  icon: React.ReactNode;
}

/**
 * Shared quick-action button tile for content and operational shortcuts.
 */
export function QuickActionTile({ label, href, icon }: QuickActionTileProps) {
  return (
    <Link href={href} className={styles.quickTile}>
      {icon}
      <span>{label}</span>
    </Link>
  );
}
