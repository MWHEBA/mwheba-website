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
  collected_by_courier: { label: 'محصّل لدى المندوب', tone: 'info' },
  remitted_to_company: { label: 'مورّد للشركة', tone: 'success' },
};

const PROOF_STATUS_MAP: Record<string, FormattedStatus> = {
  not_required: { label: 'غير مطلوب', tone: 'neutral' },
  proof_pending: { label: 'بانتظار اعتماد التصميم', tone: 'warning' },
  proof_approved: { label: 'تم اعتماد التصميم', tone: 'success' },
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
