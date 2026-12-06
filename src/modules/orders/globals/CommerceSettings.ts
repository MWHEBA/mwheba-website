import type { GlobalConfig } from 'payload';
import { isDeepStrictEqual } from 'node:util';
import { hasRole } from '../../identity/access/roles';
import { validatePilotFulfillment } from '../services/checkoutFulfillment';

export interface TariffSchedule {
  tariffStatus: 'provisional' | 'owner_approved';
  cairoAndGizaFee: number;
  alexandriaFee: number;
  otherGovernoratesFee: number;
  officePickupFee: number;
  standardFallbackFee: number;
}

export type ProductionPolicy = 'require_payment_clearance' | 'allow_immediate_production';

export interface CommerceSettingsData {
  tariffStatus: 'provisional' | 'owner_approved';
  cairoAndGizaFee: number;
  alexandriaFee: number;
  otherGovernoratesFee: number;
  officePickupFee: number;
  standardFallbackFee: number;
  pilotFulfillment?: unknown;
  productionPolicy: ProductionPolicy;
  emailDispatchMode: 'deferred_review' | 'live_smtp';
  smtpHost?: string | null;
  smtpPort?: number | null;
  smtpUser?: string | null;
  fromEmail?: string | null;
  bankDetailsStatus?: 'pending_configuration' | 'active';
  bankName?: string | null;
  accountName?: string | null;
  accountNumber?: string | null;
  iban?: string | null;
  swiftCode?: string | null;
  instapayHandle?: string | null;
  bankInstructions?: string | null;
  changeLog?: Array<{
    changedBy: string;
    changedAt: string;
    changesSummary: string;
  }>;
}

