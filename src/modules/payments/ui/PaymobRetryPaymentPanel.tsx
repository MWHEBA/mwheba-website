'use client';

import React, { useState } from 'react';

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
      <div
        style={{
          border: '1px solid var(--status-success)',
          borderRadius: 'var(--radius-sm)',
          padding: '1.5rem',
          backgroundColor: 'var(--status-success-bg)',
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: '1.75rem', color: 'var(--status-success)', marginBottom: '0.5rem' }}>✓</div>
        <h3 style={{ fontSize: '1.125rem', fontWeight: 700, color: 'var(--status-success)', margin: '0 0 0.5rem' }}>
          {isArabic ? 'تم تأكيد الدفع الإلكتروني بنجاح' : 'Online Payment Confirmed'}
        </h3>
        <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--text-primary)' }}>
          {isArabic
            ? 'تم التحقق من عملية الدفع الإلكتروني لهذا الطلب، والطلب قيد التجهيز والتنفيذ.'
            : 'Your online card payment has been verified and recorded. This order is now in processing.'}
        </p>
      </div>
    );
  }

  if (orderStatus === 'cancelled') {
    return (
      <div
        style={{
          border: '1px solid var(--border-default)',
          borderRadius: 'var(--radius-sm)',
          padding: '1.5rem',
          backgroundColor: 'var(--bg-secondary)',
        }}
      >
        <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 0.5rem' }}>
          {isArabic ? 'الدفع الإلكتروني (Paymob)' : 'Online Card Payment (Paymob)'}
        </h3>
        <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--text-secondary)', lineHeight: '1.6' }}>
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
    <div
      style={{
        border: '1px solid var(--border-default)',
        borderRadius: 'var(--radius-sm)',
        padding: '1.5rem',
        backgroundColor: 'var(--bg-secondary)',
      }}
    >
      <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--brand-primary-dark)', margin: '0 0 0.5rem' }}>
        {isArabic ? 'استكمال الدفع الإلكتروني (Paymob)' : 'Complete Online Payment (Paymob)'}
      </h3>
      <p style={{ margin: '0 0 1rem', fontSize: '0.875rem', color: 'var(--text-secondary)', lineHeight: '1.6' }}>
        {isArabic
          ? 'لم يتم تأكيد الدفع الإلكتروني لهذا الطلب بعد. يمكنك بدء جلسة دفع آمنة أو إعادة المحاولة الآن.'
          : 'Online payment for this order has not been confirmed yet. You can start or retry a secure checkout session below.'}
      </p>

      {errorMessage && (
        <div
          role="alert"
          style={{
            marginBottom: '1rem',
            padding: '0.75rem',
            borderRadius: 'var(--radius-sm)',
            border: '1px solid var(--status-error)',
            backgroundColor: 'var(--status-error-bg)',
            color: 'var(--status-error)',
            fontSize: '0.8125rem',
          }}
        >
          {errorMessage}
        </div>
      )}

      <button
        type="button"
        onClick={handleRetry}
        disabled={isLoading}
        style={{
          padding: '0.625rem 1.25rem',
          borderRadius: 'var(--radius-sm)',
          border: 'none',
          backgroundColor: 'var(--brand-primary)',
          color: 'var(--text-inverted)',
          fontSize: '0.875rem',
          fontWeight: 600,
          cursor: isLoading ? 'wait' : 'pointer',
          opacity: isLoading ? 0.7 : 1,
        }}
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
