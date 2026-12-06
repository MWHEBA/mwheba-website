'use client';

import React from 'react';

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
    <div className="mwheba-adm-pagination">
      <span className="mwheba-adm-pagination__info">
        {`صفحة ${page} من ${safeTotalPages} — إجمالي ${totalDocs} سجل`}
      </span>
      <div className="mwheba-adm-pagination__actions">
        <button
          type="button"
          className="mwheba-adm-btn mwheba-adm-btn--secondary"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          السابق
        </button>
        <button
          type="button"
          className="mwheba-adm-btn mwheba-adm-btn--secondary"
          disabled={page >= safeTotalPages}
          onClick={() => onPageChange(page + 1)}
        >
          التالي
        </button>
      </div>
    </div>
  );
}
