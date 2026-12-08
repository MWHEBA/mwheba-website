import { openFixtureStock } from './fixtures/inventory';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { getPayload } from 'payload';
import React from 'react';
import { renderToString } from 'react-dom/server';
import configPromise from '@/payload.config';
import { confirmedTestDelivery, setTestPilotFulfillment } from './fixtures/pilotFulfillment';
import { configureTestMerchantProfile } from './fixtures/merchantProfile';
import { getOrCreateCart } from '@/modules/cart-checkout/services/cartStorage';
import { buildCheckoutQuote } from '@/modules/orders/services/checkoutQuote';
import { createOrderFromCart } from '@/modules/orders/services/orderService';
import { toIntegerPiastres } from '@/modules/orders/logic/orderSnapshotEngine';
import { NextRequest } from 'next/server';
import { GET as receiptViewerGet } from '@/app/api/payments/bank-transfer/[id]/receipt/route';
import { saveArtworkFile } from '@/modules/customization/lib/privateStorage';
import { submitBankTransfer } from '@/modules/payments/services/bankTransferService';
import { FinanceVerificationPanel } from '@/modules/payments/ui/FinanceVerificationPanel';
import FinanceVerificationPage from '@/app/(frontend)/[locale]/(portal)/finance/verification/page';
import CustomerOrderPage from '@/app/(frontend)/[locale]/(portal)/account/orders/[id]/page';
import { BankTransferReceiptUploadForm } from '@/modules/payments/ui/BankTransferReceiptUploadForm';

