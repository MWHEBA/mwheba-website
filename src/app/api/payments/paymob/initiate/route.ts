import { NextRequest, NextResponse } from 'next/server';
import { getPayload } from 'payload';
import configPromise from '@/payload.config';
import { hasRole, isStorefrontCustomer } from '@/modules/identity/access/roles';
import { sameAccountOrigin } from '@/modules/identity/services/customerMail';
import { initiatePaymobPayment } from '@/modules/payments/services/paymobInitiation';

export async function POST(request: NextRequest) {
  if (!sameAccountOrigin(request)) {
    return NextResponse.json({ success: false, error: 'FORBIDDEN_ORIGIN' }, { status: 403 });
  }

  const payload = await getPayload({ config: configPromise });
  const { user } = await payload.auth({ headers: request.headers });
  if (!user) {
    return NextResponse.json({ success: false, error: 'UNAUTHENTICATED' }, { status: 401 });
  }

  let body: { orderId?: unknown };
  try {
    body = (await request.json()) as { orderId?: unknown };
  } catch {
    return NextResponse.json({ success: false, error: 'INVALID_BODY' }, { status: 400 });
  }

  const orderId = Number(body?.orderId);
  if (!Number.isInteger(orderId) || orderId <= 0) {
    return NextResponse.json({ success: false, error: 'INVALID_ORDER_ID' }, { status: 400 });
  }

  const isStaff = hasRole(user, ['super_admin', 'operations', 'finance']);
  if (!isStaff && !isStorefrontCustomer(user)) {
    return NextResponse.json({ success: false, error: 'FORBIDDEN' }, { status: 403 });
  }

  try {
    const result = await initiatePaymobPayment(payload, {
      orderId,
      customerId: isStaff ? undefined : Number(user.id),
    });
    return NextResponse.json({ success: true, ...result }, { status: 200 });
  } catch (err: any) {
    const status = typeof err?.status === 'number' ? err.status : typeof err?.statusCode === 'number' ? err.statusCode : 400;
    return NextResponse.json(
      { success: false, error: err?.message || 'PAYMOB_INITIATION_FAILED' },
      { status }
    );
  }
}
