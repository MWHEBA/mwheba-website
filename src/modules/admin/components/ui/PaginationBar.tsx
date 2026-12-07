'use client';

import React from 'react';
import styles from '@/modules/admin/styles/admin.module.css';

export interface PaginationBarProps {
  page: number;
  totalPages: number;
  totalDocs: number;
  onPageChange: (nextPage: number) => void;
}

/**
 * Reusable RTL pagination bar shared across custom admin list views.
 */
export function PaginationBar({ page, totalPages, totalDocs, onPageChange }: PaginationBarProps) {
  const safeTotalPages = Math.max(1, totalPages);

  return (
    <div className={styles.pagination}>
      <span className={styles.paginationInfo}>
        {`صفحة ${page} من ${safeTotalPages} — إجمالي ${totalDocs} سجل`}
      </span>
      <div className={styles.paginationActions}>
        <button
          type="button"
          className={`${styles.btn} ${styles.btnSecondary}`}
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          السابق
        </button>
        <button
          type="button"
          className={`${styles.btn} ${styles.btnSecondary}`}
          disabled={page >= safeTotalPages}
          onClick={() => onPageChange(page + 1)}
        >
          التالي
        </button>
      </div>
    </div>
  );
}
