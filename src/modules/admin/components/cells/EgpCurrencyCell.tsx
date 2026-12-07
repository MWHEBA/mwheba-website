import type { DefaultServerCellComponentProps } from 'payload';
import React from 'react';
import { formatEgpCurrency } from '../../lib/formatters';
import styles from '@/modules/admin/styles/admin.module.css';

/**
 * Shared server cell rendering monetary numbers formatted in EGP with tabular numerals.
 */
export function EgpCurrencyCell({ cellData, field, customCellProps }: DefaultServerCellComponentProps) {
  if (typeof cellData !== 'number' || !Number.isFinite(cellData)) {
    return <span>—</span>;
  }

  const fieldName = 'name' in field ? field.name : undefined;
  const inPiastres = fieldName === 'amountCents' || Boolean(customCellProps?.inPiastres);
  const amount = inPiastres ? cellData / 100 : cellData;

  return <span className={styles.num}>{formatEgpCurrency(amount)}</span>;
}
