import { APIError, type Payload } from 'payload';
import { cancelOrderBeforeDispatch } from '@/modules/orders/services/orderLifecycle';

export interface PaymobConfig {
  enabled: boolean;
  apiKey: string;
  integrationId: number;
  iframeId: string;
  hmacSecret: string;
  baseUrl: string;
  iframeBaseUrl: string;
}

export function getPaymobConfig(): PaymobConfig | null {
  if (process.env.ENABLE_PAYMOB_GATEWAY !== 'true') {
    return null;
  }
  const apiKey = process.env.PAYMOB_API_KEY?.trim() || '';
  const integrationIdRaw = process.env.PAYMOB_INTEGRATION_ID?.trim() || '';
  const iframeId = process.env.PAYMOB_IFRAME_ID?.trim() || '';
  const hmacSecret = process.env.PAYMOB_HMAC_SECRET?.trim() || '';
  const integrationId = Number(integrationIdRaw);

  if (!apiKey || !iframeId || !hmacSecret || !Number.isInteger(integrationId) || integrationId <= 0) {
    return null;
  }

  return {
    enabled: true,
    apiKey,
    integrationId,
    iframeId,
    hmacSecret,
    baseUrl: (process.env.PAYMOB_BASE_URL?.trim() || 'https://accept.paymob.com/api').replace(/\/+$/, ''),
    iframeBaseUrl: (process.env.PAYMOB_IFRAME_BASE_URL?.trim() || 'https://accept.paymob.com/api/acceptance/iframes').replace(/\/+$/, ''),
  };
}

export function isPaymobConfigured(): boolean {
  return getPaymobConfig() !== null;
}

export interface InitiatePaymobResult {
  attemptId: number;
  gatewayOrderId: string;
  checkoutUrl: string;
  amountCents: number;
  currency: string;
  expiresAt: string;
  reused: boolean;
}

type FetchLike = typeof fetch;

function splitName(fullName?: string | null): { first_name: string; last_name: string } {
  const parts = (fullName || 'Customer').trim().split(/\s+/);
  return {
    first_name: parts[0] || 'Customer',
    last_name: parts.slice(1).join(' ') || 'Buyer',
  };
}

