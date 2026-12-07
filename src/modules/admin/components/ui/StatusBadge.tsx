import React from 'react';
import styles from '@/modules/admin/styles/admin.module.css';

export type BadgeTone = 'success' | 'warning' | 'error' | 'info' | 'neutral';

export interface StatusBadgeProps {
  label: string;
  tone?: BadgeTone;
}

const TONE_CLASS_MAP: Record<BadgeTone, string> = {
  success: `${styles.badge} ${styles.badgeSuccess}`,
  warning: `${styles.badge} ${styles.badgeWarning}`,
  error: `${styles.badge} ${styles.badgeError}`,
  info: `${styles.badge} ${styles.badgeInfo}`,
  neutral: `${styles.badge} ${styles.badgeNeutral}`,
};

/**
 * Shared flat-styled status pill for admin tables, alerts, and detail views.
 */
export function StatusBadge({ label, tone = 'neutral' }: StatusBadgeProps) {
  return <span className={TONE_CLASS_MAP[tone]}>{label}</span>;
}
