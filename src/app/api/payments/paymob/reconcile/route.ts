import { NextRequest, NextResponse } from 'next/server';
import { getPayload } from 'payload';
import configPromise from '@/payload.config';
import { hasRole } from '@/modules/identity/access/roles';
import { expirePendingPaymobAttempts } from '@/modules/payments/services/paymobInitiation';

function isAuthorizedCronOrStaff(request: NextRequest, user: unknown): boolean {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get('authorization');
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    return true;
  }
  return hasRole(user as any, ['super_admin', 'operations', 'finance']);
}

export async function POST(request: NextRequest) {
  const payload = await getPayload({ config: configPromise });
  const { user } = await payload.auth({ headers: request.headers });
  if (!isAuthorizedCronOrStaff(request, user)) {
    return NextResponse.json({ success: false, error: 'FORBIDDEN' }, { status: 403 });
  }

  let maxAgeMinutes = 60;
  try {
    const body = (await request.json()) as { maxAgeMinutes?: unknown };
    if (typeof body?.maxAgeMinutes === 'number' && Number.isFinite(body.maxAgeMinutes) && body.maxAgeMinutes >= 1) {
      maxAgeMinutes = body.maxAgeMinutes;
    }
  } catch {
    // Optional body
  }

  const result = await expirePendingPaymobAttempts(payload, {
    maxAgeMinutes,
    actor: user && typeof (user as any).id === 'number' ? { id: (user as any).id, roles: (user as any).roles || [] } : undefined,
  });

  return NextResponse.json({ success: true, ...result }, { status: 200 });
}
