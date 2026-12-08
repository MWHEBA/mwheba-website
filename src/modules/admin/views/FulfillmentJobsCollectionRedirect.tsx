import { redirect } from 'next/navigation';
import { hasRole } from '@/modules/identity/access/roles';

function isRawBypassRequested(
  searchParams?: Record<string, string | string[] | undefined>
): boolean {
  const raw = searchParams?.raw;
  if (Array.isArray(raw)) return raw[0] === '1';
  return raw === '1';
}

function resolveTargetPath(user: any): string {
  if (hasRole(user, ['creative_director']) && !hasRole(user, ['super_admin', 'operations'])) {
    return '/admin/service-jobs';
  }
  return '/admin/fulfillment-jobs';
}

/**
 * Server guard on /admin/collections/fulfillment-jobs (list view).
 * Redirects operations/super_admin to /admin/fulfillment-jobs and creative_director to /admin/service-jobs,
 * while allowing super_admin emergency inspection via ?raw=1.
 */
export function FulfillmentJobsCollectionListRedirect(props: {
  user?: any;
  searchParams?: Record<string, string | string[] | undefined>;
}) {
  if (hasRole(props.user, ['super_admin']) && isRawBypassRequested(props.searchParams)) {
    return null;
  }
  redirect(resolveTargetPath(props.user));
}

/**
 * Server guard on /admin/collections/fulfillment-jobs/:id (edit view).
 * Redirects staff away from raw Payload document view while allowing super_admin ?raw=1 inspection.
 */
export function FulfillmentJobsCollectionEditRedirect(props: {
  user?: any;
  searchParams?: Record<string, string | string[] | undefined>;
}) {
  if (hasRole(props.user, ['super_admin']) && isRawBypassRequested(props.searchParams)) {
    return null;
  }
  redirect(resolveTargetPath(props.user));
}
