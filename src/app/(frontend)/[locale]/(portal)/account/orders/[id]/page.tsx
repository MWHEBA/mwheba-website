import React from 'react';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { getPayload } from 'payload';
import configPromise from '@/payload.config';
import { isValidLocale } from '@/shared/lib/i18n';
import { getCommerceSettings } from '@/modules/orders/services/deliveryTariff';
import { fulfillmentRegions, normalizeFulfillmentRegion } from '@/modules/orders/logic/fulfillmentRegions';
import type { CheckoutFulfillmentOption } from '@/modules/orders/services/checkoutFulfillment';
import { BankTransferReceiptUploadForm } from '@/modules/payments/ui/BankTransferReceiptUploadForm';
import { PaymobRetryPaymentPanel } from '@/modules/payments/ui/PaymobRetryPaymentPanel';
import { accountLoginHref } from '@/modules/identity/logic/accountPaths';
import { getMerchantProfile } from '@/modules/identity/services/merchantProfile';
import styles from '../../../portal.module.css';

export const dynamic = 'force-dynamic';

interface OrderPageProps {
  params: Promise<{ locale: string; id: string }>;
}

export async function generateMetadata({ params }: OrderPageProps): Promise<Metadata> {
  const { locale, id } = await params;
  const isArabic = locale === 'ar';
  const profile = await getMerchantProfile();
  const brandName = isArabic ? profile.storeNameAr : profile.storeNameEn;
  return {
    title: isArabic ? `تفاصيل الطلب #${id} | ${brandName}` : `Order #${id} Details | ${brandName}`,
    robots: { index: false, follow: false },
  };
}

const idOf = (rel: any) => (typeof rel === 'object' && rel !== null ? rel.id : rel);

