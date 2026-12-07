'use client';

/**
 * MWHEBA 2.0 | Customer Bank Transfer Receipt Upload Form (PAY-03)
 *
 * Allows customers to submit their bank transfer payment proof after placing an order.
 * - Displays official bank coordinates (when active) or pre-launch review coordination notice.
 * - Uploads receipt slip (PDF / PNG / JPEG) securely to private artwork-assets.
 * - Submits bank transfer reference and claimed amount to /api/payments/bank-transfer/submit.
 *
 * Rules:
 * - Only CSS variables from :root (never hardcode hex or rgb).
 * - Flat colors only, zero gradients.
 * - Calm, minimal, elegant corporate design.
 * - Bilingual Arabic / English.
 */

import React, { useState } from 'react';
import styles from './bankTransferReceiptUpload.module.css';

interface BankTransferReceiptUploadFormProps {
  orderId: string | number;
  orderNumber?: string | null;
  orderTotal: number;
  bankDetails?: {
    status: 'pending_configuration' | 'active';
    bankName?: string | null;
    accountName?: string | null;
    accountNumber?: string | null;
    iban?: string | null;
    swiftCode?: string | null;
    instapayHandle?: string | null;
    bankInstructions?: string | null;
  } | null;
  locale?: string;
  onSuccess?: (result: any) => void;
}

