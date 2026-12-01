import Link from 'next/link';
import React from 'react';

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
    <Link href={href} className="mwheba-adm-quick-tile">
      {icon}
      <span>{label}</span>
    </Link>
  );
}