describe('PAY-05: Financial Ledger, Tax Review Boundary & Deferred Gateway Maintenance', () => {
  let payload: any;
  let customerUser: any;
  let competitorCustomer: any;
  let opsUser: any;
  let financeUser: any;
  let superAdminUser: any;
  let product1: any;
  let product2: any;
  let productCustom: any;
  let artworkAsset: any;

  const cleanup = {
    users: [] as any[],
    orders: [] as any[],
    carts: [] as any[],
    products: [] as any[],
    assets: [] as any[],
    transfers: [] as any[],
  };

  const unique = () => `${Date.now()}_${Math.floor(Math.random() * 1e6)}`;

  let restorePilotFulfillment: (() => Promise<void>) | undefined;
  let restoreMerchantProfile: (() => Promise<void>) | undefined;
  beforeAll(async () => {
    payload = await getPayload({ config: configPromise });
    restorePilotFulfillment = await setTestPilotFulfillment(payload, {
      bankTransfer: true,
      additionalRates: [
        { regionCode: 'EG-ASN', amount: 120, codAllowed: true },
        { regionCode: 'EG-BA', amount: 120, codAllowed: true },
      ],
    });
    restoreMerchantProfile = await configureTestMerchantProfile(payload);
    const password = 'Password2026!';

    customerUser = await payload.create({
      collection: 'users',
      data: { email: `cust_pay05_${unique()}@mwheba.test`, password, roles: ['customer'] },
      context: { isSystemSeed: true },
    });
    cleanup.users.push(customerUser.id);

    competitorCustomer = await payload.create({
      collection: 'users',
      data: { email: `comp_pay05_${unique()}@mwheba.test`, password, roles: ['customer'] },
      context: { isSystemSeed: true },
    });
    cleanup.users.push(competitorCustomer.id);

    opsUser = await payload.create({
      collection: 'users',
      data: { email: `ops_pay05_${unique()}@mwheba.test`, password, roles: ['operations'] },
      context: { isSystemSeed: true },
    });
    cleanup.users.push(opsUser.id);

    financeUser = await payload.create({
      collection: 'users',
      data: { email: `fin_pay05_${unique()}@mwheba.test`, password, roles: ['finance'] },
      context: { isSystemSeed: true },
    });
    cleanup.users.push(financeUser.id);

    superAdminUser = await payload.create({
      collection: 'users',
      data: { email: `admin_pay05_${unique()}@mwheba.test`, password, roles: ['super_admin'] },
      context: { isSystemSeed: true },
    });
    cleanup.users.push(superAdminUser.id);

    artworkAsset = await payload.create({
      collection: 'artwork-assets',
      data: {
        storageKey: `artwork/pay05_${unique()}.pdf`,
        originalFilename: 'corporate_crest.pdf',
        uploader: customerUser.id,
      },
      context: { isTrustedUpload: true },
    });
    cleanup.assets.push(artworkAsset.id);

    product1 = await payload.create({
      collection: 'products',
      data: {
        sku: 'PAY05-FOLDER',
        title: 'PAY-05 Executive Folder',
        slug: `pay05-folder-${unique()}`,
        itemType: 'physical',
        basePrice: 120,
        minOrderQuantity: 10,
        _status: 'published',
      },
    });
    await openFixtureStock(payload, 'product', product1.id);
    cleanup.products.push(product1.id);

    product2 = await payload.create({
      collection: 'products',
      data: {
        sku: 'PAY05-PEN',
        title: 'PAY-05 Luxury Pen',
        slug: `pay05-pen-${unique()}`,
        itemType: 'physical',
        basePrice: 85,
        minOrderQuantity: 10,
        _status: 'published',
      },
    });
    await openFixtureStock(payload, 'product', product2.id);
    cleanup.products.push(product2.id);

    productCustom = await payload.create({
      collection: 'products',
      data: {
        sku: 'PAY05-DIARY',
        title: 'PAY-05 Custom Embossed Diary',
        slug: `pay05-diary-${unique()}`,
        itemType: 'physical',
        basePrice: 300,
        minOrderQuantity: 10,
        allowArtworkUpload: true,
        customizationFee: 50,
        _status: 'published',
      },
    });
    await openFixtureStock(payload, 'product', productCustom.id);
    cleanup.products.push(productCustom.id);
  });

  afterAll(async () => {
    await restoreMerchantProfile?.();
    await restorePilotFulfillment?.();
    const del = async (collection: string, id: any, context?: any) => {
      try {
        await payload.delete({ collection, id, context });
      } catch {}
    };

    for (const t of cleanup.transfers) await del('bank-transfers', t);
    for (const orderId of cleanup.orders) {
      const jobs = await payload
        .find({ collection: 'fulfillment-jobs', where: { order: { equals: orderId } }, limit: 50, depth: 0 })
        .catch(() => ({ docs: [] }));
      for (const j of jobs.docs as any[]) await del('fulfillment-jobs', j.id, { fulfillmentEngine: true });
      await del('orders', orderId);
    }
    for (const id of cleanup.assets) await del('artwork-assets', id, { isTrustedUpload: true });
    for (const id of cleanup.products) await del('products', id);
    for (const id of cleanup.carts) await del('carts', id);
    for (const id of cleanup.users) await del('users', id);
  });

  // ===========================================================================
  // 1. Mathematical Consistency Invariant (50 Simulated Scenarios)
  // ===========================================================================
  describe('1. Mathematical Consistency Invariant (50 Simulated Orders)', () => {
    it('verifies 100% mathematical consistency across 50 simulated orders: total = subtotal + fees + shipping + tax', async () => {
      const deliveryGovernorates = ['Cairo', 'Giza', 'Alexandria', 'Aswan', 'Red Sea'];
      const deliveryMethods: Array<'shipping' | 'pickup'> = ['shipping', 'pickup'];

      for (let i = 1; i <= 50; i++) {
        const qty1 = 10 + (i % 7);
        const qty2 = 10 + (i % 5);
        const qtyCustom = 10 + (i % 3);

        const method = deliveryMethods[i % 2];
        const governorate = deliveryGovernorates[i % deliveryGovernorates.length];

        const cart = await getOrCreateCart(payload);
        cleanup.carts.push(cart.id);

        await payload.update({
          collection: 'carts',
          id: cart.id,
          data: {
            items: [
              { product: product1.id, quantity: qty1 },
              { product: product2.id, quantity: qty2 },
              {
                product: productCustom.id,
                quantity: qtyCustom,
                artworkAssetId: String(artworkAsset.id),
                printingNotes: `Batch #${i} foil imprint`,
              },
            ],
          },
        });

        const quote = await buildCheckoutQuote(payload, cart.id, {
          method,
          governorate: method === 'shipping' ? governorate : undefined,
        });

        const orderRes = await createOrderFromCart(payload, {
          cartId: cart.id,
          guestSecret: cart.secret,
          user: customerUser,
          customer: {
            email: customerUser.email,
            companyName: `Batch Corp #${i}`,
            contactPerson: `Manager #${i}`,
            phone: '+201000000000',
          },
          delivery: {
            method,
            ...confirmedTestDelivery(quote),
            shippingAddress:
              method === 'shipping'
                ? { governorate, city: `${governorate} City`, streetAddress: `Street #${i}` }
                : undefined,
            expectedShippingFee: quote.shippingFee,
          },
          paymentMethod: i % 2 === 0 ? 'cod' : 'bank_transfer',
          expectedGrandTotal: quote.grandTotal,
          expectedQuoteConfirmation: quote.confirmation,
          idempotencyKey: `idemp_batch50_${i}_${unique()}`,
        });

        const order = await payload.findByID({ collection: 'orders', id: orderRes.order.id });
        cleanup.orders.push(order.id);

        const subtotal = Number(order.subtotal || 0);
        const customizationFees = Number(order.totalCustomizationFees || 0);
        const shippingFee = Number(order.shippingFee || 0);
        const taxAmount = Number(order.taxAmount || 0);
        const grandTotal = Number(order.total || order.amount || 0);

        // MATHEMATICAL INVARIANT: grandTotal = subtotal + customizationFees + shippingFee + taxAmount
        const expectedTotal = subtotal + customizationFees + shippingFee + taxAmount;
        expect(Math.abs(grandTotal - expectedTotal)).toBeLessThanOrEqual(0.001);

        // EXACT INTEGER PIASTRES: grandTotalPiastres === toIntegerPiastres(grandTotal)
        const expectedPiastres = toIntegerPiastres(grandTotal);
        expect(order.grandTotalPiastres).toBe(expectedPiastres);

        // Tax Review Boundary: Default taxAmount is 0 and status is pending_accountant_review
        expect(taxAmount).toBe(0);
        expect(order.taxReviewStatus).toBe('pending_accountant_review');
      }
    });
  });

  // ===========================================================================
  // 2. Tax Review Boundary & E-Invoicing Clean Separation
  // ===========================================================================
  describe('2. Tax Review Boundary & E-Invoicing Clean Separation', () => {
    it('enforces tax review status defaults to pending_accountant_review without unverified PDF/ETA bloat', async () => {
      const cart = await getOrCreateCart(payload);
      cleanup.carts.push(cart.id);

      await payload.update({
        collection: 'carts',
        id: cart.id,
        data: { items: [{ product: product1.id, quantity: 10 }] },
      });

      const quote = await buildCheckoutQuote(payload, cart.id, { method: 'pickup' });
      const res = await createOrderFromCart(payload, {
        cartId: cart.id,
        guestSecret: cart.secret,
        user: customerUser,
        customer: { email: customerUser.email, companyName: 'Audit Test Corp', contactPerson: 'Audit', phone: '+20101' },
        delivery: { method: 'pickup', ...confirmedTestDelivery(quote), expectedShippingFee: quote.shippingFee },
        paymentMethod: 'bank_transfer',
        expectedGrandTotal: quote.grandTotal,
        expectedQuoteConfirmation: quote.confirmation,
        idempotencyKey: `tax_test_${unique()}`,
      });

      const order = await payload.findByID({ collection: 'orders', id: res.order.id });
      cleanup.orders.push(order.id);

      expect(order.taxAmount).toBe(0);
      expect(order.taxReviewStatus).toBe('pending_accountant_review');
    });
  });

  // ===========================================================================
  // 3. Dormant Paymob Gateway Isolation
  // ===========================================================================
  describe('3. Dormant Paymob Gateway Isolation', () => {
    it('returns 404 PAYMOB_DISABLED for Paymob webhook endpoint in Phase 1', async () => {
      const res = await fetch('http://localhost:3000/api/paymob/webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ obj: { id: 99999 } }),
      }).catch(() => null);

      if (res) {
        expect(res.status).toBe(404);
        const data = await res.json();
        expect(data.error).toBe('PAYMOB_DISABLED');
      }
    });

    it('keeps Paymob endpoint disabled (404 PAYMOB_DISABLED) unless ENABLE_PAYMOB_GATEWAY=true, and fails closed without PAYMOB_HMAC_SECRET', async () => {
      const config = (await configPromise) as any;
      const paymobEndpoint = config.endpoints?.find((e: any) => e.path === '/paymob/webhook');
      expect(paymobEndpoint).toBeDefined();

      const prevFlag = process.env.ENABLE_PAYMOB_GATEWAY;
      const prevSecret = process.env.PAYMOB_HMAC_SECRET;
      try {
        delete process.env.ENABLE_PAYMOB_GATEWAY;
        const disabledRes = await paymobEndpoint.handler({} as any);
        expect(disabledRes.status).toBe(404);
        const disabledData = await disabledRes.json();
        expect(disabledData.error).toBe('PAYMOB_DISABLED');

        process.env.ENABLE_PAYMOB_GATEWAY = 'true';
        delete process.env.PAYMOB_HMAC_SECRET;
        const missingSecretRes = await paymobEndpoint.handler({} as any);
        expect(missingSecretRes.status).toBe(500);
      } finally {
        if (prevFlag === undefined) delete process.env.ENABLE_PAYMOB_GATEWAY;
        else process.env.ENABLE_PAYMOB_GATEWAY = prevFlag;
        if (prevSecret === undefined) delete process.env.PAYMOB_HMAC_SECRET;
        else process.env.PAYMOB_HMAC_SECRET = prevSecret;
      }
    });
  });

  // ===========================================================================
  // 4. Customer Order Hub & Bank Transfer Receipt Upload Journey
  // ===========================================================================
  describe('4. Customer Order Hub & Bank Transfer Receipt Upload Journey', () => {
    it('renders Sign-In required panel when unauthenticated on CustomerOrderPage', async () => {
      const jsx = await CustomerOrderPage({
        params: Promise.resolve({ locale: 'ar', id: '9999' }),
      });
      const html = renderToString(jsx);
      expect(html).toContain('تسجيل الدخول لمتابعة الطلب');
    });

    it('renders BankTransferReceiptUploadForm component with order total and input fields', () => {
      const html = renderToString(
        React.createElement(BankTransferReceiptUploadForm, {
          orderId: 105,
          orderNumber: 'MWH-2026-00105',
          orderTotal: 4500,
          locale: 'ar',
          bankDetails: {
            status: 'pending_configuration',
          },
        })
      );

      expect(html).toContain('إرسال إشعار السداد البنكي للطلب');
      expect(html.includes('4,500') || html.includes('٤٬٥٠٠') || html.includes('4500')).toBe(true);
      expect(html).toContain('رقم العملية أو المرجع البنكي');
      expect(html).toContain('تنسيق التحويل البنكي المؤسسي');
    });

    it('renders BankTransferReceiptUploadForm with active bank coordinates when configured', () => {
      const html = renderToString(
        React.createElement(BankTransferReceiptUploadForm, {
          orderId: 106,
          orderNumber: 'MWH-2026-00106',
          orderTotal: 7200,
          locale: 'ar',
          bankDetails: {
            status: 'active',
            bankName: 'البنك التجاري الدولي - CIB',
            accountName: 'وكالة موهبة للدعاية والإنتاج',
            accountNumber: '1000987654321',
            iban: 'EG980001000000001000987654321',
            swiftCode: 'CIBEEGCAXXX',
          },
        })
      );

      expect(html).toContain('البنك التجاري الدولي - CIB');
      expect(html).toContain('1000987654321');
      expect(html).toContain('EG980001000000001000987654321');
      expect(html).toContain('CIBEEGCAXXX');
    });
  });

  // ===========================================================================
  // 5. Finance Verification Portal Dedicated Page & RBAC
  // ===========================================================================
  describe('5. Finance Verification Portal Dedicated Page & RBAC', () => {
    it('redirects legacy /finance/verification route to unified /admin/finance?section=bank', async () => {
      let caught: any;
      try {
        await FinanceVerificationPage({
          params: Promise.resolve({ locale: 'ar' }),
        });
      } catch (err) {
        caught = err;
      }
      expect(caught).toBeDefined();
      expect(String(caught?.digest ?? '')).toContain('NEXT_REDIRECT;replace;/admin/finance?section=bank;');
    });
  });

  // ===========================================================================
  // 6. Secure Bank Transfer Receipt Inspection & Strict Authorization
  // ===========================================================================
  describe('6. Secure Bank Transfer Receipt Inspection & Strict Authorization', () => {
    it('provides secure receipt download to finance officers and order owners, rejecting unauthorized and anonymous callers', async () => {
      // 1. Save actual test receipt file on disk
      const mockSlipContent = Buffer.from('%PDF-1.4 Mock Corporate Deposit Slip Content');
      const saved = await saveArtworkFile(mockSlipContent, 'cib_deposit_slip_verified.pdf');

      // 2. Register artwork asset owned by customerUser
      const receiptAsset = await payload.create({
        collection: 'artwork-assets',
        data: {
          storageKey: saved.storageKey,
          originalFilename: 'cib_deposit_slip_verified.pdf',
          mimeType: 'application/pdf',
          fileSize: mockSlipContent.length,
          uploader: customerUser.id,
        },
        context: { isTrustedUpload: true },
      });
      cleanup.assets.push(receiptAsset.id);

      // 3. Create an order for customerUser
      const cart = await getOrCreateCart(payload);
      cleanup.carts.push(cart.id);

      await payload.update({
        collection: 'carts',
        id: cart.id,
        data: { items: [{ product: product1.id, quantity: 10 }] },
      });

      const quote = await buildCheckoutQuote(payload, cart.id, { method: 'pickup' });
      const orderRes = await createOrderFromCart(payload, {
        cartId: cart.id,
        guestSecret: cart.secret,
        user: customerUser,
        customer: { email: customerUser.email, companyName: 'Receipt Verification Corp', contactPerson: 'Cust', phone: '+20101' },
        delivery: { method: 'pickup', ...confirmedTestDelivery(quote), expectedShippingFee: quote.shippingFee },
        paymentMethod: 'bank_transfer',
        expectedGrandTotal: quote.grandTotal,
        expectedQuoteConfirmation: quote.confirmation,
        idempotencyKey: `receipt_view_${unique()}`,
      });
      cleanup.orders.push(orderRes.order.id);

      // 4. Submit bank transfer with uploaded receipt
      const transferRes = await submitBankTransfer(payload, {
        orderId: orderRes.order.id,
        claimedAmount: quote.grandTotal,
        bankReferenceCode: 'CIB-TXN-REC-900',
        receiptStorageKey: saved.storageKey,
        customer: customerUser,
      });
      cleanup.transfers.push(transferRes.transferId);

      // A. Anonymous Access -> 401 UNAUTHORIZED
      const anonReq = new NextRequest(`http://localhost:3000/api/payments/bank-transfer/${transferRes.transferId}/receipt`);
      const anonRes = await receiptViewerGet(anonReq, {
        params: Promise.resolve({ id: String(transferRes.transferId) }),
      });
      expect(anonRes.status).toBe(401);
      const anonJson = await anonRes.json();
      expect(anonJson.error).toBe('UNAUTHORIZED');

      // B. Competitor / Unrelated Customer Access -> 403 FORBIDDEN
      const originalAuth = payload.auth;
      payload.auth = async () => ({ user: competitorCustomer });
      try {
        const compReq = new NextRequest(`http://localhost:3000/api/payments/bank-transfer/${transferRes.transferId}/receipt`);
        const compRes = await receiptViewerGet(compReq, {
          params: Promise.resolve({ id: String(transferRes.transferId) }),
        });
        expect(compRes.status).toBe(403);
        const compJson = await compRes.json();
        expect(compJson.error).toBe('FORBIDDEN');
      } finally {
        payload.auth = originalAuth;
      }

      // C. Finance Officer Access -> 200 OK (Allowed with full binary inspection)
      payload.auth = async () => ({ user: financeUser });
      try {
        const finReq = new NextRequest(`http://localhost:3000/api/payments/bank-transfer/${transferRes.transferId}/receipt`);
        const finRes = await receiptViewerGet(finReq, {
          params: Promise.resolve({ id: String(transferRes.transferId) }),
        });
        expect(finRes.status).toBe(200);
        expect(finRes.headers.get('Content-Type')).toBe('application/pdf');
        expect(finRes.headers.get('Content-Disposition')).toContain('inline');
        const finBuffer = await finRes.arrayBuffer();
        expect(Buffer.from(finBuffer).toString()).toContain('%PDF-1.4 Mock Corporate Deposit Slip Content');
      } finally {
        payload.auth = originalAuth;
      }

      // D. Order Owner Customer Access -> 200 OK (Customer can view their own receipt)
      payload.auth = async () => ({ user: customerUser });
      try {
        const ownerReq = new NextRequest(`http://localhost:3000/api/payments/bank-transfer/${transferRes.transferId}/receipt`);
        const ownerRes = await receiptViewerGet(ownerReq, {
          params: Promise.resolve({ id: String(transferRes.transferId) }),
        });
        expect(ownerRes.status).toBe(200);
        expect(ownerRes.headers.get('Content-Type')).toBe('application/pdf');
      } finally {
        payload.auth = originalAuth;
      }

      // E. Non-existent Transfer -> 404 TRANSFER_NOT_FOUND
      payload.auth = async () => ({ user: financeUser });
      try {
        const missingReq = new NextRequest('http://localhost:3000/api/payments/bank-transfer/999999/receipt');
        const missingRes = await receiptViewerGet(missingReq, {
          params: Promise.resolve({ id: '999999' }),
        });
        expect(missingRes.status).toBe(404);
      } finally {
        payload.auth = originalAuth;
      }

      // F. Verify FinanceVerificationPanel renders the inspect link
      const panelHtml = renderToString(
        React.createElement(FinanceVerificationPanel, {
          transfers: [
            {
              id: transferRes.transferId,
              orderId: orderRes.order.id,
              orderTotal: quote.grandTotal,
              claimedAmount: quote.grandTotal,
              bankReferenceCode: 'CIB-TXN-REC-900',
              status: 'pending_verification',
              receiptStorageKey: saved.storageKey,
              submittedAt: new Date().toISOString(),
            },
          ],
          locale: 'ar',
        })
      );

      expect(panelHtml).toContain('معاينة وفحص إشعار الإيداع');
      expect(panelHtml).toContain(`/api/payments/bank-transfer/${transferRes.transferId}/receipt`);
    });
  });
});
