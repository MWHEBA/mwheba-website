import type { Field } from 'payload';
import type { BadgeTone } from '../components/ui/StatusBadge';

export interface FormattedStatus {
  label: string;
  tone: BadgeTone;
}

const UNKNOWN_STATUS: FormattedStatus = { label: 'غير معروف', tone: 'neutral' };

const ORDER_STATUS_MAP: Record<string, FormattedStatus> = {
  draft: { label: 'مسودة', tone: 'neutral' },
  pending: { label: 'معلّق', tone: 'warning' },
  confirmed: { label: 'مؤكد', tone: 'info' },
  processing: { label: 'قيد التجهيز', tone: 'info' },
  completed: { label: 'مكتمل', tone: 'success' },
  cancelled: { label: 'ملغي', tone: 'error' },
};

const PAYMENT_STATUS_MAP: Record<string, FormattedStatus> = {
  pending: { label: 'بانتظار الدفع', tone: 'warning' },
  unpaid: { label: 'غير مدفوع', tone: 'warning' },
  pending_verification: { label: 'بانتظار المراجعة المالية', tone: 'warning' },
  paid: { label: 'مدفوع', tone: 'success' },
  failed: { label: 'فشل الدفع', tone: 'error' },
  cancelled: { label: 'ملغي', tone: 'error' },
  refunded: { label: 'مسترد', tone: 'neutral' },
};

const FULFILLMENT_STATUS_MAP: Record<string, FormattedStatus> = {
  unfulfilled: { label: 'غير منفّذ', tone: 'neutral' },
  pending_artwork_approval: { label: 'بانتظار اعتماد التصميم', tone: 'warning' },
  queued: { label: 'في قائمة الانتظار', tone: 'info' },
  in_production: { label: 'قيد الإنتاج', tone: 'info' },
  in_printing: { label: 'قيد الطباعة والإنتاج', tone: 'info' },
  quality_check: { label: 'فحص الجودة', tone: 'info' },
  ready_for_pickup: { label: 'جاهز للاستلام', tone: 'info' },
  shipped: { label: 'تم الشحن', tone: 'info' },
  delivered: { label: 'تم التسليم', tone: 'success' },
  returned_to_origin: { label: 'مرتجع للمصدر', tone: 'error' },
  cancelled: { label: 'ملغي', tone: 'error' },
  pending_brief: { label: 'بانتظار الـ Brief', tone: 'warning' },
  brief_submitted: { label: 'تم استلام الـ Brief', tone: 'info' },
  in_progress: { label: 'قيد التنفيذ الإبداعي', tone: 'info' },
  review: { label: 'قيد المراجعة', tone: 'warning' },
  completed: { label: 'مكتمل', tone: 'success' },
};

const REMITTANCE_STATUS_MAP: Record<string, FormattedStatus> = {
  not_applicable: { label: 'غير منطبق', tone: 'neutral' },
  pending_collection: { label: 'بانتظار التحصيل', tone: 'warning' },
  pending_remittance: { label: 'بانتظار التوريد للبنك', tone: 'warning' },
  collected_by_courier: { label: 'محصّل لدى المندوب', tone: 'info' },
  remitted_to_company: { label: 'مورّد للشركة', tone: 'success' },
};

const PROOF_STATUS_MAP: Record<string, FormattedStatus> = {
  not_required: { label: 'غير مطلوب', tone: 'neutral' },
  proof_pending: { label: 'بانتظار اعتماد التصميم', tone: 'warning' },
  proof_approved: { label: 'تم اعتماد التصميم', tone: 'success' },
};

const INQUIRY_STATUS_MAP: Record<string, FormattedStatus> = {
  new: { label: 'جديد', tone: 'info' },
  in_progress: { label: 'قيد المراجعة', tone: 'warning' },
  contacted: { label: 'تم التواصل', tone: 'info' },
  closed: { label: 'مغلق / محوّل', tone: 'success' },
  spam: { label: 'رسالة مزعجة', tone: 'error' },
};

const EMAIL_DELIVERY_STATUS_MAP: Record<string, FormattedStatus> = {
  pending: { label: 'بانتظار الإرسال', tone: 'warning' },
  sent: { label: 'تم الإرسال', tone: 'success' },
  failed: { label: 'فشل الإرسال', tone: 'error' },
  requires_manual_followup: { label: 'متابعة يدوية', tone: 'warning' },
  skipped_review_mode: { label: 'تخطي (وضع المراجعة)', tone: 'neutral' },
};

