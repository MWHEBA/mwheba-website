import React from 'react';
import styles from '@/modules/admin/styles/admin.module.css';

export interface FormFieldProps {
  id?: string;
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}

/**
 * Shared form field wrapper for custom admin views, pairing labels, hints, and errors
 * using unified admin CSS Module classes.
 */
export function FormField({ id, label, hint, error, children }: FormFieldProps) {
  return (
    <div className={styles.field}>
      {id ? (
        <label className={styles.fieldLabel} htmlFor={id}>
          {label}
        </label>
      ) : (
        <span className={styles.fieldLabel}>{label}</span>
      )}
      {children}
      {hint ? <span className={styles.fieldHint}>{hint}</span> : null}
      {error ? (
        <span className={styles.fieldError} role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}