export async function initiatePaymobPayment(
  payload: Payload,
  options: {
    orderId: number;
    customerId?: number;
    fetchImpl?: FetchLike;
    expirationSeconds?: number;
  }
): Promise<InitiatePaymobResult> {
  const cfg = getPaymobConfig();
  if (!cfg) {
    if (process.env.ENABLE_PAYMOB_GATEWAY !== 'true') {
      throw new APIError(
        'PAYMOB_GATEWAY_DEFERRED: Online gateway payments (Paymob) are not enabled for this merchant.',
        422
      );
    }
    throw new APIError(
      'PAYMOB_NOT_CONFIGURED: Paymob gateway credentials (PAYMOB_API_KEY, PAYMOB_INTEGRATION_ID, PAYMOB_IFRAME_ID, PAYMOB_HMAC_SECRET) are incomplete.',
      422
    );
  }

  const order = await payload.findByID({
    collection: 'orders',
    id: options.orderId,
    depth: 0,
  });
  if (!order) {
    throw new APIError('ORDER_NOT_FOUND: Order does not exist.', 404);
  }

  if (options.customerId != null) {
    const ownerId = typeof order.customer === 'object' ? order.customer?.id : order.customer;
    if (Number(ownerId) !== options.customerId) {
      throw new APIError('ORDER_NOT_FOUND: Order does not exist.', 404);
    }
  }

  if (order.paymentMethod !== 'paymob') {
    throw new APIError('INVALID_PAYMENT_METHOD: Order is not configured for Paymob online payment.', 422);
  }
  if (order.paymentStatus === 'paid') {
    throw new APIError('ORDER_ALREADY_PAID: Order has already been settled.', 409);
  }
  if (order.orderStatus === 'cancelled' || order.status === 'cancelled') {
    throw new APIError('ORDER_CANCELLED: Cannot initiate payment for a cancelled order.', 409);
  }

  const amountCents =
    typeof order.grandTotalPiastres === 'number' && Number.isInteger(order.grandTotalPiastres) && order.grandTotalPiastres > 0
      ? order.grandTotalPiastres
      : Math.round(Number(order.amount || 0) * 100);
  if (amountCents <= 0) {
    throw new APIError('INVALID_ORDER_AMOUNT: Payable amount must be positive.', 422);
  }

  const currency = order.currency || 'EGP';
  const existingAttempts = await payload.find({
    collection: 'payment-attempts',
    where: { order: { equals: order.id } },
    sort: '-attemptNumber',
    limit: 20,
  });

  const nowMs = Date.now();
  const reusable = existingAttempts.docs.find((a: any) => {
    if (!a.isActiveAttempt) return false;
    if (a.status !== 'initiated' && a.status !== 'pending') return false;
    if (Number(a.amountCents) !== amountCents || a.currency !== currency) return false;
    const meta = (a.metadata || {}) as Record<string, unknown>;
    const expiresAt = typeof meta.expiresAt === 'string' ? Date.parse(meta.expiresAt) : NaN;
    return typeof meta.checkoutUrl === 'string' && (!Number.isFinite(expiresAt) || expiresAt > nowMs + 30_000);
  });

  if (reusable) {
    const meta = (reusable.metadata || {}) as Record<string, unknown>;
    return {
      attemptId: Number(reusable.id),
      gatewayOrderId: String(reusable.gatewayOrderId || ''),
      checkoutUrl: String(meta.checkoutUrl),
      amountCents,
      currency,
      expiresAt: String(meta.expiresAt || new Date(nowMs + 3600_000).toISOString()),
      reused: true,
    };
  }

  const fetcher = options.fetchImpl ?? globalThis.fetch;
  const expirationSeconds = options.expirationSeconds ?? 3600;

  // Step 1: Authenticate with Paymob to obtain short-lived auth token
  const authRes = await fetcher(`${cfg.baseUrl}/auth/tokens`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ api_key: cfg.apiKey }),
  });
  if (!authRes.ok) {
    throw new APIError('PAYMOB_AUTH_FAILED: Failed to authenticate with payment gateway.', 502);
  }
  const authData = (await authRes.json()) as { token?: string };
  if (!authData?.token) {
    throw new APIError('PAYMOB_AUTH_FAILED: Missing auth token from payment gateway.', 502);
  }

  // Step 2: Register gateway order correlated to internal order.id
  const regRes = await fetcher(`${cfg.baseUrl}/ecommerce/orders`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      auth_token: authData.token,
      delivery_needed: 'false',
      amount_cents: amountCents,
      currency,
      merchant_order_id: String(order.id),
      items: [],
    }),
  });
  if (!regRes.ok) {
    throw new APIError('PAYMOB_ORDER_FAILED: Failed to register order with payment gateway.', 502);
  }
  const regData = (await regRes.json()) as { id?: number | string };
  if (!regData?.id) {
    throw new APIError('PAYMOB_ORDER_FAILED: Missing gateway order ID.', 502);
  }
  const gatewayOrderId = String(regData.id);

  // Step 3: Request payment key for hosted iframe
  const { first_name, last_name } = splitName(order.contactPerson);
  const keyRes = await fetcher(`${cfg.baseUrl}/acceptance/payment_keys`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      auth_token: authData.token,
      amount_cents: amountCents,
      expiration: expirationSeconds,
      order_id: gatewayOrderId,
      currency,
      integration_id: cfg.integrationId,
      billing_data: {
        email: order.customerEmail || 'customer@example.com',
        first_name,
        last_name,
        phone_number: order.phone || '01000000000',
        apartment: 'NA',
        floor: 'NA',
        street: order.shippingAddress?.addressLine1 || 'NA',
        building: 'NA',
        shipping_method: 'NA',
        postal_code: 'NA',
        city: order.shippingAddress?.city || 'Cairo',
        country: 'EG',
        state: order.shippingAddress?.state || 'Cairo',
      },
    }),
  });
  if (!keyRes.ok) {
    throw new APIError('PAYMOB_KEY_FAILED: Failed to issue payment key.', 502);
  }
  const keyData = (await keyRes.json()) as { token?: string };
  if (!keyData?.token) {
    throw new APIError('PAYMOB_KEY_FAILED: Missing payment key from gateway.', 502);
  }

  const checkoutUrl = `${cfg.iframeBaseUrl}/${cfg.iframeId}?payment_token=${encodeURIComponent(keyData.token)}`;
  const expiresAt = new Date(nowMs + expirationSeconds * 1000).toISOString();

  // Deactivate previous active attempts before recording the new active attempt
  for (const prev of existingAttempts.docs) {
    if (prev.isActiveAttempt) {
      await payload.update({
        collection: 'payment-attempts',
        id: prev.id,
        data: { isActiveAttempt: false },
        context: { isSystem: true },
      });
    }
  }

  const nextAttemptNumber =
    existingAttempts.docs.reduce((max, doc: any) => Math.max(max, Number(doc.attemptNumber || 0)), 0) + 1;

  const createdAttempt = await payload.create({
    collection: 'payment-attempts',
    data: {
      order: order.id,
      attemptNumber: nextAttemptNumber,
      amountCents,
      currency,
      provider: 'paymob',
      gatewayOrderId,
      status: 'initiated',
      isActiveAttempt: true,
      metadata: {
        checkoutUrl,
        expiresAt,
      },
    },
    context: { isSystem: true },
  });

  return {
    attemptId: Number(createdAttempt.id),
    gatewayOrderId,
    checkoutUrl,
    amountCents,
    currency,
    expiresAt,
    reused: false,
  };
}

