'use client';

/**
 * MWHEBA 2.0 | Corporate Finance Bank Transfer Verification Panel (PAY-03)
 *
 * Provides finance officers with a calm, minimal, corporate interface to review
 * incoming wire deposit receipts, verify exact piastre totals, and approve or
 * reject bank transfers with audit logging and reconciliation tracking.
 *
 * Rules followed:
 * - Only CSS variables from :root (never hardcode hex or rgb).
 * - Flat colors only, zero gradients.
 * - Arabic / English bilingual UI copy.
 */

import React, { useEffect, useState } from 'react';
import styles from './financeVerification.module.css';

export interface BankTransferItem {
  id: string | number;
  orderId: string | number;
  orderNumber?: string;
  orderTotal: number;
  claimedAmount: number;
  confirmedAmount?: number;
  bankReferenceCode: string;
  internalReconciliationCode?: string;
  receiptStorageKey?: string;
  receiptFileId?: string | number;
  status: 'pending_verification' | 'approved' | 'rejected';
  rejectionReason?: string;
  submittedAt?: string;
  customerName?: string;
  customerEmail?: string;
}

interface FinanceVerificationPanelProps {
  transfers: BankTransferItem[];
  authToken?: string;
  onVerificationComplete?: (transferId: string | number, action: 'approve' | 'reject', result: any) => void;
  locale?: 'ar' | 'en';
  initialTab?: 'pending' | 'history';
}