const FULFILLMENT_TRACK_MAP: Record<string, FormattedStatus> = {
  physical: { label: 'إنتاج مادي', tone: 'info' },
  service: { label: 'خدمة إبداعية', tone: 'neutral' },
};

const MEDIA_TYPE_MAP: Record<string, FormattedStatus> = {
  public: { label: 'ملف عام', tone: 'success' },
  artwork: { label: 'تصميم عميل', tone: 'info' },
  receipt: { label: 'إيصال بنكي', tone: 'warning' },
};

const COUPON_DISCOUNT_TYPE_MAP: Record<string, FormattedStatus> = {
  fixed: { label: 'مبلغ ثابت (ج.م)', tone: 'info' },
  percentage: { label: 'نسبة مئوية (%)', tone: 'success' },
};

const PUBLISH_STATUS_MAP: Record<string, FormattedStatus> = {
  published: { label: 'منشور', tone: 'success' },
  draft: { label: 'مسودة', tone: 'neutral' },
};

const BANK_TRANSFER_STATUS_MAP: Record<string, FormattedStatus> = {
  pending_verification: { label: 'بانتظار المراجعة', tone: 'warning' },
  approved: { label: 'معتمد', tone: 'success' },
  rejected: { label: 'مرفوض', tone: 'error' },
};

const COURIER_REMITTANCE_RECORD_STATUS_MAP: Record<string, FormattedStatus> = {
  reconciled: { label: 'تمت التسوية', tone: 'success' },
  discrepancy: { label: 'فارق مالي / معلّق', tone: 'error' },
  cancelled: { label: 'ملغي', tone: 'neutral' },
};

const PAYMENT_ATTEMPT_STATUS_MAP: Record<string, FormattedStatus> = {
  initiated: { label: 'تم البدء', tone: 'info' },
  pending: { label: 'قيد الانتظار', tone: 'warning' },
  succeeded: { label: 'ناجح', tone: 'success' },
  succeeded_duplicate: { label: 'ناجح (مكرر)', tone: 'warning' },
  failed: { label: 'فشل', tone: 'error' },
  amount_mismatch: { label: 'عدم تطابق المبلغ', tone: 'error' },
  currency_mismatch: { label: 'عدم تطابق العملة', tone: 'error' },
};

const PAYMENT_EVENT_STATUS_MAP: Record<string, FormattedStatus> = {
  processing: { label: 'قيد المعالجة', tone: 'info' },
  completed: { label: 'مكتمل', tone: 'success' },
  failed: { label: 'فشل', tone: 'error' },
  duplicate: { label: 'مكرر', tone: 'neutral' },
};

const ARTWORK_SCAN_STATUS_MAP: Record<string, FormattedStatus> = {
  unscanned: { label: 'لم يُفحص', tone: 'warning' },
  clean: { label: 'سليم', tone: 'success' },
  flagged: { label: 'مشبوه / محظور', tone: 'error' },
};

const ARTWORK_VERIFICATION_STATUS_MAP: Record<string, FormattedStatus> = {
  pending: { label: 'قيد التحقق', tone: 'warning' },
  valid: { label: 'صالح', tone: 'success' },
  invalid: { label: 'تالف / غير صالح', tone: 'error' },
};

const ARTWORK_LIFECYCLE_STATUS_MAP: Record<string, FormattedStatus> = {
  pending_order: { label: 'بانتظار الطلب', tone: 'warning' },
  committed_order: { label: 'مرتبط بطلب', tone: 'success' },
  archived: { label: 'مؤرشف', tone: 'neutral' },
};

const AUDIT_SEVERITY_MAP: Record<string, FormattedStatus> = {
  info: { label: 'معلومة', tone: 'info' },
  warn: { label: 'تحذير', tone: 'warning' },
  critical: { label: 'حرج', tone: 'error' },
};

const PAYMENT_METHOD_MAP: Record<string, string> = {
  cod: 'الدفع عند الاستلام (COD)',
  bank_transfer: 'تحويل بنكي',
  paymob: 'دفع إلكتروني (Paymob)',
};

function lookupStatus(map: Record<string, FormattedStatus>, status?: string | null): FormattedStatus {
  const key = typeof status === 'string' ? status.trim() : '';
  if (!key) return UNKNOWN_STATUS;
  return map[key] ?? UNKNOWN_STATUS;
}

export function formatOrderStatusAr(status?: string | null): FormattedStatus {
  return lookupStatus(ORDER_STATUS_MAP, status);
}

