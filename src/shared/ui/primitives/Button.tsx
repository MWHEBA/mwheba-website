import React, { forwardRef, type ButtonHTMLAttributes } from 'react';
import styles from './primitives.module.css';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'accent' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  loadingText?: string;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    children,
    variant = 'primary',
    size = 'md',
    loading = false,
    loadingText,
    disabled = false,
    className = '',
    type = 'button',
    ...props
  },
  ref
) {
  const isDisabled = disabled || loading;

  const variantClass = `btn-${variant}`;
  const sizeClass = `btn-${size}`;
  const combinedClass = [variantClass, sizeClass, className].filter(Boolean).join(' ');

  return (
    <button
      ref={ref}
      type={type}
      className={combinedClass}
      disabled={isDisabled}
      aria-busy={loading ? 'true' : undefined}
      aria-disabled={isDisabled ? 'true' : undefined}
      {...props}
    >
      {loading ? (
        <span className={styles.buttonLoading}>
          <span className={styles.buttonSpinner} aria-hidden="true" />
          <span>{loadingText || children}</span>
        </span>
      ) : (
        children
      )}
    </button>
  );
});