export function BankTransferReceiptUploadForm({
  orderId,
  orderNumber,
  orderTotal,
  bankDetails,
  locale = 'ar',
  onSuccess,
}: BankTransferReceiptUploadFormProps) {
  const isArabic = locale === 'ar';

  const [bankReferenceCode, setBankReferenceCode] = useState('');
  const [claimedAmount, setClaimedAmount] = useState(String(orderTotal));
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      // Max 15MB
      if (file.size > 15 * 1024 * 1024) {
        setFeedback({
          type: 'error',
          message: isArabic
            ? 'حجم الملف يتجاوز الحد الأقصى المسموح به (15 ميجابايت).'
            : 'File size exceeds maximum permitted limit (15MB).',
        });
        return;
      }
      setSelectedFile(file);
      setFeedback(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const ref = bankReferenceCode.trim();
    if (!ref) {
      setFeedback({
        type: 'error',
        message: isArabic
          ? 'يرجى إدخال رقم العملية أو المرجع البنكي المدون في إشعار التحويل.'
          : 'Please enter the transaction reference code from your bank transfer slip.',
      });
      return;
    }

    const numAmount = parseFloat(claimedAmount);
    if (isNaN(numAmount) || numAmount <= 0) {
      setFeedback({
        type: 'error',
        message: isArabic
          ? 'يرجى إدخال مبلغ إيداع صحيح.'
          : 'Please enter a valid deposit amount.',
      });
      return;
    }

    setIsSubmitting(true);

    try {
      let receiptStorageKey: string | undefined;
      let receiptFileId: string | number | undefined;

      // 1. If a file is selected, upload to private assets
      if (selectedFile) {
        const formData = new FormData();
        formData.append('file', selectedFile);

        const uploadRes = await fetch('/api/customization/upload-artwork', {
          method: 'POST',
          body: formData,
        });

        const uploadData = await uploadRes.json();
        if (!uploadRes.ok || !uploadData.success) {
          throw new Error(
            uploadData.error || (isArabic ? 'فشل رفع ملف الإشعار البنكي.' : 'Failed to upload bank receipt file.')
          );
        }

        receiptStorageKey = uploadData.storageKey;
        receiptFileId = uploadData.assetId;
      }

      // 2. Submit bank transfer verification request
      const submitRes = await fetch('/api/payments/bank-transfer/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          orderId,
          claimedAmount: numAmount,
          bankReferenceCode: ref,
          receiptStorageKey,
          receiptFileId,
        }),
      });

      const submitData = await submitRes.json();
      if (!submitRes.ok || !submitData.success) {
        throw new Error(
          submitData.error || (isArabic ? 'فشل تسجيل إشعار التحويل البنكي.' : 'Failed to register bank transfer.')
        );
      }

      setIsSubmitted(true);
      setFeedback({
        type: 'success',
        message: isArabic
          ? 'تم استلام بيانات التحويل البنكي وإشعار الإيداع بنجاح. الطلب الآن قيد المراجعة والمطابقة المالية.'
          : 'Bank transfer details and receipt received successfully. Your order is now under finance verification.',
      });

      if (onSuccess) {
        onSuccess(submitData);
      }
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err.message || (isArabic ? 'حدث خطأ أثناء إرسال الإشعار.' : 'An unexpected error occurred.'),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={styles.root} dir={isArabic ? 'rtl' : 'ltr'}>
      {/* Title */}
      <div className={styles.header}>
        <h3 className={styles.title}>
          {isArabic ? 'إرسال إشعار السداد البنكي للطلب' : 'Submit Bank Transfer Payment Proof'}
        </h3>
        <p className={styles.subtitle}>
          {orderNumber ? `${isArabic ? 'طلب رقم:' : 'Order:'} ${orderNumber}` : `#${orderId}`} • {Number(orderTotal).toLocaleString('en-US')} {isArabic ? 'ج.م' : 'EGP'}
        </p>
      </div>

      {/* Official Bank Coordinates Card */}
      <div className={styles.bankCard}>
        {bankDetails?.status === 'active' ? (
          <div>
            <div className={styles.bankCardHeading}>
              {isArabic ? 'بيانات الحساب البنكي الرسمي المعتمد للتحويل:' : 'Official Corporate Bank Wire Coordinates:'}
            </div>
            <div className={styles.bankGrid}>
              {bankDetails.bankName && (
                <div>
                  <span className={styles.bankFieldLabel}>{isArabic ? 'البنك' : 'Bank'}</span>
                  <strong className={styles.bankFieldValue}>{bankDetails.bankName}</strong>
                </div>
              )}
              {bankDetails.accountName && (
                <div>
                  <span className={styles.bankFieldLabel}>{isArabic ? 'المستفيد' : 'Beneficiary'}</span>
                  <strong className={styles.bankFieldValue}>{bankDetails.accountName}</strong>
                </div>
              )}
              {bankDetails.accountNumber && (
                <div>
                  <span className={styles.bankFieldLabel}>{isArabic ? 'رقم الحساب' : 'Account No.'}</span>
                  <strong className={styles.bankFieldMono}>{bankDetails.accountNumber}</strong>
                </div>
              )}
              {bankDetails.iban && (
                <div>
                  <span className={styles.bankFieldLabel}>IBAN</span>
                  <strong className={styles.bankFieldMono}>{bankDetails.iban}</strong>
                </div>
              )}
              {bankDetails.swiftCode && (
                <div>
                  <span className={styles.bankFieldLabel}>SWIFT</span>
                  <strong className={styles.bankFieldMono}>{bankDetails.swiftCode}</strong>
                </div>
              )}
              {bankDetails.instapayHandle && (
                <div>
                  <span className={styles.bankFieldLabel}>Instapay</span>
                  <strong className={styles.bankFieldMono}>{bankDetails.instapayHandle}</strong>
                </div>
              )}
            </div>
            {bankDetails.bankInstructions && (
              <div className={styles.bankInstructions}>
                {bankDetails.bankInstructions}
              </div>
            )}
          </div>
        ) : (
          <div className={styles.bankPendingCopy}>
            <div className={styles.bankPendingHeading}>
              {isArabic ? 'تنسيق التحويل البنكي المؤسسي:' : 'Corporate Bank Wire Coordination:'}
            </div>
            <div>
              {isArabic
                ? 'بيانات الحساب البنكي والتنسيق المالي يتم تزويدكم بها مع الفاتورة المعتمدة بعد مراجعة الطلب لضمان دقة العمليات قبل الإطلاق الرسمي.'
                : 'Bank wire coordinates and financial invoice coordination are provided following order review prior to official launch.'}
            </div>
          </div>
        )}
      </div>

      {feedback && (
        <div
          className={`${styles.feedback} ${
            feedback.type === 'success' ? styles.feedbackSuccess : styles.feedbackError
          }`}
        >
          {feedback.message}
        </div>
      )}

      {isSubmitted ? (
        <div className={styles.submittedBox}>
          <div className={styles.submittedHeading}>
            {isArabic ? '✓ تم تقديم الإشعار بنجاح' : '✓ Payment Proof Submitted'}
          </div>
          <p className={styles.submittedText}>
            {isArabic
              ? 'يقوم الفريق المالي بمطابقة الإيداع مع كشف الحساب البنكي، وسيتم تحديث حالة الطلب إلى (مدفوع) فور اكتمال المطابقة.'
              : 'Our finance team is currently reconciling the deposit with official bank statements. Order will update to (Paid) upon clearance.'}
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          {/* Bank Reference */}
          <div className={styles.fieldGroup}>
            <label className={styles.fieldLabel}>
              {isArabic ? 'رقم العملية أو المرجع البنكي المدون بالإيصال *' : 'Bank Reference / Transaction Code *'}
            </label>
            <input
              type="text"
              required
              value={bankReferenceCode}
              placeholder={isArabic ? 'مثال: CIB-TXN-20261104-987' : 'e.g. CIB-TXN-20261104-987'}
              onChange={(e) => setBankReferenceCode(e.target.value)}
              className={styles.input}
            />
          </div>

          {/* Claimed Amount */}
          <div className={styles.fieldGroup}>
            <label className={styles.fieldLabel}>
              {isArabic ? 'المبلغ المحول فعليًا (ج.م) *' : 'Actual Transferred Amount (EGP) *'}
            </label>
            <input
              type="number"
              required
              step="any"
              value={claimedAmount}
              onChange={(e) => setClaimedAmount(e.target.value)}
              className={styles.input}
            />
            <span className={styles.fieldHint}>
              {isArabic ? `المبلغ المطلوب سداده بالكامل: ${Number(orderTotal).toLocaleString('en-US')} ج.م` : `Required total to settle: ${Number(orderTotal).toLocaleString('en-US')} EGP`}
            </span>
          </div>

          {/* Receipt File Upload */}
          <div className={styles.fieldGroupLarge}>
            <label className={styles.fieldLabel}>
              {isArabic ? 'إرفاق إشعار الإيداع أو التحويل (PDF أو صورة)' : 'Attach Deposit Slip / Transfer Receipt (PDF or Image)'}
            </label>
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg"
              onChange={handleFileChange}
              className={styles.fileInput}
            />
            <span className={styles.fieldHint}>
              {isArabic ? 'الملف يُحفظ مشفرًا في مستودع آمن ومخصص للمطابقة المالية فقط.' : 'Receipt file is stored securely in private object storage for finance reconciliation only.'}
            </span>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isSubmitting}
            className={styles.submitBtn}
          >
            {isSubmitting
              ? isArabic ? 'جارٍ رفع الإشعار وإرسال البيانات...' : 'Submitting Receipt...'
              : isArabic ? 'تأكيد إرسال إشعار التحويل البنكي' : 'Submit Bank Transfer Proof'}
          </button>
        </form>
      )}
    </div>
  );
}