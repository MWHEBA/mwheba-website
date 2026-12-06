'use client';

import { useStepNav } from '@payloadcms/ui';
import { useEffect } from 'react';

/**
 * Syncs custom admin view titles with Payload's AppHeader StepNav breadcrumbs.
 */
export function AdminStepNav({ label }: { label: string }) {
  const { setStepNav } = useStepNav();

  useEffect(() => {
    setStepNav([{ label }]);
  }, [label, setStepNav]);

  return null;
}
