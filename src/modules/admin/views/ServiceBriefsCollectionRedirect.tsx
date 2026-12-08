import { redirect } from 'next/navigation';
import { hasRole } from '@/modules/identity/access/roles';

function isRawBypassRequested(
  searchParams?: Record<string, string | string[] | undefined>
): boolean {
  const raw = searchParams?.raw;
  if (Array.isArray(raw)) return raw[0] === '1';
  return raw === '1';
}

/**
 * Server guard on /admin/collections/service-briefs (list & edit).
 * Redirects creative_director/super_admin to /admin/service-jobs while allowing
 * super_admin emergency inspection via ?raw=1.
 */
export function ServiceBriefsCollectionRedirect(props: {
  user?: any;
  searchParams?: Record<string, string | string[] | undefined>;
}) {
  if (hasRole(props.user, ['super_admin']) && isRawBypassRequested(props.searchParams)) {
    return null;
  }
  redirect('/admin/service-jobs');
}
