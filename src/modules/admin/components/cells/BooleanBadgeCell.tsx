import type { DefaultServerCellComponentProps } from 'payload';
import React from 'react';
import { StatusBadge } from '../ui/StatusBadge';

/**
 * Shared server cell rendering boolean values as unified Arabic StatusBadge pills.
 */
export function BooleanBadgeCell({
  cellData,
  field,
  customCellProps,
}: DefaultServerCellComponentProps) {
  const fieldName = 'name' in field ? field.name : undefined;
  const isActiveField = fieldName === 'isActive' || fieldName === 'enabled';
  const trueLabel =
    typeof customCellProps?.trueLabel === 'string'
      ? customCellProps.trueLabel
      : isActiveField
        ? 'نشط'
        : 'نعم';
  const falseLabel =
    typeof customCellProps?.falseLabel === 'string'
      ? customCellProps.falseLabel
      : isActiveField
        ? 'غير نشط'
        : 'لا';

  const truthy = Boolean(cellData);
  return <StatusBadge label={truthy ? trueLabel : falseLabel} tone={truthy ? 'success' : 'neutral'} />;
}
