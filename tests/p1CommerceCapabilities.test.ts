import { describe, it, expect, beforeAll } from 'vitest';
import { getPayload, type Payload } from 'payload';
import { sql } from '@payloadcms/db-postgres';
import { randomUUID } from 'node:crypto';
import configPromise from '@/payload.config';
import { resolveZoneFulfillment } from '@/modules/orders/services/shippingZones';
import {
  allocateCouponDiscountAcrossLines,
  computeCouponDiscount,
  evaluateCoupon,
  redeemCouponTx,
  releaseCouponRedemptionTx,
} from '@/modules/orders/services/couponEngine';
import { getOrCreateCart, addItemToCart } from '@/modules/cart-checkout/services/cartStorage';
import { buildCheckoutQuote } from '@/modules/orders/services/checkoutQuote';
import { createOrderFromCart } from '@/modules/orders/services/orderService';
import { cancelOrderBeforeDispatch } from '@/modules/orders/services/orderLifecycle';
import {
  expirePendingPaymobAttempts,
  initiatePaymobPayment,
  isPaymobConfigured,
} from '@/modules/payments/services/paymobInitiation';
import {
  calculatePaymobHmac,
  processPaymobWebhook,
  type PaymobTransactionObj,
} from '@/modules/payments/adapters/paymobEngine';
import { openFixtureStock } from './fixtures/inventory';
import { configureTestMerchantProfile } from './fixtures/merchantProfile';
import { confirmedTestDelivery, setTestPilotFulfillment } from './fixtures/pilotFulfillment';

