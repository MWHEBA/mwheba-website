import React, { type HTMLAttributes } from 'react';
import styles from './primitives.module.css';

export interface AlertProps extends HTMLAttributes<HTMLDivElement> {
  variant?: 'info' | 'success' | 'warning' | 'error';
  title?: string;
}

export function Alert({
  variant = 'info',
  title,
  children,
  className = '',
  role,
  ...props
}: AlertProps) {
  const defaultRole = variant === 'error' || variant === 'warning' ? 'alert' : 'status';
  const resolvedRole = role || defaultRole;

  const variantClass = `alert-${variant}`;
  const combinedClass = [variantClass, className].filter(Boolean).join(' ');

  return (
    <div className={combinedClass} role={resolvedRole} {...props}>
      {title && (
        <div className={styles.alertTitle}>
          {title}
        </div>
      )}
      <div className={styles.alertBody}>
        {children}
      </div>
    </div>
  );
}
