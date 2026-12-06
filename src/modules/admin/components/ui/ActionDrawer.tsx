'use client';

import React, { useEffect } from 'react';

export interface ActionDrawerProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * Reusable accessible slide-over drawer for inspecting items and running
 * operational actions without full-page navigation.
 */
export function ActionDrawer({ open, title, subtitle, onClose, children }: ActionDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="mwheba-adm-drawer-backdrop" onClick={onClose} role="presentation">
      <div
        className="mwheba-adm-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="mwheba-adm-drawer__header">
          <div>
            <h2 className="mwheba-adm-drawer__title">{title}</h2>
            {subtitle ? <p className="mwheba-adm-drawer__subtitle">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            className="mwheba-adm-btn mwheba-adm-btn--secondary"
            onClick={onClose}
            aria-label="إغلاق"
          >
            إغلاق
          </button>
        </header>
        <div className="mwheba-adm-drawer__body">{children}</div>
      </div>
    </div>
  );
}