describe('Step 3 / P1 Commerce Capabilities: Shipping Zones, Coupons & Paymob Gate', () => {
  let payload: Payload;

  beforeAll(async () => {
    payload = await getPayload({ config: configPromise });
  });

  it('resolves distinct P1 shipping zone rates and rejects excluded destinations', async () => {
    const drizzle = (payload.db as { drizzle?: { execute: (q: unknown) => Promise<unknown> } })?.drizzle;
    expect(drizzle).toBeDefined();
    if (!drizzle) return;

    const codeA = `zone-cairo-${Date.now()}`;
    const codeB = `zone-alex-${Date.now()}`;

    await drizzle.execute(sql`
      INSERT INTO "shipping_zones" ("code", "name_ar", "name_en", "is_active", "priority", "region_codes", "methods")
      VALUES
        (${codeA}, 'منطقة القاهرة', 'Greater Cairo', true, 10, '["EG-C"]'::jsonb,
         '[{"id":"std","method":"shipping","labelAr":"شحن القاهرة","labelEn":"Cairo Courier","amount":50,"codAllowed":true}]'::jsonb),
        (${codeB}, 'منطقة الإسكندرية', 'Alexandria Zone', true, 20, '["EG-ALX"]'::jsonb,
         '[{"id":"std","method":"shipping","labelAr":"شحن الإسكندرية","labelEn":"Alex Courier","amount":75,"codAllowed":true}]'::jsonb);
    `);

    try {
      const cairo = await resolveZoneFulfillment(payload, true, { method: 'shipping', governorate: 'Cairo' });
      expect(cairo?.selected?.amount).toBe(50);
      expect(cairo?.selected?.regionCode).toBe('EG-C');

      const alex = await resolveZoneFulfillment(payload, true, { method: 'shipping', governorate: 'Alexandria' });
      expect(alex?.selected?.amount).toBe(75);
      expect(alex?.selected?.regionCode).toBe('EG-ALX');

      const aswan = await resolveZoneFulfillment(payload, true, { method: 'shipping', governorate: 'Aswan' });
      expect(aswan?.selected).toBeNull();
      expect(aswan?.issue).toBe('UNSUPPORTED_DELIVERY_REGION');
    } finally {
      await drizzle.execute(sql`DELETE FROM "shipping_zones" WHERE "code" IN (${codeA}, ${codeB});`);
    }
  });

  it('evaluates fixed and percentage coupons with expiry, min-subtotal, and concurrent last-use protection', async () => {
    const drizzle = (payload.db as { drizzle?: { execute: (q: unknown) => Promise<{ rows?: Array<Record<string, unknown>> }> } })
      ?.drizzle;
    expect(drizzle).toBeDefined();
    if (!drizzle) return;

    expect(computeCouponDiscount({ discount_type: 'percentage', discount_value: 15 }, 200).discountAmount).toBe(30);
    expect(computeCouponDiscount({ discount_type: 'fixed', discount_value: 500 }, 200).discountAmount).toBe(200);

    const code = `P1SAVE-${Date.now()}`;
    const inserted = await drizzle.execute(sql`
      INSERT INTO "coupons" ("code", "is_active", "discount_type", "discount_value", "min_subtotal", "max_uses", "used_count")
      VALUES (${code}, true, 'fixed', 50, 100, 1, 0)
      RETURNING "id";
    `);
    const couponId = Number(inserted.rows?.[0]?.id);

    try {
      const belowMin = await evaluateCoupon(payload, {
        code,
        lines: [{ itemType: 'physical', lineTotal: 80 }],
        subtotal: 80,
      });
      expect(belowMin.valid).toBe(false);
      expect(belowMin.issue).toBe('COUPON_MIN_SUBTOTAL_NOT_MET');

      const validEval = await evaluateCoupon(payload, {
        code: code.toLowerCase(),
        lines: [{ itemType: 'physical', lineTotal: 300 }],
        subtotal: 300,
      });
      expect(validEval.valid).toBe(true);
      expect(validEval.discountAmount).toBe(50);

      // Concurrent last-use redemption against existing orders
      const orders = await payload.find({ collection: 'orders', limit: 2, depth: 0, overrideAccess: true });
      if (orders.docs.length >= 2) {
        const [o1, o2] = orders.docs;
        const runRedeem = async (orderId: number) => {
          const txId = await payload.db.beginTransaction();
          if (!txId) throw new Error('NO_TX');
          const tx = (payload.db as unknown as { sessions: Record<string | number, { db: any }> }).sessions[txId].db;
          try {
            await redeemCouponTx(tx, { couponId, orderId, discountAmount: 50, discountPiastres: 5000 });
            await payload.db.commitTransaction(txId);
            return 'ok';
          } catch (err) {
            await payload.db.rollbackTransaction(txId);
            return err instanceof Error ? err.message : 'err';
          }
        };

        const results = await Promise.all([runRedeem(o1.id), runRedeem(o2.id)]);
        expect(results.filter((r) => r === 'ok').length).toBe(1);
        expect(results.filter((r) => r === 'COUPON_USAGE_LIMIT_REACHED').length).toBe(1);

        // Release redemption cleanly
        const relTxId = await payload.db.beginTransaction();
        if (relTxId) {
          const relTx = (payload.db as unknown as { sessions: Record<string | number, { db: any }> }).sessions[relTxId].db;
          await releaseCouponRedemptionTx(relTx, o1.id);
          await releaseCouponRedemptionTx(relTx, o2.id);
          await payload.db.commitTransaction(relTxId);
        }
      }
    } finally {
      await drizzle.execute(sql`DELETE FROM "coupon_redemptions" WHERE "coupon_id" = ${couponId};`);
      await drizzle.execute(sql`DELETE FROM "coupons" WHERE "id" = ${couponId};`);
    }
  });

  it('supports Payload Admin CRUD & RBAC for shipping-zones and coupons collections', async () => {
    const stamp = Date.now();
    const opsUser = await payload.create({
      collection: 'users',
      data: {
        email: `p1-ops-${stamp}@example.test`,
        password: randomUUID(),
        roles: ['operations'],
      },
      context: { isSystemSeed: true },
    });
    const customerUser = await payload.create({
      collection: 'users',
      data: {
        email: `p1-cust-${stamp}@example.test`,
        password: randomUUID(),
        roles: ['customer'],
      },
      context: { isSystemSeed: true },
    });

    const zoneCode = `zone-admin-${stamp}`;
    const couponCode = `ADMIN${stamp}`;
    let createdZoneId: number | undefined;
    let createdCouponId: number | undefined;

    try {
      await expect(
        payload.create({
          collection: 'shipping-zones',
          user: customerUser,
          overrideAccess: false,
          data: {
            code: zoneCode,
            nameAr: 'منطقة مرفوضة',
            nameEn: 'Rejected Zone',
            isActive: true,
            priority: 50,
            regionCodes: ['EG-C'],
            methods: [
              { id: 'std', method: 'shipping', labelAr: 'شحن', labelEn: 'Ship', amount: 40, codAllowed: true },
            ],
          },
        })
      ).rejects.toThrow();

      await expect(
        payload.create({
          collection: 'coupons',
          user: customerUser,
          overrideAccess: false,
          data: {
            code: couponCode,
            isActive: true,
            discountType: 'fixed',
            discountValue: 25,
            currency: 'EGP',
            minSubtotal: 0,
            usedCount: 0,
          },
        })
      ).rejects.toThrow();

      const zone = await payload.create({
        collection: 'shipping-zones',
        user: opsUser,
        overrideAccess: false,
        data: {
          code: `  ${zoneCode.toUpperCase()}  `,
          nameAr: 'منطقة الجيزة الإدارية',
          nameEn: 'Giza Admin Zone',
          isActive: true,
          priority: 15,
          regionCodes: ['EG-GZ'],
          methods: [
            { id: 'giza-std', method: 'shipping', labelAr: 'توصيل الجيزة', labelEn: 'Giza Courier', amount: 65, codAllowed: true },
          ],
        },
      });
      createdZoneId = zone.id;
      expect(zone.code).toBe(zoneCode);

      const resolved = await resolveZoneFulfillment(payload, true, { method: 'shipping', governorate: 'Giza' });
      expect(resolved?.selected?.amount).toBe(65);
      expect(resolved?.selected?.regionCode).toBe('EG-GZ');

      const coupon = await payload.create({
        collection: 'coupons',
        user: opsUser,
        overrideAccess: false,
        data: {
          code: `  ${couponCode.toLowerCase()}  `,
          isActive: true,
          discountType: 'percentage',
          discountValue: 10,
          currency: 'EGP',
          minSubtotal: 100,
          usedCount: 0,
        },
      });
      createdCouponId = coupon.id;
      expect(coupon.code).toBe(couponCode);

      const foundCoupons = await payload.find({
        collection: 'coupons',
        user: opsUser,
        overrideAccess: false,
        where: { id: { equals: coupon.id } },
      });
      expect(foundCoupons.docs.length).toBe(1);
    } finally {
      if (createdZoneId) {
        await payload.delete({ collection: 'shipping-zones', id: createdZoneId, overrideAccess: true }).catch(() => {});
      }
      if (createdCouponId) {
        await payload.delete({ collection: 'coupons', id: createdCouponId, overrideAccess: true }).catch(() => {});
      }
      await payload.delete({ collection: 'users', id: opsUser.id, overrideAccess: true }).catch(() => {});
      await payload.delete({ collection: 'users', id: customerUser.id, overrideAccess: true }).catch(() => {});
    }
  });

  it('enforces eligibleProductIds, eligibleCategoryIds, perCustomerLimit, and exact lineAllocations', async () => {
    const drizzle = (payload.db as { drizzle?: { execute: (q: unknown) => Promise<{ rows?: Array<Record<string, unknown>> }> } })
      ?.drizzle;
    expect(drizzle).toBeDefined();
    if (!drizzle) return;

    // Exact minor-unit allocation test across uneven lines
    const uneven = allocateCouponDiscountAcrossLines(
      [
        { lineId: 'l1', lineTotalPiastres: 1000 },
        { lineId: 'l2', lineTotalPiastres: 1000 },
        { lineId: 'l3', lineTotalPiastres: 1000 },
      ],
      100
    );
    expect(uneven.reduce((sum, a) => sum + a.discountPiastres, 0)).toBe(100);
    expect(uneven.map((a) => a.discountPiastres)).toEqual([34, 33, 33]);

    const stamp = Date.now();
    const customer = await payload.create({
      collection: 'users',
      data: { email: `p1-limit-${stamp}@example.test`, password: randomUUID(), roles: ['customer'] },
      context: { isSystemSeed: true },
    });
    const coupon = await payload.create({
      collection: 'coupons',
      overrideAccess: true,
      data: {
        code: `PRODCAT-${stamp}`,
        isActive: true,
        discountType: 'fixed',
        discountValue: 100,
        currency: 'EGP',
        minSubtotal: 50,
        perCustomerLimit: 1,
        usedCount: 0,
        eligibleProductIds: [101],
        eligibleCategoryIds: [201],
      },
    });

    try {
      const ineligible = await evaluateCoupon(payload, {
        code: coupon.code,
        customerId: customer.id,
        subtotal: 500,
        lines: [
          { lineId: 'a', itemType: 'physical', lineTotal: 300, productId: 102, categoryId: 201 },
          { lineId: 'b', itemType: 'physical', lineTotal: 200, productId: 101, categoryId: 202 },
        ],
      });
      expect(ineligible.valid).toBe(false);
      expect(ineligible.issue).toBe('COUPON_NO_ELIGIBLE_ITEMS');

      const mixed = await evaluateCoupon(payload, {
        code: coupon.code,
        customerId: customer.id,
        subtotal: 700,
        lines: [
          { lineId: 'eligible-1', itemType: 'physical', lineTotal: 150, productId: 101, categoryId: 201 },
          { lineId: 'eligible-2', itemType: 'physical', lineTotal: 250, productId: 101, categoryId: 201 },
          { lineId: 'excluded', itemType: 'physical', lineTotal: 300, productId: 999, categoryId: 999 },
        ],
      });
      expect(mixed.valid).toBe(true);
      expect(mixed.discountPiastres).toBe(10000);
      expect(mixed.lineAllocations.length).toBe(2);
      expect(mixed.lineAllocations.reduce((s, a) => s + a.discountPiastres, 0)).toBe(10000);

      // Simulate one prior redemption by this customer against an existing order
      const orders = await payload.find({ collection: 'orders', limit: 1, depth: 0, overrideAccess: true });
      if (orders.docs.length >= 1) {
        const txId = await payload.db.beginTransaction();
        if (!txId) throw new Error('NO_TX');
        const tx = (payload.db as unknown as { sessions: Record<string | number, { db: any }> }).sessions[txId].db;
        try {
          await redeemCouponTx(tx, {
            couponId: coupon.id,
            orderId: orders.docs[0].id,
            customerId: customer.id,
            discountAmount: mixed.discountAmount,
            discountPiastres: mixed.discountPiastres,
            lineAllocations: mixed.lineAllocations,
          });
          await payload.db.commitTransaction(txId);
        } catch (err) {
          await payload.db.rollbackTransaction(txId);
          throw err;
        }

        const limited = await evaluateCoupon(payload, {
          code: coupon.code,
          customerId: customer.id,
          subtotal: 400,
          lines: [{ lineId: 'eligible-1', itemType: 'physical', lineTotal: 400, productId: 101, categoryId: 201 }],
        });
        expect(limited.valid).toBe(false);
        expect(limited.issue).toBe('COUPON_CUSTOMER_LIMIT_REACHED');
      }
    } finally {
      await drizzle.execute(sql`DELETE FROM "coupon_redemptions" WHERE "coupon_id" = ${coupon.id};`);
      await payload.delete({ collection: 'coupons', id: coupon.id, overrideAccess: true }).catch(() => {});
      await payload.delete({ collection: 'users', id: customer.id, overrideAccess: true }).catch(() => {});
    }
  });

  it('automatically releases coupon redemption when an order is cancelled before dispatch', async () => {
    const drizzle = (payload.db as { drizzle?: { execute: (q: unknown) => Promise<{ rows?: Array<Record<string, unknown>> }> } })
      ?.drizzle;
    expect(drizzle).toBeDefined();
    if (!drizzle) return;

    const restoreProfile = await configureTestMerchantProfile(payload);
    const stamp = Date.now();
    const opsUser = await payload.create({
      collection: 'users',
      data: { email: `p1-cancel-ops-${stamp}@example.test`, password: randomUUID(), roles: ['operations'] },
      context: { isSystemSeed: true },
    });
    const customer = await payload.create({
      collection: 'users',
      data: { email: `p1-cancel-cust-${stamp}@example.test`, password: randomUUID(), roles: ['customer'] },
      context: { isSystemSeed: true },
    });
    const category = await payload.create({
      collection: 'categories',
      data: { title: `P1 Cancel Cat ${stamp}`, slug: `p1-cancel-cat-${stamp}` },
    });
    const product = await payload.create({
      collection: 'products',
      data: {
        title: `P1 Cancel Flask ${stamp}`,
        slug: `p1-cancel-flask-${stamp}`,
        sku: `P1-CANCEL-${stamp}`,
        productType: 'physical',
        minOrderQuantity: 10,
        basePrice: 200,
        customizationFee: 0,
        enableVariants: false,
        category: category.id,
        _status: 'published',
      },
    });
    await openFixtureStock(payload, 'product', product.id);
    await setTestPilotFulfillment(payload, {});

    const coupon = await payload.create({
      collection: 'coupons',
      overrideAccess: true,
      data: {
        code: `CANCELME-${stamp}`,
        isActive: true,
        discountType: 'fixed',
        discountValue: 150,
        currency: 'EGP',
        minSubtotal: 500,
        maxUses: 1,
        usedCount: 0,
        eligibleCategoryIds: [category.id],
      },
    });

    const cart = await getOrCreateCart(payload, undefined, customer.id);
    let createdOrderId: number | undefined;

    try {
      await addItemToCart(payload, cart.id, { productId: product.id, quantity: 10, operationKey: `add-${stamp}` });
      const quote = await buildCheckoutQuote(payload, cart.id, {
        method: 'shipping',
        governorate: 'Cairo',
        couponCode: coupon.code,
        customerId: customer.id,
      });
      expect(quote.discountAmount).toBe(150);

      const created = await createOrderFromCart(payload, {
        cartId: cart.id,
        idempotencyKey: `p1-cancel-${stamp}`,
        couponCode: coupon.code,
        user: customer,
        customer: {
          email: customer.email,
          companyName: 'P1 Cancel Corp',
          contactPerson: 'Buyer',
          phone: '01012345678',
        },
        delivery: {
          method: 'shipping',
          ...confirmedTestDelivery(quote),
          shippingAddress: { governorate: 'Cairo', city: 'Nasr City', streetAddress: '10 Test St' },
        },
        paymentMethod: 'cod',
        expectedGrandTotal: quote.grandTotal,
        expectedQuoteConfirmation: quote.confirmation,
      });
      createdOrderId = created.order.id;

      const afterOrder = await payload.findByID({ collection: 'coupons', id: coupon.id, overrideAccess: true });
      expect(afterOrder.usedCount).toBe(1);

      await cancelOrderBeforeDispatch(payload, {
        orderId: createdOrderId,
        reason: 'Customer requested cancellation before dispatch',
        actor: opsUser,
      });

      const afterCancel = await payload.findByID({ collection: 'coupons', id: coupon.id, overrideAccess: true });
      expect(afterCancel.usedCount).toBe(0);

      const redemptions = await drizzle.execute(sql`
        SELECT "status", "customer_id", "line_allocations"
        FROM "coupon_redemptions"
        WHERE "coupon_id" = ${coupon.id} AND "order_id" = ${createdOrderId};
      `);
      expect(redemptions.rows?.[0]?.status).toBe('released');
      expect(Number(redemptions.rows?.[0]?.customer_id)).toBe(customer.id);
      expect(Array.isArray(redemptions.rows?.[0]?.line_allocations)).toBe(true);
    } finally {
      await drizzle.execute(sql`DELETE FROM "coupon_redemptions" WHERE "coupon_id" = ${coupon.id};`);
      await payload.delete({ collection: 'coupons', id: coupon.id, overrideAccess: true }).catch(() => {});
      if (createdOrderId) {
        await drizzle.execute(sql`DELETE FROM "fulfillment_jobs" WHERE "order_id" = ${createdOrderId};`).catch(() => {});
        await drizzle.execute(sql`DELETE FROM "inventory_movements" WHERE "order_id" = ${createdOrderId};`).catch(() => {});
        await drizzle.execute(sql`DELETE FROM "orders" WHERE "id" = ${createdOrderId};`).catch(() => {});
      }
      await payload.delete({ collection: 'carts', id: cart.id, overrideAccess: true }).catch(() => {});
      await drizzle.execute(sql`DELETE FROM "inventory_movements" WHERE "sku" = ${`P1-CANCEL-${stamp}`};`).catch(() => {});
      await drizzle.execute(sql`DELETE FROM "inventory_balances" WHERE "sku" = ${`P1-CANCEL-${stamp}`};`).catch(() => {});
      await payload.delete({ collection: 'products', id: product.id, overrideAccess: true }).catch(() => {});
      await payload.delete({ collection: 'categories', id: category.id, overrideAccess: true }).catch(() => {});
      await payload.delete({ collection: 'users', id: customer.id, overrideAccess: true }).catch(() => {});
      await payload.delete({ collection: 'users', id: opsUser.id, overrideAccess: true }).catch(() => {});
      await restoreProfile();
    }
  });

  it('initiates Paymob idempotently, settles discounted zone order via webhook, and reconciles expired attempts', async () => {
    const drizzle = (payload.db as { drizzle?: { execute: (q: unknown) => Promise<unknown> } })?.drizzle;
    expect(drizzle).toBeDefined();
    if (!drizzle) return;

    const stamp = randomUUID().slice(0, 8);
    const restoreProfile = await configureTestMerchantProfile(payload);
    const prevEnv = {
      ENABLE_PAYMOB_GATEWAY: process.env.ENABLE_PAYMOB_GATEWAY,
      PAYMOB_API_KEY: process.env.PAYMOB_API_KEY,
      PAYMOB_INTEGRATION_ID: process.env.PAYMOB_INTEGRATION_ID,
      PAYMOB_IFRAME_ID: process.env.PAYMOB_IFRAME_ID,
      PAYMOB_HMAC_SECRET: process.env.PAYMOB_HMAC_SECRET,
    };

    const staff = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        email: `p1-paymob-staff-${stamp}@example.com`,
        password: 'StaffPassword123!Secure',
        name: 'Paymob Staff',
        roles: ['super_admin'],
      },
      context: { isSystemSeed: true },
    });

    const customer = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        email: `p1-paymob-buyer-${stamp}@example.com`,
        password: 'BuyerPassword123!Secure',
        name: 'Paymob Buyer',
        roles: ['customer'],
      },
      context: { isSystemSeed: true },
    });

    const sku = `P1-PAYMOB-${stamp}`;
    const product = await payload.create({
      collection: 'products',
      overrideAccess: true,
      data: {
        title: `Paymob Test Product ${stamp}`,
        slug: `paymob-prod-${stamp}`,
        sku,
        productType: 'physical',
        itemType: 'physical',
        minOrderQuantity: 10,
        basePrice: 100,
        priceInEGP: 100,
        enableVariants: false,
        _status: 'published',
      },
    });
    await openFixtureStock(payload, 'product', product.id);

    const zone = await payload.create({
      collection: 'shipping-zones',
      overrideAccess: true,
      data: {
        code: `PM-ZONE-${stamp}`,
        nameAr: 'منطقة بايموب',
        nameEn: 'Paymob Zone',
        isActive: true,
        priority: 1,
        regionCodes: ['EG-C'],
        methods: [
          {
            id: 'std',
            method: 'shipping',
            labelAr: 'شحن قياسي',
            labelEn: 'Standard',
            amount: 50,
            codAllowed: true,
            isActive: true,
          },
        ],
      },
    });

    const coupon = await payload.create({
      collection: 'coupons',
      overrideAccess: true,
      data: {
        code: `PMPAY-${stamp}`,
        isActive: true,
        discountType: 'fixed',
        discountValue: 100,
        currency: 'EGP',
        minSubtotal: 0,
        usedCount: 0,
        eligibleProductIds: [product.id],
      },
    });

    const cart1 = await getOrCreateCart(payload, undefined, customer.id);
    const cart2 = await getOrCreateCart(payload, undefined, customer.id);
    let orderId1: number | undefined;
    let orderId2: number | undefined;

    try {
      // Missing credentials -> unavailable
      process.env.ENABLE_PAYMOB_GATEWAY = 'true';
      delete process.env.PAYMOB_API_KEY;
      expect(isPaymobConfigured()).toBe(false);

      // Configured credentials
      process.env.PAYMOB_API_KEY = 'test-api-key';
      process.env.PAYMOB_INTEGRATION_ID = '12345';
      process.env.PAYMOB_IFRAME_ID = '999';
      process.env.PAYMOB_HMAC_SECRET = 'test-hmac-secret-32chars-minimum-ok';
      expect(isPaymobConfigured()).toBe(true);

      await addItemToCart(payload, cart1.id, { productId: product.id, quantity: 10, operationKey: randomUUID() });
      const quote1 = await buildCheckoutQuote(payload, cart1.id, {
        method: 'shipping',
        governorate: 'Cairo',
        optionId: `${zone.code}:std`,
        couponCode: coupon.code,
        customerId: customer.id,
      });
      expect(quote1.paymentMethods).toContain('paymob');
      expect(quote1.grandTotal).toBe(950); // 10*100 + 50 - 100

      const created1 = await createOrderFromCart(payload, {
        cartId: cart1.id,
        idempotencyKey: `pm-order1-${stamp}`,
        couponCode: coupon.code,
        user: customer,
        customer: {
          email: customer.email,
          companyName: 'Paymob Corp',
          contactPerson: 'Paymob Buyer',
          phone: '01012345678',
        },
        delivery: {
          method: 'shipping',
          ...confirmedTestDelivery(quote1),
          shippingAddress: { governorate: 'Cairo', city: 'Nasr City', streetAddress: '10 Paymob St' },
        },
        paymentMethod: 'paymob',
        expectedGrandTotal: quote1.grandTotal,
        expectedQuoteConfirmation: quote1.confirmation,
      });
      const o1 = created1.order.id;
      orderId1 = o1;

      let fetchCalls = 0;
      const stubFetch: typeof fetch = async (url) => {
        fetchCalls += 1;
        const u = String(url);
        if (u.endsWith('/auth/tokens')) return new Response(JSON.stringify({ token: 'tok-1' }), { status: 200 });
        if (u.endsWith('/ecommerce/orders')) return new Response(JSON.stringify({ id: 88001 }), { status: 200 });
        if (u.endsWith('/acceptance/payment_keys')) return new Response(JSON.stringify({ token: 'pk-1' }), { status: 200 });
        return new Response('{}', { status: 404 });
      };

      const init1 = await initiatePaymobPayment(payload, {
        orderId: o1,
        customerId: customer.id,
        fetchImpl: stubFetch,
      });
      expect(init1.reused).toBe(false);
      expect(init1.amountCents).toBe(95000);
      expect(init1.checkoutUrl).toContain('999?payment_token=pk-1');
      expect(fetchCalls).toBe(3);

      const init1Replay = await initiatePaymobPayment(payload, {
        orderId: o1,
        customerId: customer.id,
        fetchImpl: stubFetch,
      });
      expect(init1Replay.reused).toBe(true);
      expect(init1Replay.attemptId).toBe(init1.attemptId);
      expect(fetchCalls).toBe(3);

      const txnId1 = Math.floor(100000 + Math.random() * 800000);
      const txObj1: PaymobTransactionObj = {
        id: txnId1,
        pending: false,
        amount_cents: 95000,
        success: true,
        is_auth: false,
        is_capture: true,
        is_standalone_payment: true,
        is_voided: false,
        is_refunded: false,
        is_3d_secure: true,
        integration_id: 12345,
        order: { id: 88001, merchant_order_id: String(o1) },
        created_at: new Date().toISOString(),
        currency: 'EGP',
        error_occured: false,
        has_parent_transaction: false,
        owner: 1,
        source_data: { type: 'card', pan: '1234', sub_type: 'Visa' },
      };
      const webhookRes1 = await processPaymobWebhook({
        payload,
        body: { type: 'TRANSACTION', obj: txObj1 },
        signature: calculatePaymobHmac(txObj1, process.env.PAYMOB_HMAC_SECRET!),
        hmacSecret: process.env.PAYMOB_HMAC_SECRET!,
      });
      expect(webhookRes1.status).toBe('SUCCESS');

      const settled = await payload.findByID({ collection: 'orders', id: o1, depth: 0 });
      expect(settled.paymentStatus).toBe('paid');
      expect(settled.grandTotalPiastres).toBe(95000);

      // Expiry reconciliation + late verified success review log
      await addItemToCart(payload, cart2.id, { productId: product.id, quantity: 10, operationKey: randomUUID() });
      const quote2 = await buildCheckoutQuote(payload, cart2.id, {
        method: 'shipping',
        governorate: 'Cairo',
        optionId: `${zone.code}:std`,
        customerId: customer.id,
      });
      const created2 = await createOrderFromCart(payload, {
        cartId: cart2.id,
        idempotencyKey: `pm-order2-${stamp}`,
        user: customer,
        customer: {
          email: customer.email,
          companyName: 'Paymob Corp',
          contactPerson: 'Paymob Buyer',
          phone: '01012345678',
        },
        delivery: {
          method: 'shipping',
          ...confirmedTestDelivery(quote2),
          shippingAddress: { governorate: 'Cairo', city: 'Nasr City', streetAddress: '10 Paymob St' },
        },
        paymentMethod: 'paymob',
        expectedGrandTotal: quote2.grandTotal,
        expectedQuoteConfirmation: quote2.confirmation,
      });
      const o2 = created2.order.id;
      orderId2 = o2;

      await initiatePaymobPayment(payload, {
        orderId: o2,
        customerId: customer.id,
        fetchImpl: async (url) => {
          const u = String(url);
          if (u.endsWith('/auth/tokens')) return new Response(JSON.stringify({ token: 'tok-2' }), { status: 200 });
          if (u.endsWith('/ecommerce/orders')) return new Response(JSON.stringify({ id: 88002 }), { status: 200 });
          return new Response(JSON.stringify({ token: 'pk-2' }), { status: 200 });
        },
      });

      const exp = await expirePendingPaymobAttempts(payload, {
        now: new Date(Date.now() + 120 * 60_000),
        maxAgeMinutes: 60,
        actor: { id: staff.id, roles: ['super_admin'] },
      });
      expect(exp.expiredOrderIds).toContain(o2);

      const cancelled2 = await payload.findByID({ collection: 'orders', id: o2, depth: 0 });
      expect(cancelled2.orderStatus).toBe('cancelled');

      const lateTx: PaymobTransactionObj = {
        ...txObj1,
        id: txnId1 + 1,
        amount_cents: Math.round(quote2.grandTotal * 100),
        order: { id: 88002, merchant_order_id: String(o2) },
      };
      const lateRes = await processPaymobWebhook({
        payload,
        body: { type: 'TRANSACTION', obj: lateTx },
        signature: calculatePaymobHmac(lateTx, process.env.PAYMOB_HMAC_SECRET!),
        hmacSecret: process.env.PAYMOB_HMAC_SECRET!,
      });
      expect(lateRes.status).toBe('SUCCESS');

      const reviewed = await payload.findByID({ collection: 'orders', id: o2, depth: 0 });
      expect(reviewed.orderStatus).toBe('cancelled');
      expect(reviewed.paymentStatus).toBe('unpaid');
      const auditText = (reviewed.auditLog || []).map((l: any) => l.entry).join('\n');
      expect(auditText).toContain('[FINANCE_REVIEW_REQUIRED]');
      const lateAttempts = await payload.find({
        collection: 'payment-attempts',
        where: {
          and: [
            { order: { equals: o2 } },
            { providerTransactionId: { equals: String(lateTx.id) } },
          ],
        },
      });
      expect(lateAttempts.docs[0]?.status).toBe('succeeded_duplicate');
    } finally {
      for (const [k, v] of Object.entries(prevEnv)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
      for (const oid of [orderId1, orderId2].filter((x): x is number => typeof x === 'number')) {
        await drizzle.execute(sql`DELETE FROM "payment_events" WHERE "order_id" = ${oid};`).catch(() => {});
        await drizzle.execute(sql`DELETE FROM "payment_attempts" WHERE "order_id" = ${oid};`).catch(() => {});
        await drizzle.execute(sql`DELETE FROM "coupon_redemptions" WHERE "order_id" = ${oid};`).catch(() => {});
        await drizzle.execute(sql`DELETE FROM "fulfillment_jobs" WHERE "order_id" = ${oid};`).catch(() => {});
        await drizzle.execute(sql`DELETE FROM "inventory_movements" WHERE "order_id" = ${oid};`).catch(() => {});
        await drizzle.execute(sql`DELETE FROM "orders" WHERE "id" = ${oid};`).catch(() => {});
      }
      await payload.delete({ collection: 'carts', id: cart1.id, overrideAccess: true }).catch(() => {});
      await payload.delete({ collection: 'carts', id: cart2.id, overrideAccess: true }).catch(() => {});
      await drizzle.execute(sql`DELETE FROM "inventory_movements" WHERE "sku" = ${sku};`).catch(() => {});
      await drizzle.execute(sql`DELETE FROM "inventory_balances" WHERE "sku" = ${sku};`).catch(() => {});
      await payload.delete({ collection: 'coupons', id: coupon.id, overrideAccess: true }).catch(() => {});
      await payload.delete({ collection: 'shipping-zones', id: zone.id, overrideAccess: true }).catch(() => {});
      await payload.delete({ collection: 'products', id: product.id, overrideAccess: true }).catch(() => {});
      await payload.delete({ collection: 'users', id: customer.id, overrideAccess: true }).catch(() => {});
      await payload.delete({ collection: 'users', id: staff.id, overrideAccess: true }).catch(() => {});
      await restoreProfile();
    }
  });
});
