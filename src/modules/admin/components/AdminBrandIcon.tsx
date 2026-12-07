import React from 'react';
import styles from '@/modules/admin/styles/adminShell.module.css';
import { AdminBrandMark } from './AdminIcon';

/**
 * Compact 18x18 MWHEBA monogram matching Payload's .step-nav__home box.
 */
export function AdminBrandIcon() {
  return <AdminBrandMark size={18} className={styles.brandIcon} />;
}
