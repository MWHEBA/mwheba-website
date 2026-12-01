import type { BadgeTone } from '../components/ui/StatusBadge';

const ORDER_STATUS_MAP: Record<string, { label: string; tone: BadgeTone }> = {
  processing: { label: 'قيد التجهيز', tone: 'info' },
  completed: { label: 'مكتمل', tone: 'success' },
  cancelled: { label: 'ملغي', tone: 'error' },
  refunded: { label: 'مسترد', tone: 'neutral' },
};

const PAYMENT_STATUS_MAP: Record<string, { label: string; tone: BadgeTone }> = {
  paid: { label: 'مدفوع', tone: 'success' },
  pending: { label: 'قيد المراجعة', tone: 'warning' },
  unpaid: { label: 'غير مدفوع', tone: 'warning' },
  failed: { label: 'فشل الدفع', tone: 'error' },
};

const PAYMENT_METHOD_MAP: Record<string, string> = {
  cod: 'الدفع عند الاستلام (COD)',
  bank_transfer: 'تحويل بنكي',
  paymob: 'دفع إلكتروني (Paymob)',
};

export function formatOrderStatusAr(status?: string | null): { label: string; tone: BadgeTone } {
  if (!status) return { label: 'غير محدد', tone: 'neutral' };
  return ORDER_STATUS_MAP[status] ?? { label: status, tone: 'neutral' };
}

export function formatPaymentStatusAr(status?: string | null): { label: string; tone: BadgeTone } {
  if (!status) return { label: 'غير محدد', tone: 'neutral' };
  return PAYMENT_STATUS_MAP[status] ?? { label: status, tone: 'neutral' };
}

export function formatPaymentMethodAr(method?: string | null): string {
  if (!method) return '—';
  return PAYMENT_METHOD_MAP[method] ?? method;
}

export function formatEgpCurrency(amount: number): string {
  return `${new Intl.NumberFormat('ar-EG', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount)} ج.م`;
}

export function formatArabicDate(isoDate?: string | null): string {
  if (!isoDate) return '—';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('ar-EG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}
