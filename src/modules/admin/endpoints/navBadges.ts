import type { Endpoint, Payload } from 'payload';
import { hasRole } from '@/modules/identity/access/roles';
import {
  ALL_STAFF_ROLES,
  CAN_READ_FINANCE_METRICS_ROLES,
  CAN_READ_INQUIRIES_ROLES,
  CAN_READ_ORDERS_ROLES,
} from '../config/navigation';

export interface AdminNavBadges {
  pendingOrders?: number;
  pendingTransfers?: number;
  newInquiries?: number;
}

async function safeBadgeCount(fn: () => Promise<{ totalDocs: number }>): Promise<number | undefined> {
  try {
    const res = await fn();
    return res.totalDocs;
  } catch {
    return undefined;
  }
}

/**
 * Computes role-gated sidebar counter badges using Payload Local API (`overrideAccess: false`).
 * Never runs a collection count query unless the user's role permits reading that collection.
 */
export async function getAdminNavBadges({
  payload,
  user,
}: {
  payload: Payload;
  user: any;
}): Promise<AdminNavBadges> {
  if (!user || !hasRole(user, ALL_STAFF_ROLES)) {
    return {};
  }

  const accessOpts = { overrideAccess: false, user } as const;
  const badges: AdminNavBadges = {};

  const tasks: Promise<void>[] = [];

  if (hasRole(user, CAN_READ_ORDERS_ROLES)) {
    tasks.push(
      safeBadgeCount(() =>
        payload.count({
          collection: 'orders',
          where: { orderStatus: { in: ['pending', 'confirmed', 'processing'] } },
          ...accessOpts,
        })
      ).then((count) => {
        if (count !== undefined) badges.pendingOrders = count;
      })
    );
  }

  if (hasRole(user, CAN_READ_FINANCE_METRICS_ROLES)) {
    tasks.push(
      safeBadgeCount(() =>
        payload.count({
          collection: 'bank-transfers',
          where: { status: { equals: 'pending_verification' } },
          ...accessOpts,
        })
      ).then((count) => {
        if (count !== undefined) badges.pendingTransfers = count;
      })
    );
  }

  if (hasRole(user, CAN_READ_INQUIRIES_ROLES)) {
    tasks.push(
      safeBadgeCount(() =>
        payload.count({
          collection: 'inquiries',
          where: { status: { equals: 'new' } },
          ...accessOpts,
        })
      ).then((count) => {
        if (count !== undefined) badges.newInquiries = count;
      })
    );
  }

  await Promise.all(tasks);
  return badges;
}

export const adminNavBadgesEndpoint: Endpoint = {
  path: '/admin-nav-badges',
  method: 'get',
  handler: async (req) => {
    if (!req.user) {
      return Response.json({ error: 'UNAUTHENTICATED' }, { status: 401 });
    }
    if (!hasRole(req.user, ALL_STAFF_ROLES)) {
      return Response.json({ error: 'FORBIDDEN' }, { status: 403 });
    }
    const badges = await getAdminNavBadges({ payload: req.payload, user: req.user });
    return Response.json(
      { success: true, badges },
      { status: 200, headers: { 'Cache-Control': 'private, no-store' } }
    );
  },
};
