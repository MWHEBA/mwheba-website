'use client';

import React, { useState, type FormEvent } from 'react';
import styles from '@/modules/admin/styles/admin.module.css';

export interface FilterSelectOption {
  label: string;
  value: string;
}

export interface FilterField {
  key: string;
  label: string;
  options: FilterSelectOption[];
}

export interface FilterBarProps {
  searchPlaceholder?: string;
  initialSearch?: string;
  fields?: FilterField[];
  initialValues?: Record<string, string>;
  onApply: (values: Record<string, string>) => void;
  onReset: () => void;
}

/**
 * Reusable horizontal RTL filter bar shared across Orders, Products, Posts, and Finance views.
 */
export function FilterBar({
  searchPlaceholder = 'بحث...',
  initialSearch = '',
  fields = [],
  initialValues = {},
  onApply,
  onReset,
}: FilterBarProps) {
  const [search, setSearch] = useState(initialSearch);
  const [values, setValues] = useState<Record<string, string>>(initialValues);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    onApply({ ...values, search: search.trim() });
  }

  function handleReset() {
    setSearch('');
    setValues({});
    onReset();
  }

  return (
    <form className={styles.filterBar} onSubmit={handleSubmit}>
      <input
        type="search"
        className={`${styles.input} ${styles.filterBarSearch}`}
        placeholder={searchPlaceholder}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        aria-label={searchPlaceholder}
      />

      {fields.map((field) => (
        <select
          key={field.key}
          className={styles.select}
          value={values[field.key] ?? ''}
          onChange={(e) => setValues((prev) => ({ ...prev, [field.key]: e.target.value }))}
          aria-label={field.label}
        >
          <option value="">{field.label}</option>
          {field.options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      ))}

      <button type="submit" className={`${styles.btn} ${styles.btnPrimary}`}>
        تطبيق الفلتر
      </button>
      <button type="button" className={`${styles.btn} ${styles.btnSecondary}`} onClick={handleReset}>
        إعادة ضبط
      </button>
    </form>
  );
}
