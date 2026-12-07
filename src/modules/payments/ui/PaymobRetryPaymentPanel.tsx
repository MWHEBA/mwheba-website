'use client';

import React, { useState } from 'react';
import styles from './paymobRetryPayment.module.css';

export interface PaymobRetryPaymentPanelProps {
  orderId: number;
  locale: 'ar' | 'en';
  paymentStatus: string;
  orderStatus: string;
}

export function PaymobRetryPaymentPanel({
  orderId,
  locale,
  paymentStatus,
  orderStatus,
}: PaymobRetryPaymentPanelProps) {
  const isArabic = locale === 'ar';
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (paymentStatus === 'paid') {
    return (
      <div className={styles.paidBox}>
        <div className={styles.paidIcon}>✓</div>
        <h3 className={styles.paidTitle}>
          {isArabic ? 'تم تأكيد الدفع الإلكتروني بنجاح' : 'Online Payment Confirmed'}
        </h3>
        <p className={styles.paidText}>
          {isArabic
            ? 'تم التحقق من عملية الدفع الإلكتروني لهذا الطلب، والطلب قيد التجهيز والتنفيذ.'
            : 'Your online card payment has been verified and recorded. This order is now in processing.'}
        </p>
      </div>
    );
  }

  if (orderStatus === 'cancelled') {
    return (
      <div className={styles.panel}>
        <h3 className={styles.panelTitle}>
          {isArabic ? 'الدفع الإلكتروني (Paymob)' : 'Online Card Payment (Paymob)'}
        </h3>
        <p className={styles.panelText}>
          {isArabic
            ? 'تم إلغاء الطلب أو انتهاء مهلة الدفع الإلكتروني، ولا يمكن بدء جلسة دفع جديدة لهذا الطلب.'
            : 'This order was cancelled or its payment session expired, so online payment can no longer be initiated.'}
        </p>
      </div>
    );
  }

  const handleRetry = async () => {
    if (isLoading) return;
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const response = await fetch('/api/payments/paymob/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ orderId }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        success?: boolean;
        checkoutUrl?: string;
        error?: string;
      };

      if (!response.ok || !data.success || !data.checkoutUrl) {
        setErrorMessage(
          data.error ||
            (isArabic
              ? 'تعذر تجهيز جلسة الدفع الإلكتروني حالياً. يرجى المحاولة مرة أخرى لاحقاً.'
              : 'Unable to initialize online payment right now. Please try again later.')
        );
        setIsLoading(false);
        return;
      }

      window.location.assign(data.checkoutUrl);
    } catch {
      setErrorMessage(
        isArabic
          ? 'حدث خطأ في الاتصال أثناء تجهيز رابط الدفع. يرجى المحاولة مرة أخرى.'
          : 'A network error occurred while starting the payment session. Please try again.'
      );
      setIsLoading(false);
    }
  };

  return (
    <div className={styles.panel}>
      <h3 className={styles.panelTitleBrand}>
        {isArabic ? 'استكمال الدفع الإلكتروني (Paymob)' : 'Complete Online Payment (Paymob)'}
      </h3>
      <p className={styles.panelTextSpaced}>
        {isArabic
          ? 'لم يتم تأكيد الدفع الإلكتروني لهذا الطلب بعد. يمكنك بدء جلسة دفع آمنة أو إعادة المحاولة الآن.'
          : 'Online payment for this order has not been confirmed yet. You can start or retry a secure checkout session below.'}
      </p>

      {errorMessage && (
        <div role="alert" className={styles.errorAlert}>
          {errorMessage}
        </div>
      )}

      <button
        type="button"
        onClick={handleRetry}
        disabled={isLoading}
        className={styles.retryBtn}
      >
        {isLoading
          ? isArabic
            ? 'جاري تجهيز بوابة الدفع...'
            : 'Preparing Payment Session...'
          : isArabic
            ? 'إعادة محاولة الدفع الإلكتروني ←'
            : 'Retry Online Payment →'}
      </button>
    </div>
  );
}
