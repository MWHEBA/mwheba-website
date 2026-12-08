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
 * Server guard on /admin/collections/products (list view).
 * Redirects staff to the unified /admin/products catalog & inventory cockpit while
 * keeping /admin/collections/products/create and /:id active for rich catalog authoring,
 * and allowing super_admin emergency raw list inspection via ?raw=1.
 */
export function ProductsCollectionListRedirect(props: {
  user?: any;
  searchParams?: Record<string, string | string[] | undefined>;
}) {
  if (hasRole(props.user, ['super_admin']) && isRawBypassRequested(props.searchParams)) {
    return null;
  }
  redirect('/admin/products');
}
