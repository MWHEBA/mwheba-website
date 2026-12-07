'use client';

import React, { useState, useTransition } from 'react';
import { submitInquiry, type SubmitInquiryResult } from '../actions/submitInquiry';
import styles from './content.module.css';

interface ContactInquiryFormProps {
  locale: 'ar' | 'en';
}

export function ContactInquiryForm({ locale }: ContactInquiryFormProps) {
  const isArabic = locale === 'ar';
  const [isPending, startTransition] = useTransition();
  const [result, setResult] = useState<SubmitInquiryResult | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    companyName: '',
    serviceInterest: 'branding',
    estimatedBudget: '',
    projectDetails: '',
    honeypot: '',
  });

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setResult(null);
    setFieldErrors({});

    startTransition(async () => {
      const res = await submitInquiry({
        ...formData,
        locale,
      });

      setResult(res);
      if (res.errors) {
        setFieldErrors(res.errors);
      } else if (res.success) {
        // Reset form
        setFormData({
          fullName: '',
          email: '',
          phone: '',
          companyName: '',
          serviceInterest: 'branding',
          estimatedBudget: '',
          projectDetails: '',
          honeypot: '',
        });
      }
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className={styles.inquiryForm}
    >
      {/* Honeypot field (hidden from real users, attractive to spam bots) */}
      <div
        aria-hidden="true"
        className={styles.honeypot}
      >
        <label htmlFor="company_website_url">Leave this empty</label>
        <input
          id="company_website_url"
          type="text"
          name="honeypot"
          value={formData.honeypot}
          onChange={handleChange}
          tabIndex={-1}
          autoComplete="off"
        />
      </div>

      {/* Status Feedback Messages */}
      {result && result.success && (
        <div
          role="status"
          className={`${styles.formBanner} ${styles.formBannerSuccess}`}
        >
          {result.message}
        </div>
      )}

      {result && !result.success && (
        <div
          role="alert"
          className={`${styles.formBanner} ${styles.formBannerError}`}
        >
          {result.message}
        </div>
      )}

      {/* Row 1: Full Name & Work Email */}
      <div className={styles.formRow}>
        <div>
          <label
            htmlFor="inquiry-fullName"
            className={styles.formLabel}
          >
            {isArabic ? 'الاسم الكامل *' : 'Full Name *'}
          </label>
          <input
            id="inquiry-fullName"
            type="text"
            name="fullName"
            required
            value={formData.fullName}
            onChange={handleChange}
            placeholder={isArabic ? 'مثال: محمد الشريف' : 'e.g. John Doe'}
            className={`${styles.formControl}${fieldErrors.fullName ? ` ${styles.formControlError}` : ''}`}
          />
          {fieldErrors.fullName && (
            <span className={styles.formErrorText}>
              {fieldErrors.fullName[0]}
            </span>
          )}
        </div>

        <div>
          <label
            htmlFor="inquiry-email"
            className={styles.formLabel}
          >
            {isArabic ? 'البريد الإلكتروني المهني *' : 'Work Email *'}
          </label>
          <input
            id="inquiry-email"
            type="email"
            name="email"
            required
            value={formData.email}
            onChange={handleChange}
            placeholder={isArabic ? 'name@company.com' : 'name@company.com'}
            className={`${styles.formControl}${fieldErrors.email ? ` ${styles.formControlError}` : ''}`}
          />
          {fieldErrors.email && (
            <span className={styles.formErrorText}>
              {fieldErrors.email[0]}
            </span>
          )}
        </div>
      </div>

      {/* Row 2: Phone Number & Company Name */}
      <div className={styles.formRow}>
        <div>
          <label
            htmlFor="inquiry-phone"
            className={styles.formLabel}
          >
            {isArabic ? 'رقم الهاتف / الواتساب *' : 'Phone / WhatsApp *'}
          </label>
          <input
            id="inquiry-phone"
            type="tel"
            name="phone"
            required
            value={formData.phone}
            onChange={handleChange}
            placeholder={isArabic ? '+20 100 000 0000' : '+20 100 000 0000'}
            dir="ltr"
            className={`${styles.formControl} ${
              isArabic ? styles.formControlLtrRtl : styles.formControlLtrLtr
            }${fieldErrors.phone ? ` ${styles.formControlError}` : ''}`}
          />
          {fieldErrors.phone && (
            <span className={styles.formErrorText}>
              {fieldErrors.phone[0]}
            </span>
          )}
        </div>

        <div>
          <label
            htmlFor="inquiry-companyName"
            className={styles.formLabel}
          >
            {isArabic ? 'اسم الشركة أو المؤسسة' : 'Company / Organization Name'}
          </label>
          <input
            id="inquiry-companyName"
            type="text"
            name="companyName"
            value={formData.companyName}
            onChange={handleChange}
            placeholder={isArabic ? 'شركة موهبة' : 'Company Inc.'}
            className={styles.formControl}
          />
        </div>
      </div>

      {/* Row 3: Service Interest & Estimated Budget */}
      <div className={styles.formRow}>
        <div>
          <label
            htmlFor="inquiry-serviceInterest"
            className={styles.formLabel}
          >
            {isArabic ? 'الخدمة الرئيسية المطلوبة *' : 'Primary Service Needed *'}
          </label>
          <select
            id="inquiry-serviceInterest"
            name="serviceInterest"
            value={formData.serviceInterest}
            onChange={handleChange}
            className={`${styles.formControl}${fieldErrors.serviceInterest ? ` ${styles.formControlError}` : ''}`}
          >
            <option value="branding">{isArabic ? 'بناء وتطوير الهوية المؤسسية (Branding)' : 'Branding & Visual Identity'}</option>
            <option value="marketing">{isArabic ? 'التسويق الرقمي وإدارة الحملات (Marketing)' : 'Digital Marketing & Growth'}</option>
            <option value="merchandise">{isArabic ? 'الهدايا المؤسسية والطباعة الترويجية (Merchandise)' : 'Corporate Merchandise & Gifts'}</option>
            <option value="media">{isArabic ? 'الإنتاج الإعلامي والمرئي (Media & Production)' : 'Media & Video Production'}</option>
            <option value="general">{isArabic ? 'استشارة عامة لمشروع متكامل (General Consultation)' : 'General Corporate Consultation'}</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="inquiry-estimatedBudget"
            className={styles.formLabel}
          >
            {isArabic ? 'الميزانية التقديرية (ج.م)' : 'Estimated Budget (EGP)'}
          </label>
          <select
            id="inquiry-estimatedBudget"
            name="estimatedBudget"
            value={formData.estimatedBudget}
            onChange={handleChange}
            className={styles.formControl}
          >
            <option value="">{isArabic ? 'اختر الميزانية المتوقعة...' : 'Select anticipated budget...'}</option>
            <option value="under_50k">{isArabic ? 'أقل من 50,000 ج.م' : 'Under 50,000 EGP'}</option>
            <option value="50k_150k">{isArabic ? '50,000 - 150,000 ج.م' : '50,000 - 150,000 EGP'}</option>
            <option value="150k_500k">{isArabic ? '150,000 - 500,000 ج.م' : '150,000 - 500,000 EGP'}</option>
            <option value="above_500k">{isArabic ? 'أكثر من 500,000 ج.م' : 'Above 500,000 EGP'}</option>
            <option value="undisclosed">{isArabic ? 'غير محدد حاليًا / نناقشها لاحقًا' : 'Undisclosed / Discuss later'}</option>
          </select>
        </div>
      </div>

      {/* Row 4: Project Details */}
      <div>
        <label
          htmlFor="inquiry-projectDetails"
          className={styles.formLabel}
        >
          {isArabic ? 'تفاصيل المشروع وأهدافه *' : 'Project Details & Objectives *'}
        </label>
        <textarea
          id="inquiry-projectDetails"
          name="projectDetails"
          required
          rows={5}
          value={formData.projectDetails}
          onChange={handleChange}
          placeholder={
            isArabic
              ? 'اشرح أهدافك، المخرجات المطلوبة، الجدول الزمني المتوقع، وأي تفاصيل أخرى تساعدنا في تقديم مقترح دقيق...'
              : 'Describe your goals, desired deliverables, target timeline, and any specifics to help us prepare a tailored proposal...'
          }
          className={`${styles.formControl} ${styles.formTextarea}${
            fieldErrors.projectDetails ? ` ${styles.formControlError}` : ''
          }`}
        />
        {fieldErrors.projectDetails && (
          <span className={styles.formErrorText}>
            {fieldErrors.projectDetails[0]}
          </span>
        )}
      </div>

      {/* Submit Button */}
      <button
        type="submit"
        disabled={isPending}
        className={styles.formSubmitBtn}
      >
        {isPending
          ? isArabic
            ? 'جاري إرسال الطلب...'
            : 'Submitting Inquiry...'
          : isArabic
            ? 'إرسال طلب المشروع'
            : 'Submit Project Inquiry'}
      </button>
    </form>
  );
}
