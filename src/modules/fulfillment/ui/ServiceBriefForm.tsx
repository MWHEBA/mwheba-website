'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { accountLoginHref } from '@/modules/identity/logic/accountPaths';
import { Badge, Button } from '@/shared/ui/primitives';
import styles from './serviceBrief.module.css';

export interface BriefJobSummary {
  id: number;
  title: string;
  status: string;
}

interface ServiceBriefFormProps {
  locale: string;
  orderId: number | string;
  orderNumber: string | null;
  authenticated: boolean;
  jobs: BriefJobSummary[];
}

export function ServiceBriefForm({ locale, orderId, orderNumber, authenticated, jobs }: ServiceBriefFormProps) {
  const isArabic = locale === 'ar';
  const pendingJobs = jobs.filter((job) => job.status === 'pending_brief');

  const [selectedJobId, setSelectedJobId] = useState<number | null>(null);
  // Derived from props so a late-arriving job list (e.g. after sign-in) is never ignored
  const jobId = pendingJobs.some((job) => job.id === selectedJobId) ? selectedJobId : pendingJobs[0]?.id ?? null;
  const [targetAudience, setTargetAudience] = useState('');
  const [brandValues, setBrandValues] = useState('');
  const [existingGuidelines, setExistingGuidelines] = useState('');
  const [notes, setNotes] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const uploadAttachment = async (file: File): Promise<string> => {
    const form = new FormData();
    form.append('file', file);
    const res = await fetch('/api/customization/upload-artwork', {
      method: 'POST',
      credentials: 'same-origin',
      body: form,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.assetId) {
      throw new Error(data.message || data.error || `Upload failed for ${file.name}`);
    }
    return String(data.assetId);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (jobId === null) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const attachmentAssetIds: string[] = [];
      for (const file of files) {
        attachmentAssetIds.push(await uploadAttachment(file));
      }
      const res = await fetch(`/api/orders/${orderId}/brief`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          jobId,
          answers: { targetAudience, brandValues, existingGuidelines, notes },
          attachmentAssetIds,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to submit brief');
      setIsSubmitted(true);
    } catch (err: any) {
      setError(err.message || 'Unexpected error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const errorBox = error && (
    <div role="alert" className={styles.errorBox}>
      {error}
    </div>
  );

  return (
    <div className={`container ${styles.container}`} dir={isArabic ? 'rtl' : 'ltr'}>
      <header className={styles.header}>
        {authenticated && (
          <div className={styles.backLinkWrap}>
            <Link href={`/${locale}/account/orders/${orderId}`}>{isArabic ? 'العودة إلى تفاصيل الطلب' : 'Back to order details'}</Link>
          </div>
        )}
        <span className={styles.eyebrow}>
          {isArabic ? 'استقبال مشروع خدمة' : 'SERVICE INTAKE'}
          {orderNumber ? ` // ${orderNumber}` : ''}
        </span>
        <h1 className={styles.title}>
          {isArabic ? 'بيانات الـ Brief الإبداعي' : 'Creative Brief'}
        </h1>
        <p className={styles.lead}>
          {isArabic
            ? 'ساعدنا نفهم علامتك التجارية وجمهورك قبل بدء العمل على باقة الخدمة.'
            : 'Tell us about your brand and audience before work on your service package begins.'}
        </p>
      </header>

      {!authenticated && (
        <section className={styles.card}>
          <h2 className={styles.signInTitle}>
            {isArabic ? 'سجّل الدخول لإرسال الـ Brief' : 'Sign in to submit your brief'}
          </h2>
          <p className={styles.signInText}>
            {isArabic ? 'استخدم الحساب الذي أنشأته عند تأكيد الطلب.' : 'Use the account you created when you placed the order.'}
          </p>
          <Link href={accountLoginHref(locale, `/${locale}/account/orders/${orderId}/brief`)} className="btn-primary btn-md" prefetch={false}>
            {isArabic ? 'تسجيل الدخول' : 'Sign in'}
          </Link>
        </section>
      )}

      {authenticated && isSubmitted && (
        <div className={`${styles.card} ${styles.cardCentered}`}>
          <Badge variant="success">{isArabic ? 'تم الاستلام' : 'Received'}</Badge>
          <h2 className={styles.submittedTitle}>
            {isArabic ? 'تم استلام وتسجيل الـ Brief' : 'Your brief has been received and recorded'}
          </h2>
          <p className={styles.lead}>
            {isArabic
              ? 'تم تسجيل الـ Brief على طلبك. سيراجعه فريق الإبداع من لوحة العمليات.'
              : 'The brief is saved on your order. The creative team will review it from their operations queue.'}
          </p>
        </div>
      )}

      {authenticated && !isSubmitted && jobs.length === 0 && (
        <div className={styles.card}>
          <p className={styles.emptyText}>
            {isArabic ? 'لا توجد خدمات في هذا الطلب تحتاج Brief.' : 'This order has no service package that needs a brief.'}
          </p>
        </div>
      )}

      {authenticated && !isSubmitted && jobs.length > 0 && pendingJobs.length === 0 && (
        <div className={styles.card}>
          <Badge variant="success">{isArabic ? 'تم الإرسال مسبقًا' : 'Already submitted'}</Badge>
          <p className={styles.alreadyText}>
            {isArabic ? 'تم إرسال الـ Brief لهذا الطلب من قبل.' : 'A brief has already been submitted for this order.'}
          </p>
        </div>
      )}

      {authenticated && !isSubmitted && pendingJobs.length > 0 && (
        <form onSubmit={handleSubmit} className={`${styles.card} ${styles.formCard}`}>
          {pendingJobs.length > 1 && (
            <div>
              <label className={styles.label}>{isArabic ? 'الخدمة' : 'Service package'}</label>
              <select value={jobId ?? ''} onChange={(e) => setSelectedJobId(Number(e.target.value))} className={styles.field}>
                {pendingJobs.map((job) => (
                  <option key={job.id} value={job.id}>{job.title}</option>
                ))}
              </select>
            </div>
          )}
          {pendingJobs.length === 1 && (
            <div className={styles.singleJobTitle}>{pendingJobs[0].title}</div>
          )}

          <div>
            <label className={styles.label}>{isArabic ? 'الجمهور المستهدف *' : 'Target audience *'}</label>
            <textarea required rows={3} maxLength={4000} value={targetAudience} onChange={(e) => setTargetAudience(e.target.value)} className={styles.field} />
          </div>
          <div>
            <label className={styles.label}>{isArabic ? 'قيم العلامة التجارية *' : 'Brand values *'}</label>
            <textarea required rows={3} maxLength={4000} value={brandValues} onChange={(e) => setBrandValues(e.target.value)} className={styles.field} />
          </div>
          <div>
            <label className={styles.label}>{isArabic ? 'إرشادات الهوية الحالية (اختياري)' : 'Existing guidelines (optional)'}</label>
            <textarea rows={3} maxLength={4000} value={existingGuidelines} onChange={(e) => setExistingGuidelines(e.target.value)} className={styles.field} />
          </div>
          <div>
            <label className={styles.label}>{isArabic ? 'ملاحظات إضافية (اختياري)' : 'Additional notes (optional)'}</label>
            <textarea rows={3} maxLength={4000} value={notes} onChange={(e) => setNotes(e.target.value)} className={styles.field} />
          </div>
          <div>
            <label className={styles.label}>{isArabic ? 'مواد مرجعية (حتى 10 ملفات، اختياري)' : 'Reference materials (up to 10 files, optional)'}</label>
            <input
              type="file"
              multiple
              onChange={(e) => setFiles(Array.from(e.target.files ?? []).slice(0, 10))}
              className={styles.field}
            />
            <div className={styles.filesHint}>
              {isArabic
                ? 'الملفات تُحفظ بشكل خاص ولا تُنشر على الموقع.'
                : 'Files are stored privately and are never published on the site.'}
            </div>
          </div>

          {errorBox}

          <div>
            <Button
              variant="primary"
              size="lg"
              type="submit"
              loading={isSubmitting}
              loadingText={isArabic ? 'جاري الإرسال...' : 'Submitting...'}
              className={styles.submitBtn}
            >
              {isArabic ? 'إرسال الـ Brief' : 'Submit brief'}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
