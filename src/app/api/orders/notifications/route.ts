import { NextRequest, NextResponse } from 'next/server';
import { getPayload } from 'payload';
import configPromise from '@/payload.config';
import { hasRole } from '@/modules/identity/access/roles';
import {
  dispatchOrderConfirmation,
  listOrderNotificationsNeedingAttention,
  processPendingOrderNotifications,
} from '@/modules/orders/services/orderNotificationOutbox';

function isAuthorizedCron(request: NextRequest): boolean {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get('authorization');
  return Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);
}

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
  const authorized = isAuthorizedCron(request) || hasRole(user, ['super_admin', 'operations']);
  if (!authorized) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  let body: { orderId?: number; manualResend?: boolean; mode?: 'batch'; limit?: number } = {};
  try {
    const raw = await request.text();
    if (raw.trim()) {
      body = JSON.parse(raw) as typeof body;
    }
  } catch {
    return NextResponse.json({ error: 'INVALID_BODY' }, { status: 400 });
  }

  if (body?.mode === 'batch' || body?.orderId === undefined) {
    const batch = await processPendingOrderNotifications(payload, { limit: body?.limit });
    return NextResponse.json({ success: true, ...batch });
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
