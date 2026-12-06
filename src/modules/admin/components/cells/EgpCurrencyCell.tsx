import type { DefaultServerCellComponentProps } from 'payload';
import React from 'react';
import { formatEgpCurrency } from '../../lib/formatters';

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

  return <span className="mwheba-adm-num">{formatEgpCurrency(amount)}</span>;
}
