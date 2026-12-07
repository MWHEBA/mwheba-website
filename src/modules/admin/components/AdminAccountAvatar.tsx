'use client';

import { useAuth } from '@payloadcms/ui';
import React from 'react';
import type { User } from '@/payload-types';
import { getPrimaryRoleLabelAr } from '../config/navigation';
import styles from '@/modules/admin/styles/adminShell.module.css';

/**
 * Compact 32px circular MWHEBA avatar rendered inside Payload's native .app-header__account link.
 * Keeps footprint narrow so it never collides with .app-header__localizer.
 */
export function AdminAccountAvatar() {
  const { user } = useAuth<User>();
  const displayName = user?.name?.trim() || user?.email?.split('@')[0] || 'مستخدم';
  const roleLabel = getPrimaryRoleLabelAr(user);
  const avatarLetter = displayName.charAt(0).toUpperCase();
  const label = `${displayName} — ${roleLabel}`;

  return (
    <span className={styles.avatarCompact} title={label} aria-label={label}>
      {avatarLetter}
    </span>
  );
}
