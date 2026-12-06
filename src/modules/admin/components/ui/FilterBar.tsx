'use client';

import React, { useState, type FormEvent } from 'react';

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
    <form className="mwheba-adm-filter-bar" onSubmit={handleSubmit}>
      <input
        type="search"
        className="mwheba-adm-input mwheba-adm-filter-bar__search"
        placeholder={searchPlaceholder}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        aria-label={searchPlaceholder}
      />

      {fields.map((field) => (
        <select
          key={field.key}
          className="mwheba-adm-select"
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

      <button type="submit" className="mwheba-adm-btn mwheba-adm-btn--primary">
        تطبيق الفلتر
      </button>
      <button type="button" className="mwheba-adm-btn mwheba-adm-btn--secondary" onClick={handleReset}>
        إعادة ضبط
      </button>
    </form>
  );
}
