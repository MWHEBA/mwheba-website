import { NextRequest, NextResponse } from 'next/server';
import { getPayload } from 'payload';
import configPromise from '@/payload.config';
import { hasRole } from '@/modules/identity/access/roles';
import {
  dispatchOrderConfirmation,
  listOrderNotificationsNeedingAttention,
} from '@/modules/orders/services/orderNotificationOutbox';

export async function GET(request: NextRequest) {
  const payload = await getPayload({ config: configPromise });
  const { user } = await payload.auth({ headers: request.headers });
  if (!hasRole(user, ['super_admin', 'operations', 'finance'])) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const notifications = await listOrderNotificationsNeedingAttention(payload);
  return NextResponse.json({ notifications });
}

export async function POST(request: NextRequest) {
  const payload = await getPayload({ config: configPromise });
  const { user } = await payload.auth({ headers: request.headers });
  if (!hasRole(user, ['super_admin', 'operations'])) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  let body: { orderId?: number; manualResend?: boolean };
  try {
    body = (await request.json()) as { orderId?: number; manualResend?: boolean };
  } catch {
    return NextResponse.json({ error: 'INVALID_BODY' }, { status: 400 });
  }

  const orderId = Number(body?.orderId);
  if (!Number.isInteger(orderId) || orderId <= 0) {
    return NextResponse.json({ error: 'INVALID_ORDER_ID' }, { status: 400 });
  }

  const result = await dispatchOrderConfirmation(payload, orderId, {
    manualResend: Boolean(body.manualResend),
  });
  return NextResponse.json(result);
}
