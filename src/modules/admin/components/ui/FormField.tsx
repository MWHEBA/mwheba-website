import React from 'react';

export interface FormFieldProps {
  id?: string;
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}

/**
 * Shared form field wrapper for custom admin views, pairing labels, hints, and errors
 * using unified admin-primitives.css classes.
 */
export function FormField({ id, label, hint, error, children }: FormFieldProps) {
  return (
    <div className="mwheba-adm-field">
      {id ? (
        <label className="mwheba-adm-field__label" htmlFor={id}>
          {label}
        </label>
      ) : (
        <span className="mwheba-adm-field__label">{label}</span>
      )}
      {children}
      {hint ? <span className="mwheba-adm-field__hint">{hint}</span> : null}
      {error ? (
        <span className="mwheba-adm-field__error" role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}