export async function expirePendingPaymobAttempts(
  payload: Payload,
  options: {
    now?: Date;
    maxAgeMinutes?: number;
    actor?: { id: number; roles: string[] };
  } = {}
): Promise<{ expiredOrderIds: number[]; skippedOrderIds: number[] }> {
  const now = options.now ?? new Date();
  const maxAgeMinutes = Math.max(1, options.maxAgeMinutes ?? 60);
  const cutoffIso = new Date(now.getTime() - maxAgeMinutes * 60_000).toISOString();

  let actor = options.actor;
  if (!actor) {
    const admins = await payload.find({
      collection: 'users',
      where: { roles: { contains: 'super_admin' } },
      limit: 1,
      depth: 0,
    });
    const adminId = admins.docs[0]?.id ? Number(admins.docs[0].id) : 1;
    actor = { id: adminId, roles: ['super_admin'] };
  }

  const pendingOrders = await payload.find({
    collection: 'orders',
    where: {
      and: [
        { paymentMethod: { equals: 'paymob' } },
        { paymentStatus: { equals: 'unpaid' } },
        { orderStatus: { equals: 'pending' } },
        { createdAt: { less_than_equal: cutoffIso } },
      ],
    },
    limit: 100,
    depth: 0,
  });

  const expiredOrderIds: number[] = [];
  const skippedOrderIds: number[] = [];

  for (const order of pendingOrders.docs) {
    const orderId = Number(order.id);
    try {
      const attempts = await payload.find({
        collection: 'payment-attempts',
        where: {
          and: [
            { order: { equals: orderId } },
            { status: { in: ['initiated', 'pending'] } },
          ],
        },
        limit: 20,
      });

      for (const att of attempts.docs) {
        await payload.update({
          collection: 'payment-attempts',
          id: att.id,
          data: {
            status: 'failed',
            isActiveAttempt: false,
            failureReason: 'PAYMENT_ATTEMPT_EXPIRED',
          },
          context: { isSystem: true },
        });
      }

      await cancelOrderBeforeDispatch(payload, {
        orderId,
        reason: 'Online payment attempt expired without confirmation.',
        actor,
      });
      expiredOrderIds.push(orderId);
    } catch {
      skippedOrderIds.push(orderId);
    }
  }

  return { expiredOrderIds, skippedOrderIds };
}