export function formatPaymentStatusAr(status?: string | null): FormattedStatus {
  return lookupStatus(PAYMENT_STATUS_MAP, status);
}

export function formatFulfillmentStatusAr(status?: string | null): FormattedStatus {
  return lookupStatus(FULFILLMENT_STATUS_MAP, status);
}

export function formatRemittanceStatusAr(status?: string | null): FormattedStatus {
  return lookupStatus(REMITTANCE_STATUS_MAP, status);
}

export function formatProofStatusAr(status?: string | null): FormattedStatus {
  return lookupStatus(PROOF_STATUS_MAP, status);
}

export function formatInquiryStatusAr(status?: string | null): FormattedStatus {
  return lookupStatus(INQUIRY_STATUS_MAP, status);
}

export function formatEmailDeliveryStatusAr(status?: string | null): FormattedStatus {
  return lookupStatus(EMAIL_DELIVERY_STATUS_MAP, status);
}

export function formatFulfillmentTrackAr(track?: string | null): FormattedStatus {
  return lookupStatus(FULFILLMENT_TRACK_MAP, track);
}

export function formatMediaTypeAr(type?: string | null): FormattedStatus {
  return lookupStatus(MEDIA_TYPE_MAP, type);
}

export function formatCouponDiscountTypeAr(type?: string | null): FormattedStatus {
  return lookupStatus(COUPON_DISCOUNT_TYPE_MAP, type);
}

export function formatPublishStatusAr(status?: string | null): FormattedStatus {
  return lookupStatus(PUBLISH_STATUS_MAP, status);
}

export function formatBankTransferStatusAr(status?: string | null): FormattedStatus {
  return lookupStatus(BANK_TRANSFER_STATUS_MAP, status);
}

export function formatCourierRemittanceRecordStatusAr(status?: string | null): FormattedStatus {
  return lookupStatus(COURIER_REMITTANCE_RECORD_STATUS_MAP, status);
}

export function formatPaymentAttemptStatusAr(status?: string | null): FormattedStatus {
  return lookupStatus(PAYMENT_ATTEMPT_STATUS_MAP, status);
}

export function formatPaymentEventStatusAr(status?: string | null): FormattedStatus {
  return lookupStatus(PAYMENT_EVENT_STATUS_MAP, status);
}

export function formatArtworkScanStatusAr(status?: string | null): FormattedStatus {
  return lookupStatus(ARTWORK_SCAN_STATUS_MAP, status);
}

export function formatArtworkVerificationStatusAr(status?: string | null): FormattedStatus {
  return lookupStatus(ARTWORK_VERIFICATION_STATUS_MAP, status);
}

export function formatArtworkLifecycleStatusAr(status?: string | null): FormattedStatus {
  return lookupStatus(ARTWORK_LIFECYCLE_STATUS_MAP, status);
}

export function formatAuditSeverityAr(severity?: string | null): FormattedStatus {
  return lookupStatus(AUDIT_SEVERITY_MAP, severity);
}

