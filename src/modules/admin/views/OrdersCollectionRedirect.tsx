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
 * Server guard on /admin/collections/orders.
 * Redirects operational staff to the unified /admin/orders cockpit while allowing
 * super_admin emergency inspection via ?raw=1.
 */
export function OrdersCollectionListRedirect(props: {
  user?: any;
  searchParams?: Record<string, string | string[] | undefined>;
}) {
  if (hasRole(props.user, ['super_admin']) && isRawBypassRequested(props.searchParams)) {
    return null;
  }
  redirect('/admin/orders');
}

/**
 * Server guard on /admin/collections/orders/:id.
 * Redirects operational staff to /admin/orders?orderId=:id while allowing
 * super_admin emergency inspection via ?raw=1.
 */
export function OrdersCollectionEditRedirect(props: {
  user?: any;
  id?: string | number;
  docID?: string | number;
  params?: { segments?: string[] };
  searchParams?: Record<string, string | string[] | undefined>;
}) {
  if (hasRole(props.user, ['super_admin']) && isRawBypassRequested(props.searchParams)) {
    return null;
  }
  const segmentId = Array.isArray(props.params?.segments) ? props.params.segments[2] : undefined;
  const resolvedId =
    props.id ?? props.docID ?? (segmentId && segmentId !== 'create' ? segmentId : undefined);
  const target = resolvedId
    ? `/admin/orders?orderId=${encodeURIComponent(String(resolvedId))}`
    : '/admin/orders';
  redirect(target);
}