export const CommerceSettings: GlobalConfig = {
  slug: 'commerce-settings',
  label: { ar: 'إعدادات التجارة والتشغيل', en: 'Commerce & Operations Settings' },
  access: {
    // Only super_admin, finance, and operations can inspect settings; only super_admin can modify them
    read: ({ req }) => hasRole(req.user, ['super_admin', 'finance', 'operations']),
    update: ({ req }) => hasRole(req.user, ['super_admin']),
  },
  admin: {
    group: 'Settings',
    description: {
      ar: 'ضبط تعريفات التوصيل وسياسات الإنتاج والتحويلات البنكية وإشعارات البريد',
      en: 'Runtime operational controls for delivery tariffs (D-015), pre-production payment policy, and notification dispatch.',
    },
  },
  fields: [
    {
      type: 'collapsible',
      label: { ar: 'التوصيل والاستلام التجريبي (Pilot)', en: 'Pilot Delivery and Pickup' },
      fields: [
        {
          name: 'pilotFulfillment',
          type: 'json',
          label: { ar: 'نطاق التغطية وأسعار التوصيل', en: 'Pilot coverage and rates' },
          validate: validatePilotFulfillment,
          admin: {
            description: {
              ar: 'عدّل بيانات التوصيل والاستلام بصيغة JSON (الحالة owner_approved عند الاعتماد، ورموز المحافظات مثل EG-C مع المبلغ بالجنيه، وخصائص الدفع عند الاستلام courierRemittanceEnabled).',
              en: 'Edit the pilot JSON using status, public approval reference, and delivery and/or pickup. Courier rows use regionCode (for example EG-C), amount in EGP, and codAllowed. Pickup uses id, amount, codAllowed, and label, address and instructions with ar and en text. Set courierRemittanceEnabled to true only with merchant approval for finance to reconcile courier deposits. Save as owner_approved only after the merchant approves every enabled option. Clear this field to disable all physical fulfillment.',
            },
          },
        },
      ],
    },
    {
      type: 'collapsible',
      label: { ar: 'جدول التعريفات السابق (D-015)', en: 'Legacy Tariff Schedule (D-015)' },
      admin: {
        description: {
          ar: 'إعدادات تاريخية محفوظة للسجلات القديمة. يتم ضبط الشحن الفعلي في قسم التوصيل والاستلام.',
          en: 'Historical settings retained for existing operational records. Configure live checkout in Pilot Delivery and Pickup.',
        },
      },
      fields: [
        {
          name: 'tariffStatus',
          type: 'select',
          label: { ar: 'حالة جدول التعريفات', en: 'Tariff Status' },
          defaultValue: 'provisional',
          required: true,
          options: [
            { label: { ar: 'مؤقت (بانتظار اعتماد المالك)', en: 'Provisional (Testing Fixture - Pending Owner Approval)' }, value: 'provisional' },
            { label: { ar: 'معتمد من المالك', en: 'Owner Approved (Final Tariff Schedule)' }, value: 'owner_approved' },
          ],
          admin: {
            description: {
              ar: 'حالة اعتماد جدول أسعار التوصيل.',
              en: 'Status of the delivery tariff schedule per DECISIONS.md D-015.',
            },
          },
        },
        {
          name: 'cairoAndGizaFee',
          type: 'number',
          defaultValue: 80,
          required: true,
          label: { ar: 'رسوم التوصيل — القاهرة والجيزة (ج.م)', en: 'Cairo & Giza Delivery Fee (EGP)' },
        },
        {
          name: 'alexandriaFee',
          type: 'number',
          defaultValue: 90,
          required: true,
          label: { ar: 'رسوم التوصيل — الإسكندرية (ج.م)', en: 'Alexandria Delivery Fee (EGP)' },
        },
        {
          name: 'otherGovernoratesFee',
          type: 'number',
          defaultValue: 120,
          required: true,
          label: { ar: 'رسوم التوصيل — الدلتا والقناة (ج.م)', en: 'Delta & Canal Governorates Delivery Fee (EGP)' },
        },
        {
          name: 'officePickupFee',
          type: 'number',
          defaultValue: 0,
          required: true,
          label: { ar: 'رسوم الاستلام من المقر (ج.م — 0 مجاني)', en: 'Agency Office Pickup Fee (EGP) (0 = Free)' },
        },
        {
          name: 'standardFallbackFee',
          type: 'number',
          defaultValue: 150,
          required: true,
          label: { ar: 'رسوم التوصيل الاحتياطية / الصعيد (ج.م)', en: 'Standard Fallback / Upper Egypt Delivery Fee (EGP)' },
        },
      ],
    },
    {
      type: 'collapsible',
      label: { ar: 'سياسة الإنتاج والتحويل البنكي', en: 'Production & Bank Transfer Policy' },
      fields: [
        {
          name: 'productionPolicy',
          type: 'select',
          label: { ar: 'سياسة بدء الإنتاج', en: 'Production Policy' },
          defaultValue: 'allow_immediate_production',
          required: true,
          options: [
            {
              label: {
                ar: 'مرن: السماح بالإنتاج الفوري قبل تأكيد التحويل البنكي',
                en: 'Permissive (Review/Dev Mode): Allow Immediate Physical Production Before Bank Clearance',
              },
              value: 'allow_immediate_production',
            },
            {
              label: {
                ar: 'صارم: اشتراط اعتماد التحويل البنكي قبل بدء الإنتاج',
                en: 'Strict (Production Mode): Require Bank Transfer Payment Clearance Before Production',
              },
              value: 'require_payment_clearance',
            },
          ],
          admin: {
            description: {
              ar: 'يحدد إمكانية بدء الإنتاج المادي قبل مطابقة التحويل البنكي مالياً.',
              en: 'Determines whether factory physical production jobs can advance to in_printing before finance verifies the corporate bank transfer.',
            },
          },
        },
      ],
    },
    {
      type: 'collapsible',
      label: { ar: 'الإشعارات وإرسال البريد (SMTP)', en: 'Notifications & Email Dispatch' },
      fields: [
        {
          name: 'emailDispatchMode',
          type: 'select',
          label: { ar: 'وضع إرسال البريد', en: 'Email Dispatch Mode' },
          defaultValue: 'deferred_review',
          required: true,
          options: [
            {
              label: {
                ar: 'مؤجل للمراجعة (Outbox فقط)',
                en: 'Deferred Review (Outbox only - Active)',
              },
              value: 'deferred_review',
            },
            {
              label: {
                ar: 'إرسال فعلي عبر SMTP (معطل حالياً)',
                en: 'Live SMTP (Disabled - Planned for pre-launch, not yet connected)',
              },
              value: 'live_smtp',
            },
          ],
          admin: {
            description: {
              ar: 'يتم تسجيل الإشعارات بأمان في قائمة الانتظار تحت وضع المراجعة.',
              en: 'Outbound emails are safely recorded as pending outbox items under deferred review.',
            },
          },
        },
        { name: 'smtpHost', type: 'text', label: { ar: 'خادم SMTP', en: 'SMTP Server Host' } },
        { name: 'smtpPort', type: 'number', label: { ar: 'منفذ SMTP', en: 'SMTP Server Port' } },
        { name: 'smtpUser', type: 'text', label: { ar: 'اسم مستخدم SMTP', en: 'SMTP Username' } },
        { name: 'fromEmail', type: 'text', label: { ar: 'عنوان المرسل (From)', en: 'From Address' } },
      ],
    },
    {
      type: 'collapsible',
      label: { ar: 'بيانات الحساب البنكي والتحويل (PAY-03)', en: 'Corporate Bank Account & Wire Details (PAY-03)' },
      fields: [
        {
          name: 'bankDetailsStatus',
          type: 'select',
          label: { ar: 'حالة بيانات الحساب البنكي', en: 'Bank Details Status' },
          defaultValue: 'pending_configuration',
          required: true,
          options: [
            {
              label: {
                ar: 'قيد الإعداد (قبل الإطلاق)',
                en: 'Pending Configuration (Pre-launch - bank coordinates coordinated upon review)',
              },
              value: 'pending_configuration',
            },
            {
              label: {
                ar: 'نشط ومعتمد للعرض للعملاء',
                en: 'Active (Owner Approved bank coordinates published to clients)',
              },
              value: 'active',
            },
          ],
          admin: {
            description: {
              ar: 'يحدد نشر بيانات التحويل البنكي الرسمية للعملاء عند الدفع.',
              en: 'Determines whether official MWHEBA bank wire coordinates are published to customers at checkout.',
            },
          },
        },
        { name: 'bankName', type: 'text', label: { ar: 'اسم البنك', en: 'Bank Name (e.g. Commercial International Bank - CIB)' } },
        { name: 'accountName', type: 'text', label: { ar: 'اسم المستفيد', en: 'Beneficiary Account Name' } },
        { name: 'accountNumber', type: 'text', label: { ar: 'رقم الحساب', en: 'Account Number' } },
        { name: 'iban', type: 'text', label: { ar: 'رقم الآيبان (IBAN)', en: 'IBAN' } },
        { name: 'swiftCode', type: 'text', label: { ar: 'رمز سويفت (SWIFT / BIC)', en: 'SWIFT / BIC Code' } },
        { name: 'instapayHandle', type: 'text', label: { ar: 'حساب إنستاباي (InstaPay)', en: 'Instapay IPA / Handle' } },
        { name: 'bankInstructions', type: 'textarea', label: { ar: 'تعليمات التحويل', en: 'Payment Instructions' } },
      ],
    },
    {
      name: 'changeLog',
      type: 'json',
      label: { ar: 'سجل التعديلات', en: 'Change Log' },
      defaultValue: [],
      admin: {
        readOnly: true,
        description: {
          ar: 'سجل مراجعة تلقائي لتغييرات الإعدادات التشغيلية.',
          en: 'Server-recorded append-only audit trail of operational setting adjustments.',
        },
      },
    },
  ],
  hooks: {
    beforeChange: [
      async ({ data, originalDoc, req }) => {
        if (data?.emailDispatchMode === 'live_smtp') {
          throw new Error(
            'LIVE_SMTP_NOT_CONNECTED: Live SMTP email dispatch is disabled and not yet connected. It remains a pre-launch operational gate.'
          );
        }

        const previous = originalDoc ?? {};
        const changes: string[] = [];
        const trackFields = [
          'tariffStatus',
          'cairoAndGizaFee',
          'alexandriaFee',
          'otherGovernoratesFee',
          'officePickupFee',
          'standardFallbackFee',
          'productionPolicy',
          'emailDispatchMode',
          'bankDetailsStatus',
          'bankName',
          'accountName',
          'accountNumber',
          'iban',
          'swiftCode',
          'instapayHandle',
        ] as const;

        for (const f of trackFields) {
          if (data[f] !== undefined && data[f] !== previous[f]) {
            changes.push(`${f}: ${previous[f]} -> ${data[f]}`);
          }
        }

        if (data.pilotFulfillment !== undefined
          && !isDeepStrictEqual(data.pilotFulfillment ?? null, previous.pilotFulfillment ?? null)) {
          changes.push(`pilotFulfillment: ${JSON.stringify(previous.pilotFulfillment ?? null)} -> ${JSON.stringify(data.pilotFulfillment ?? null)}`);
        }

        const changeLog = Array.isArray(previous.changeLog) ? previous.changeLog : [];
        data.changeLog = changeLog;

        if (changes.length > 0) {
          const userStr = req?.user ? `user:#${req.user.id}` : 'system';
          const newEntry = {
            changedBy: userStr,
            changedAt: new Date().toISOString(),
            changesSummary: changes.join(', '),
          };
          data.changeLog = [
            ...changeLog,
            newEntry,
          ];
        }
        return data;
      },
    ],
  },
};