export function formatAdminCellStatus(
  value: unknown,
  context: { collectionSlug?: string; fieldName?: string; domain?: string }
): FormattedStatus {
  const raw = typeof value === 'string' ? value.trim() : '';
  const fallback: FormattedStatus = { label: raw || '—', tone: 'neutral' };
  const domain = context.domain?.trim();
  const slug = context.collectionSlug?.trim();
  const fieldName = context.fieldName?.trim();

  if (domain === 'inquiry_status' || (slug === 'inquiries' && fieldName === 'status')) {
    return raw ? formatInquiryStatusAr(raw) : fallback;
  }
  if (domain === 'email_delivery' || (slug === 'inquiries' && fieldName === 'emailDeliveryStatus') || (slug === 'service-briefs' && fieldName === 'notificationStatus')) {
    return raw ? formatEmailDeliveryStatusAr(raw) : fallback;
  }
  if (domain === 'fulfillment_track' || (slug === 'fulfillment-jobs' && fieldName === 'track')) {
    return raw ? formatFulfillmentTrackAr(raw) : fallback;
  }
  if (domain === 'fulfillment_status' || (slug === 'fulfillment-jobs' && fieldName === 'status')) {
    return raw ? formatFulfillmentStatusAr(raw) : fallback;
  }
  if (domain === 'media_type' || (slug === 'media' && fieldName === 'mediaType')) {
    return raw ? formatMediaTypeAr(raw) : fallback;
  }
  if (domain === 'coupon_discount_type' || (slug === 'coupons' && fieldName === 'discountType')) {
    return raw ? formatCouponDiscountTypeAr(raw) : fallback;
  }
  if (domain === 'bank_transfer_status' || (slug === 'bank-transfers' && fieldName === 'status')) {
    return raw ? formatBankTransferStatusAr(raw) : fallback;
  }
  if (domain === 'remittance_status' || (slug === 'courier-remittances' && fieldName === 'status')) {
    return raw ? formatCourierRemittanceRecordStatusAr(raw) : fallback;
  }
  if (domain === 'payment_attempt_status' || (slug === 'payment-attempts' && fieldName === 'status')) {
    return raw ? formatPaymentAttemptStatusAr(raw) : fallback;
  }
  if (domain === 'payment_event_status' || (slug === 'payment-events' && fieldName === 'status')) {
    return raw ? formatPaymentEventStatusAr(raw) : fallback;
  }
  if (domain === 'artwork_scan_status' || (slug === 'artwork-assets' && fieldName === 'scanStatus')) {
    return raw ? formatArtworkScanStatusAr(raw) : fallback;
  }
  if (domain === 'artwork_verification_status' || (slug === 'artwork-assets' && fieldName === 'verificationStatus')) {
    return raw ? formatArtworkVerificationStatusAr(raw) : fallback;
  }
  if (domain === 'artwork_lifecycle_status' || (slug === 'artwork-assets' && fieldName === 'status')) {
    return raw ? formatArtworkLifecycleStatusAr(raw) : fallback;
  }
  if (domain === 'audit_severity' || (slug === 'security-audit-logs' && fieldName === 'severity')) {
    return raw ? formatAuditSeverityAr(raw) : fallback;
  }
  if (domain === 'publish_status' || fieldName === '_status') {
    return raw ? formatPublishStatusAr(raw) : fallback;
  }
  if (domain === 'order_status' || (slug === 'orders' && fieldName === 'orderStatus')) {
    return raw ? formatOrderStatusAr(raw) : fallback;
  }
  if (domain === 'payment_status' || (slug === 'orders' && fieldName === 'paymentStatus')) {
    return raw ? formatPaymentStatusAr(raw) : fallback;
  }
  if (slug === 'orders' && fieldName === 'fulfillmentStatus') {
    return raw ? formatFulfillmentStatusAr(raw) : fallback;
  }
  if (slug === 'orders' && fieldName === 'remittanceStatus') {
    return raw ? formatRemittanceStatusAr(raw) : fallback;
  }
  if (slug === 'payment-collections' && fieldName === 'remittanceStatus') {
    return raw ? formatRemittanceStatusAr(raw) : fallback;
  }
  if (slug === 'orders' && fieldName === 'proofStatus') {
    return raw ? formatProofStatusAr(raw) : fallback;
  }

  return fallback;
}

export function formatPaymentMethodAr(method?: string | null): string {
  const key = typeof method === 'string' ? method.trim() : '';
  if (!key) return 'غير معروف';
  return PAYMENT_METHOD_MAP[key] ?? 'غير معروف';
}

export function formatEgpCurrency(amount: number): string {
  return `${new Intl.NumberFormat('ar-EG-u-nu-latn', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount)} ج.م`;
}

export function formatArabicDate(isoDate?: string | null): string {
  if (!isoDate) return '—';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

/**
 * Recursively localizes EGP currency select options injected by ecommercePlugin inside rows/tabs.
 */
export function localizeEgpCurrencyOptions<T extends Field>(fields: T[]): T[] {
  return fields.map((rawField) => {
    const field = rawField as any;
    if (field?.type === 'select' && field?.name === 'currency' && Array.isArray(field.options)) {
      return {
        ...field,
        options: field.options.map((opt: any) =>
          opt?.value === 'EGP'
            ? { ...opt, label: { ar: 'جنيه مصري (EGP)', en: 'Egyptian Pound' } }
            : opt
        ),
      };
    }
    if (field?.type === 'tabs' && Array.isArray(field.tabs)) {
      return {
        ...field,
        tabs: field.tabs.map((tab: any) => ({
          ...tab,
          fields: Array.isArray(tab.fields) ? localizeEgpCurrencyOptions(tab.fields) : tab.fields,
        })),
      };
    }
    if (Array.isArray(field?.fields)) {
      return {
        ...field,
        fields: localizeEgpCurrencyOptions(field.fields),
      };
    }
    return field;
  }) as T[];
}
