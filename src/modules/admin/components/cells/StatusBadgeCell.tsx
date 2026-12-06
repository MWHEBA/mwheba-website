import type { DefaultServerCellComponentProps } from 'payload';
import React from 'react';
import { formatAdminCellStatus } from '../../lib/formatters';
import { StatusBadge } from '../ui/StatusBadge';

/**
 * Shared server cell rendering domain-scoped Arabic StatusBadge pills inside Payload list tables.
 */
export function StatusBadgeCell({
  cellData,
  collectionSlug,
  collectionConfig,
  field,
  customCellProps,
}: DefaultServerCellComponentProps) {
  const fieldName = 'name' in field ? field.name : undefined;
  const slug = collectionSlug ?? collectionConfig?.slug;
  const domain = typeof customCellProps?.domain === 'string' ? customCellProps.domain : undefined;
  const formatted = formatAdminCellStatus(cellData, { collectionSlug: slug, fieldName, domain });

  return <StatusBadge label={formatted.label} tone={formatted.tone} />;
}
