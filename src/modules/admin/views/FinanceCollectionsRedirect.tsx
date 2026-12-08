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
 * Server guard on /admin/collections/bank-transfers (list & edit).
 * Redirects finance/super_admin to /admin/finance?section=bank while allowing
 * super_admin emergency inspection via ?raw=1.
 */
export function BankTransfersCollectionRedirect(props: {
  user?: any;
  searchParams?: Record<string, string | string[] | undefined>;
}) {
  if (hasRole(props.user, ['super_admin']) && isRawBypassRequested(props.searchParams)) {
    return null;
  }
  redirect('/admin/finance?section=bank');
}

/**
 * Server guard on /admin/collections/courier-remittances (list & edit).
 * Redirects finance/super_admin to /admin/finance?section=cod while allowing
 * super_admin emergency inspection via ?raw=1.
 */
export function CourierRemittancesCollectionRedirect(props: {
  user?: any;
  searchParams?: Record<string, string | string[] | undefined>;
}) {
  if (hasRole(props.user, ['super_admin']) && isRawBypassRequested(props.searchParams)) {
    return null;
  }
  redirect('/admin/finance?section=cod');
}