export default async function CustomerOrderPage({ params }: OrderPageProps) {
  const { locale, id } = await params;
  if (!isValidLocale(locale)) notFound();

  const isArabic = locale === 'ar';
  const payload = await getPayload({ config: configPromise });

  let user: any = null;
  try {
    const auth = await payload.auth({ headers: await headers() });
    user = auth?.user ?? null;
  } catch {
    user = null;
  }

  // Unauthenticated visitors must sign in; zero order details disclosed
  if (!user) {
    return (
      <div className={`container ${styles.gateWrap}`}>
        <div className={styles.gateCard}>
          <h2 className={styles.gateTitle}>
            {isArabic ? 'تسجيل الدخول لمتابعة الطلب' : 'Sign In to View Order'}
          </h2>
          <p className={styles.gateDesc}>
            {isArabic
              ? 'يرجى تسجيل الدخول بحساب العميل المسجل للاطلاع على تفاصيل الطلب وإرسال إشعار السداد.'
              : 'Please sign in to inspect order details and submit payment proof.'}
          </p>
          <Link
            href={accountLoginHref(locale, `/${locale}/account/orders/${id}`)}
            prefetch={false}
            className={`btn-primary ${styles.gateBtn}`}
          >
            {isArabic ? 'تسجيل الدخول ←' : 'Sign In →'}
          </Link>
        </div>
      </div>
    );
  }

  const order: any = await payload.findByID({ collection: 'orders', id, depth: 2 }).catch(() => null);
  if (!order || String(idOf(order.customer)) !== String(user.id)) {
    notFound();
  }

  const appliedTariff = order.appliedTariff as (Partial<Pick<CheckoutFulfillmentOption, 'method' | 'label' | 'regionCode' | 'pickup'>> & {
    governorate?: string | null;
  }) | null | undefined;
  const confirmedMethod = appliedTariff?.method;
  const confirmedRegionCode = appliedTariff?.regionCode ?? normalizeFulfillmentRegion(appliedTariff?.governorate);
  const confirmedRegion = fulfillmentRegions.find((region) => region.code === confirmedRegionCode)?.label[locale] ?? appliedTariff?.governorate;
  const pickup = confirmedMethod === 'pickup' ? appliedTariff?.pickup : undefined;

  // Load operational bank details
  const settings = await getCommerceSettings(payload);
  const bankDetails = {
    status: settings.bankDetailsStatus || 'pending_configuration',
    bankName: settings.bankDetailsStatus === 'active' ? settings.bankName : null,
    accountName: settings.bankDetailsStatus === 'active' ? settings.accountName : null,
    accountNumber: settings.bankDetailsStatus === 'active' ? settings.accountNumber : null,
    iban: settings.bankDetailsStatus === 'active' ? settings.iban : null,
    swiftCode: settings.bankDetailsStatus === 'active' ? settings.swiftCode : null,
    instapayHandle: settings.bankDetailsStatus === 'active' ? settings.instapayHandle : null,
    bankInstructions: settings.bankDetailsStatus === 'active' ? settings.bankInstructions : null,
  };

  // Find any submitted bank transfer record for this order
  let existingTransfer: any = null;
  if (order.paymentMethod === 'bank_transfer') {
    const transfers = await payload.find({
      collection: 'bank-transfers',
      where: { order: { equals: order.id } },
      sort: '-createdAt',
      limit: 1,
    });
    existingTransfer = transfers.docs[0] || null;
  }

  // Check if order has service items requiring a brief
  const hasServiceItems = Array.isArray(order.items) && order.items.some((i: any) => i.fulfillmentType === 'service');

  const orderTotal = Number(order.total || order.amount || 0);
  const isCod = order.paymentMethod === 'cod';
  const codOrderClosed = order.orderStatus === 'cancelled' || order.status === 'cancelled'
    || order.fulfillmentStatus === 'returned_to_origin' || order.fulfillmentStatus === 'cancelled';
  const codPickup = (confirmedMethod ?? order.deliveryMethod) === 'pickup';
  const paymentStatusLabel = isCod && order.paymentStatus === 'unpaid'
    ? (isArabic ? 'لم يُسدَّد' : 'Unpaid')
    : isCod && order.paymentStatus === 'paid'
      ? (isArabic ? 'تم السداد' : 'Paid')
      : order.paymentStatus;

  return (
    <div className={`container ${styles.orderWrap}`} dir={isArabic ? 'rtl' : 'ltr'}>
      {/* Breadcrumb / Back Link */}
      <div className={styles.orderBreadcrumb}>
        <Link href={`/${locale}/account/orders`} className={styles.orderBreadcrumbLink}>
          {isArabic ? 'العودة إلى طلباتي' : 'Back to my orders'}
        </Link>
      </div>

      {/* Header */}
      <div className={styles.orderHeader}>
        <div>
          <span className={styles.orderEyebrow}>
            {isArabic ? 'أمر شراء مؤسسي' : 'Corporate Purchase Order'}
          </span>
          <h1 className={styles.orderNumber}>
            {order.orderNumber || `#${order.id}`}
          </h1>
          <span className={styles.orderDate}>
            {isArabic ? 'تاريخ التحرير:' : 'Date:'} {order.createdAt ? new Date(order.createdAt).toLocaleDateString(isArabic ? 'ar-EG-u-nu-latn' : 'en-US') : ''}
          </span>
        </div>

        {/* Status Badges */}
        <div className={styles.orderBadges}>
          <div className={styles.orderStatusBadge}>
            {isArabic ? 'حالة الطلب:' : 'Order:'} <strong>{order.orderStatus || order.status || 'confirmed'}</strong>
          </div>
          <div className={order.paymentStatus === 'paid' ? styles.paymentBadgePaid : styles.paymentBadgePending}>
            {isArabic ? 'السداد:' : 'Payment:'} <strong>{paymentStatusLabel}</strong>
          </div>
        </div>
      </div>

      {/* Grid: Order Summary & Payment / Action Hub */}
      <div className={styles.orderGrid}>
        {/* Left Column: Line Items & Totals */}
        <div className={styles.summaryCard}>
          <h3 className={styles.summaryTitle}>
            {isArabic ? 'بنود الطلب والتكلفة' : 'Order Items & Financial Summary'}
          </h3>

          <div className={styles.itemsList}>
            {Array.isArray(order.items) &&
              order.items.map((item: any, idx: number) => (
                <div key={idx} className={styles.itemRow}>
                  <div>
                    <strong>{item.productTitle || item.title || `Item #${idx + 1}`}</strong>
                    <div className={styles.itemMeta}>
                      {item.quantity} × {item.unitPrice} {isArabic ? 'ج.م' : 'EGP'}
                      {item.customizationFee > 0 && ` + ${item.customizationFee * item.quantity} ${isArabic ? 'رسوم تخصيص' : 'customization'}`}
                    </div>
                  </div>
                  <span className={styles.itemTotal}>{item.lineTotal ? `${Number(item.lineTotal).toLocaleString('en-US')} ${isArabic ? 'ج.م' : 'EGP'}` : ''}</span>
                </div>
              ))}
          </div>

          <div className={styles.totalsStack}>
            <div className={styles.totalRow}>
              <span className={styles.totalLabel}>{isArabic ? 'طريقة السداد:' : 'Payment Method:'}</span>
              <strong>{order.paymentMethod === 'bank_transfer'
                ? (isArabic ? 'تحويل بنكي رسمي' : 'Bank Transfer')
                : isCod ? (isArabic ? 'الدفع عند الاستلام' : 'Cash on Delivery') : order.paymentMethod === 'paymob' ? 'Paymob' : '—'}</strong>
            </div>
            {order.shippingFee !== undefined && (
              <div className={styles.totalRow}>
                <span className={styles.totalLabel}>{isArabic ? 'رسوم التوصيل / الاستلام:' : 'Delivery Fee:'}</span>
                <span>{Number(order.shippingFee).toLocaleString('en-US')} {isArabic ? 'ج.م' : 'EGP'}</span>
              </div>
            )}
            {Number(order.discountTotal) > 0 && (
              <div className={styles.discountRow}>
                <span>
                  {isArabic
                    ? `الخصم${order.couponCode ? ` (${order.couponCode})` : ''}:`
                    : `Discount${order.couponCode ? ` (${order.couponCode})` : ''}:`}
                </span>
                <span dir="ltr">
                  - {Number(order.discountTotal).toLocaleString('en-US')} {isArabic ? 'ج.م' : 'EGP'}
                </span>
              </div>
            )}
            <div className={styles.grandTotalRow}>
              <span>{isArabic ? 'الإجمالي النهائي:' : 'Grand Total:'}</span>
              <span>{orderTotal.toLocaleString('en-US')} {isArabic ? 'ج.م' : 'EGP'}</span>
            </div>
          </div>

          {(confirmedMethod === 'shipping' || confirmedMethod === 'pickup') && (
            <section aria-labelledby="order-fulfillment-heading" className={styles.fulfillmentSection}>
              <h3 id="order-fulfillment-heading" className={styles.fulfillmentHeading}>
                {isArabic ? 'تفاصيل الاستلام' : 'Fulfillment details'}
              </h3>
              <p className={styles.fulfillmentMethod}>
                <strong>
                  {appliedTariff?.label?.[locale] ?? (confirmedMethod === 'shipping'
                    ? (isArabic ? 'التوصيل إلى العنوان' : 'Courier delivery')
                    : (isArabic ? 'الاستلام' : 'Pickup'))}
                </strong>
                {confirmedMethod === 'shipping' && confirmedRegion && ` (${confirmedRegion})`}
              </p>
              {pickup && (
                <>
                  <p className={styles.pickupAddress}>{pickup.address[locale]}</p>
                  <p className={styles.pickupInstructions}>{pickup.instructions[locale]}</p>
                </>
              )}
            </section>
          )}

          {/* Service Brief CTA if applicable */}
          {hasServiceItems && (
            <div className={styles.serviceBriefBox}>
              <div className={styles.serviceBriefTitle}>
                {isArabic ? 'يتضمن هذا الطلب خدمات تصميم / هوية' : 'This order includes creative services'}
              </div>
              <p className={styles.serviceBriefDesc}>
                {isArabic ? 'يرجى تقديم بيانات متطلبات الخدمة (Service Brief) لتمكين الفريق الإبداعي من بدء العمل.' : 'Please provide your service brief so our creative team can commence.'}
              </p>
              <Link
                href={`/${locale}/account/orders/${order.id}/brief`}
                className={styles.serviceBriefBtn}
              >
                {isArabic ? 'تعبئة Brief الخدمة ←' : 'Submit Service Brief →'}
              </Link>
            </div>
          )}
        </div>

        {/* Right Column: Bank Transfer Receipt Action Hub */}
        <div>
          {order.paymentMethod === 'bank_transfer' ? (
            <div>
              {order.paymentStatus === 'paid' ? (
                <div className={styles.paidBox}>
                  <div className={styles.paidIcon}>✓</div>
                  <h3 className={styles.paidTitle}>
                    {isArabic ? 'تم تأكيد واعتماد السداد البنكي بنجاح' : 'Bank Payment Confirmed & Reconciled'}
                  </h3>
                  <p className={styles.paidDesc}>
                    {isArabic
                      ? `تمت مطابقة الإيداع البنكي بكشف الحساب الرسمي. الطلب قيد التنفيذ والتجهيز.`
                      : `Your bank deposit has been matched with our statement. Order is in processing.`}
                  </p>
                  {existingTransfer?.internalReconciliationCode && (
                    <div className={styles.reconciliationCode}>
                      {isArabic ? 'كود المطابقة:' : 'Reconciliation Ref:'} {existingTransfer.internalReconciliationCode}
                    </div>
                  )}
                </div>
              ) : order.paymentStatus === 'pending_verification' ? (
                <div className={styles.pendingBox}>
                  <div className={styles.pendingTitle}>
                    {isArabic ? 'إشعار التحويل قيد المراجعة والمطابقة المالية' : 'Payment Proof Under Finance Review'}
                  </div>
                  <p className={styles.pendingDesc}>
                    {isArabic
                      ? 'تم استلام بيانات التحويل البنكي الخاصة بكم، ويقوم مسؤول المالية بمطابقتها مع كشف الحساب الرسمي للوكالة.'
                      : 'We have received your transfer reference. Our finance department is currently verifying the deposit.'}
                  </p>
                  {existingTransfer && (
                    <div className={styles.transferDetailsCard}>
                      <div>{isArabic ? 'المرجع البنكي المزعوم:' : 'Bank Reference:'} <strong>{existingTransfer.bankReferenceCode}</strong></div>
                      <div>{isArabic ? 'المبلغ المسجل:' : 'Claimed Amount:'} <strong>{Number(existingTransfer.claimedAmount).toLocaleString('en-US')} {isArabic ? 'ج.م' : 'EGP'}</strong></div>
                      {existingTransfer.receiptStorageKey && (
                        <div className={styles.receiptLinkWrap}>
                          <a
                            href={`/api/payments/bank-transfer/${existingTransfer.id}/receipt`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={styles.receiptLink}
                          >
                            📄 {isArabic ? 'معاينة الإشعار المرفوع' : 'View Uploaded Slip'}
                          </a>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                /* Unpaid / Failed -> Render Receipt Upload Form */
                <BankTransferReceiptUploadForm
                  orderId={order.id}
                  orderNumber={order.orderNumber}
                  orderTotal={orderTotal}
                  bankDetails={bankDetails}
                  locale={locale}
                />
              )}
            </div>
          ) : order.paymentMethod === 'paymob' ? (
            <PaymobRetryPaymentPanel
              orderId={Number(order.id)}
              locale={locale}
              paymentStatus={String(order.paymentStatus || 'unpaid')}
              orderStatus={String(order.orderStatus || order.status || 'pending')}
            />
          ) : isCod && (
            /* Cash on Delivery Notice */
            <div className={styles.codNotice}>
              <h3 className={styles.codTitle}>
                {isArabic ? 'الدفع عند الاستلام (COD)' : 'Cash on Delivery (COD)'}
              </h3>
              <p className={styles.codDesc}>
                {order.paymentStatus === 'paid'
                  ? (isArabic ? 'تم تسجيل استلام المبلغ النقدي لهذا الطلب.' : 'Cash payment has been recorded for this order.')
                  : codOrderClosed && order.paymentStatus === 'unpaid'
                    ? (isArabic ? 'أُغلق الطلب دون تحصيل أي مبلغ.' : 'This order was closed without collecting payment.')
                    : order.paymentStatus === 'unpaid' && (codPickup
                      ? (isArabic ? 'ادفع نقدًا عند استلام طلبك من نقطة الاستلام.' : 'Pay cash when you pick up your order.')
                      : (isArabic ? 'ادفع نقدًا لمندوب الشحن عند تسلّم طلبك.' : 'Pay cash to the courier when you receive your order.'))}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