export function FinanceVerificationPanel({
  transfers: initialTransfers = [],
  authToken,
  onVerificationComplete,
  locale = 'ar',
  initialTab = 'pending',
}: FinanceVerificationPanelProps) {
  const isArabic = locale === 'ar';
  const [transfers, setTransfers] = useState<BankTransferItem[]>(initialTransfers);
  const [activeTab, setActiveTab] = useState<'pending' | 'history'>(initialTab);

  // Per-transfer form state
  const [selectedTransferId, setSelectedTransferId] = useState<string | number | null>(
    (initialTab === 'pending'
      ? initialTransfers.find((t) => t.status === 'pending_verification')?.id
      : initialTransfers[0]?.id) || null
  );

  useEffect(() => {
    setTransfers(initialTransfers);
    setActiveTab(initialTab);
    setSelectedTransferId((prev) => {
      if (prev != null && initialTransfers.some((t) => String(t.id) === String(prev))) {
        return prev;
      }
      return (
        (initialTab === 'pending'
          ? initialTransfers.find((t) => t.status === 'pending_verification')?.id
          : initialTransfers[0]?.id) || null
      );
    });
  }, [initialTransfers, initialTab]);
  const [confirmedAmount, setConfirmedAmount] = useState<string>('');
  const [reconciliationCode, setReconciliationCode] = useState<string>('');
  const [rejectionReason, setRejectionReason] = useState<string>('');
  const [activeAction, setActiveAction] = useState<'approve' | 'reject'>('approve');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const selectedTransfer = transfers.find((t) => String(t.id) === String(selectedTransferId));

  // Pre-fill confirmed amount when selecting a transfer
  const handleSelectTransfer = (transfer: BankTransferItem) => {
    setSelectedTransferId(transfer.id);
    setConfirmedAmount(String(transfer.orderTotal));
    setReconciliationCode('');
    setRejectionReason('');
    setFeedback(null);
  };

  const handleVerify = async (action: 'approve' | 'reject') => {
    if (!selectedTransfer) return;
    setIsSubmitting(true);
    setFeedback(null);

    try {
      const body: any = {
        transferId: selectedTransfer.id,
        action,
      };

      if (action === 'approve') {
        const numAmount = parseFloat(confirmedAmount);
        if (isNaN(numAmount) || numAmount <= 0) {
          throw new Error(isArabic ? 'يرجى إدخال مبلغ إيداع صحيح مؤكد.' : 'Please enter a valid confirmed deposit amount.');
        }
        if (!reconciliationCode.trim()) {
          throw new Error(isArabic ? 'كود مطابقة كشف الحساب البنكي إلزامي للاعتماد.' : 'Bank statement reconciliation code is required for approval.');
        }
        body.confirmedAmount = numAmount;
        body.internalReconciliationCode = reconciliationCode.trim();
      } else {
        if (!rejectionReason.trim()) {
          throw new Error(isArabic ? 'سبب الرفض إلزامي عند رفض التحويل.' : 'Rejection reason is required when rejecting.');
        }
        body.rejectionReason = rejectionReason.trim();
      }

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (authToken) {
        headers['Authorization'] = `JWT ${authToken}`;
      }

      const res = await fetch('/api/payments/bank-transfer/verify', {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || (isArabic ? 'فشلت عملية المراجعة المالية' : 'Verification failed'));
      }

      // Update local state
      setTransfers((prev) =>
        prev.map((t) =>
          String(t.id) === String(selectedTransfer.id)
            ? {
                ...t,
                status: action === 'approve' ? 'approved' : 'rejected',
                confirmedAmount: action === 'approve' ? body.confirmedAmount : undefined,
                internalReconciliationCode: action === 'approve' ? body.internalReconciliationCode : undefined,
                rejectionReason: action === 'reject' ? body.rejectionReason : undefined,
              }
            : t
        )
      );

      setFeedback({
        type: 'success',
        message:
          action === 'approve'
            ? isArabic
              ? `تم اعتماد التحويل البنكي وتحديث الطلب #${selectedTransfer.orderId} إلى مدفوع (Paid).`
              : `Bank transfer approved. Order #${selectedTransfer.orderId} marked as paid.`
            : isArabic
              ? `تم رفض التحويل البنكي وتحديث حالة السداد إلى فشل (Failed).`
              : `Bank transfer rejected. Payment marked as failed.`,
      });

      if (onVerificationComplete) {
        onVerificationComplete(selectedTransfer.id, action, data);
      }
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err.message || (isArabic ? 'حدث خطأ غير متوقع' : 'An error occurred'),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const pendingTransfers = transfers.filter((t) => t.status === 'pending_verification');
  const historyTransfers = transfers.filter((t) => t.status !== 'pending_verification');
  const displayedList = activeTab === 'pending' ? pendingTransfers : historyTransfers;

  return (
    <div className={styles.root} dir={isArabic ? 'rtl' : 'ltr'}>
      {/* Header */}
      <div className={styles.header}>
        <div>
          <h2 className={styles.title}>
            {isArabic ? 'لوحة المراجعة والمطابقة المالية للتحويلات البنكية (PAY-03)' : 'Corporate Bank Wire Finance Verification (PAY-03)'}
          </h2>
          <p className={styles.subtitle}>
            {isArabic ? 'مراجعة إشعارات الإيداع، مطابقة المبالغ بالقرش، والربط بكشف الحساب البنكي' : 'Audit deposit slips, verify exact penny totals, and reconcile with official bank statements'}
          </p>
        </div>
        <div className={styles.tabRow}>
          <button
            type="button"
            onClick={() => setActiveTab('pending')}
            className={`${styles.tabBtn}${activeTab === 'pending' ? ` ${styles.tabBtnActive}` : ''}`}
          >
            {isArabic ? `في انتظار المراجعة (${pendingTransfers.length})` : `Pending Review (${pendingTransfers.length})`}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`${styles.tabBtn}${activeTab === 'history' ? ` ${styles.tabBtnActive}` : ''}`}
          >
            {isArabic ? `سجل المعاملات السابقة (${historyTransfers.length})` : `Settled History (${historyTransfers.length})`}
          </button>
        </div>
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

      {/* Main Grid: List on side, details/action in center */}
      <div className={styles.mainGrid}>
        {/* Transfers List */}
        <div className={styles.listPanel}>
          <div className={styles.listHeader}>
            {activeTab === 'pending'
              ? isArabic ? 'التحويلات المعلقة' : 'Pending Transfers'
              : isArabic ? 'التحويلات المنتهية' : 'Completed Transfers'}
          </div>
          <div className={styles.listScroll}>
            {displayedList.length === 0 ? (
              <div className={styles.listEmpty}>
                {isArabic ? 'لا توجد طلبات في هذا السجل حاليًا.' : 'No transfers found in this view.'}
              </div>
            ) : (
              displayedList.map((t) => {
                const isSelected = String(t.id) === String(selectedTransferId);
                const statusClass =
                  t.status === 'approved'
                    ? styles.statusApproved
                    : t.status === 'rejected'
                      ? styles.statusRejected
                      : styles.statusPending;
                return (
                  <div
                    key={t.id}
                    onClick={() => handleSelectTransfer(t)}
                    className={`${styles.listItem}${isSelected ? ` ${styles.listItemSelected}` : ''}`}
                  >
                    <div className={styles.listItemTop}>
                      <span className={styles.refCode}>{t.bankReferenceCode}</span>
                      <span className={`${styles.statusBadge} ${statusClass}`}>
                        {t.status === 'approved'
                          ? isArabic ? 'معتمد' : 'Approved'
                          : t.status === 'rejected'
                          ? isArabic ? 'مرفوض' : 'Rejected'
                          : isArabic ? 'قيد المراجعة' : 'Pending'}
                      </span>
                    </div>
                    <div className={styles.listItemOrder}>
                      {isArabic ? `طلب رقم: #${t.orderId}` : `Order: #${t.orderId}`}
                    </div>
                    <div className={styles.listItemClaimed}>
                      <span className={styles.claimedLabel}>{isArabic ? 'المبلغ المزعوم:' : 'Claimed:'}</span>
                      <strong className={styles.claimedValue}>{Number(t.claimedAmount).toLocaleString('en-US')} ج.م</strong>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Transfer Detail & Finance Action Card */}
        <div>
          {selectedTransfer ? (
            <div className={styles.detailCard}>
              <div className={styles.detailHeader}>
                <div>
                  <span className={styles.detailEyebrow}>
                    {isArabic ? 'تفاصيل التحويل البنكي' : 'Bank Transfer Detail'}
                  </span>
                  <h3 className={styles.detailRefTitle}>{selectedTransfer.bankReferenceCode}</h3>
                </div>
                <div className={styles.detailOrderBox}>
                  <span className={styles.detailOrderLabel}>{isArabic ? 'رقم الطلب' : 'Order ID'}</span>
                  <div className={styles.detailOrderId}>#{selectedTransfer.orderId}</div>
                </div>
              </div>

              {/* Data Summary Grid */}
              <div className={styles.summaryGrid}>
                <div>
                  <span className={styles.summaryLabel}>{isArabic ? 'إجمالي الطلب المجمد' : 'Frozen Order Total'}</span>
                  <strong className={styles.summaryAmount}>{Number(selectedTransfer.orderTotal).toLocaleString('en-US')} ج.م</strong>
                </div>
                <div>
                  <span className={styles.summaryLabel}>{isArabic ? 'المبلغ المزعوم من العميل' : 'Customer Claimed Amount'}</span>
                  <strong
                    className={`${styles.summaryAmount} ${
                      Number(selectedTransfer.claimedAmount) === Number(selectedTransfer.orderTotal)
                        ? styles.summaryAmountMatch
                        : styles.summaryAmountMismatch
                    }`}
                  >
                    {Number(selectedTransfer.claimedAmount).toLocaleString('en-US')} ج.م
                  </strong>
                </div>
                <div>
                  <span className={styles.summaryLabel}>{isArabic ? 'إشعار الإيداع المرفوع' : 'Uploaded Receipt Slip'}</span>
                  {selectedTransfer.receiptStorageKey ? (
                    <div className={styles.receiptWrap}>
                      <a
                        href={`/api/payments/bank-transfer/${selectedTransfer.id}/receipt`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={styles.receiptLink}
                      >
                        📄 {isArabic ? 'معاينة وفحص إشعار الإيداع' : 'Inspect Receipt Slip'}
                      </a>
                      <span className={styles.receiptKey}>{selectedTransfer.receiptStorageKey}</span>
                    </div>
                  ) : (
                    <span className={styles.noReceipt}>{isArabic ? 'لم يُرفق ملف' : 'No file attached'}</span>
                  )}
                </div>
              </div>

              {/* Readonly info for already settled transfers */}
              {selectedTransfer.status !== 'pending_verification' ? (
                <div
                  className={`${styles.settledBox} ${
                    selectedTransfer.status === 'approved' ? styles.settledApproved : styles.settledRejected
                  }`}
                >
                  <div
                    className={`${styles.settledHeading} ${
                      selectedTransfer.status === 'approved'
                        ? styles.settledHeadingApproved
                        : styles.settledHeadingRejected
                    }`}
                  >
                    {selectedTransfer.status === 'approved'
                      ? isArabic ? 'تمت المطابقة والاعتماد بنجاح' : 'Transfer Approved & Reconciled'
                      : isArabic ? 'تم رفض التحويل' : 'Transfer Rejected'}
                  </div>
                  {selectedTransfer.status === 'approved' && (
                    <div className={styles.settledMeta}>
                      <div>{isArabic ? `المبلغ المؤكد: ${selectedTransfer.confirmedAmount} ج.م` : `Confirmed Amount: ${selectedTransfer.confirmedAmount} EGP`}</div>
                      <div>{isArabic ? `كود المطابقة البنكية: ${selectedTransfer.internalReconciliationCode}` : `Reconciliation Code: ${selectedTransfer.internalReconciliationCode}`}</div>
                    </div>
                  )}
                  {selectedTransfer.status === 'rejected' && (
                    <div className={styles.settledMeta}>
                      <div>{isArabic ? `سبب الرفض: ${selectedTransfer.rejectionReason}` : `Rejection Reason: ${selectedTransfer.rejectionReason}`}</div>
                    </div>
                  )}
                </div>
              ) : (
                /* Finance Verification Form (Pending Only) */
                <div>
                  <div className={styles.actionRow}>
                    <button
                      type="button"
                      onClick={() => setActiveAction('approve')}
                      className={`${styles.actionBtn}${
                        activeAction === 'approve' ? ` ${styles.actionBtnApproveActive}` : ''
                      }`}
                    >
                      {isArabic ? 'اعتماد ومطابقة (Approve)' : 'Approve & Settle'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveAction('reject')}
                      className={`${styles.actionBtn}${
                        activeAction === 'reject' ? ` ${styles.actionBtnRejectActive}` : ''
                      }`}
                    >
                      {isArabic ? 'رفض التحويل (Reject)' : 'Reject Transfer'}
                    </button>
                  </div>

                  {activeAction === 'approve' ? (
                    <div>
                      <div className={styles.fieldGroup}>
                        <label className={styles.fieldLabel}>
                          {isArabic ? 'المبلغ الفعلي المؤكد بكشف الحساب (ج.م) *' : 'Confirmed Deposit Amount from Statement (EGP) *'}
                        </label>
                        <input
                          type="number"
                          value={confirmedAmount}
                          onChange={(e) => setConfirmedAmount(e.target.value)}
                          className={styles.input}
                        />
                        <span className={styles.fieldHint}>
                          {isArabic ? 'يشترط التطابق التام بالقرش مع إجمالي الطلب.' : 'Exact integer piastre equality with order total is strictly required.'}
                        </span>
                      </div>

                      <div className={styles.fieldGroupLarge}>
                        <label className={styles.fieldLabel}>
                          {isArabic ? 'كود مطابقة كشف الحساب البنكي الداخلي *' : 'Internal Bank Statement Reconciliation Code *'}
                        </label>
                        <input
                          type="text"
                          value={reconciliationCode}
                          placeholder={isArabic ? 'مثال: CIB-STMT-2026-11-04-001' : 'e.g. CIB-STMT-2026-11-04-001'}
                          onChange={(e) => setReconciliationCode(e.target.value)}
                          className={styles.input}
                        />
                        <span className={styles.fieldHint}>
                          {isArabic ? 'يمنع النظام تكرار نفس الكود لأي تحويل آخر لضمان عدم ازدواجية التسوية.' : 'System strictly prohibits reusing the same code across transfers.'}
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => handleVerify('approve')}
                        className={`${styles.submitBtn} ${styles.submitBtnApprove}`}
                      >
                        {isSubmitting
                          ? isArabic ? 'جارٍ تسجيل الاعتماد والتسوية...' : 'Recording Settlement...'
                          : isArabic ? 'اعتماد التحويل المالي وتأكيد السداد (Approve)' : 'Confirm & Settle Transfer'}
                      </button>
                    </div>
                  ) : (
                    <div>
                      <div className={styles.fieldGroupLarge}>
                        <label className={styles.fieldLabel}>
                          {isArabic ? 'سبب الرفض المالي الموثق *' : 'Documented Financial Rejection Reason *'}
                        </label>
                        <textarea
                          rows={4}
                          value={rejectionReason}
                          placeholder={isArabic ? 'اذكر سبب الرفض (عدم ظهور الإيداع بكشف الحساب، اختلاف المبلغ، إلخ)' : 'State documented reason for rejection'}
                          onChange={(e) => setRejectionReason(e.target.value)}
                          className={styles.textarea}
                        />
                      </div>

                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => handleVerify('reject')}
                        className={`${styles.submitBtn} ${styles.submitBtnReject}`}
                      >
                        {isSubmitting
                          ? isArabic ? 'جارٍ تسجيل الرفض...' : 'Recording Rejection...'
                          : isArabic ? 'تأكيد رفض التحويل البنكي (Reject)' : 'Confirm Rejection'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className={styles.emptyDetail}>
              {isArabic ? 'يرجى اختيار تحويل بنكي من القائمة لعرض تفاصيله وإجراءات المراجعة.' : 'Please select a bank transfer to inspect and review.'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}