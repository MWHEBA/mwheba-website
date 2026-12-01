import React from 'react';

export type BadgeTone = 'success' | 'warning' | 'error' | 'info' | 'neutral';

export interface StatusBadgeProps {
  label: string;
  tone?: BadgeTone;
}

const TONE_CLASS_MAP: Record<BadgeTone, string> = {
  success: 'mwheba-adm-badge mwheba-adm-badge--success',
  warning: 'mwheba-adm-badge mwheba-adm-badge--warning',
  error: 'mwheba-adm-badge mwheba-adm-badge--error',
  info: 'mwheba-adm-badge mwheba-adm-badge--info',
  neutral: 'mwheba-adm-badge mwheba-adm-badge--neutral',
};

/**
 * Shared flat-styled status pill for admin tables, alerts, and detail views.
 */
export function StatusBadge({ label, tone = 'neutral' }: StatusBadgeProps) {
  return <span className={TONE_CLASS_MAP[tone]}>{label}</span>;
}
