import type { CollectionConfig } from 'payload';
import { hasRole } from '@/modules/identity/access/roles';

export const Coupons: CollectionConfig = {
  slug: 'coupons',
  labels: {
    singular: { ar: 'كوبون خصم', en: 'Coupon' },
    plural: { ar: 'كوبونات الخصم', en: 'Coupons' },
  },
  admin: {
    group: 'Orders',
    useAsTitle: 'code',
    defaultColumns: ['code', 'discountType', 'discountValue', 'isActive', 'usedCount', 'maxUses', 'expiresAt'],
    description: {
      ar: 'إنشاء وإدارة أكواد الخصم وشروط الحد الأدنى والاستخدام',
      en: 'Create and manage discount codes, usage limits, and eligibility rules.',
    },
  },
  access: {
    read: ({ req }) => hasRole(req.user, ['super_admin', 'operations', 'finance', 'marketer']),
    create: ({ req }) => hasRole(req.user, ['super_admin', 'operations', 'finance', 'marketer']),
    update: ({ req }) => hasRole(req.user, ['super_admin', 'operations', 'finance', 'marketer']),
    delete: ({ req }) => hasRole(req.user, ['super_admin', 'operations', 'finance', 'marketer']),
  },
  hooks: {
    beforeValidate: [
      ({ data }) => {
        if (data && typeof data.code === 'string') {
          data.code = data.code.trim().toUpperCase();
        }
        return data;
      },
    ],
  },
  fields: [
    {
      name: 'code',
      type: 'text',
      label: { ar: 'كود الخصم', en: 'Coupon Code' },
      required: true,
      unique: true,
      index: true,
    },
    {
      name: 'isActive',
      type: 'checkbox',
      label: { ar: 'نشط', en: 'Active' },
      defaultValue: true,
      required: true,
      admin: {
        components: {
          Cell: '@/modules/admin/components/cells/BooleanBadgeCell#BooleanBadgeCell',
        },
      },
    },
    {
      name: 'discountType',
      type: 'select',
      label: { ar: 'نوع الخصم', en: 'Discount Type' },
      required: true,
      options: [
        { label: { ar: 'مبلغ ثابت (ج.م)', en: 'Fixed Amount (EGP)' }, value: 'fixed' },
        { label: { ar: 'نسبة مئوية (%)', en: 'Percentage (%)' }, value: 'percentage' },
      ],
      admin: {
        components: {
          Cell: '@/modules/admin/components/cells/StatusBadgeCell#StatusBadgeCell',
        },
      },
    },
    {
      name: 'discountValue',
      type: 'number',
      label: { ar: 'قيمة الخصم', en: 'Discount Value' },
      required: true,
      validate: (value: unknown, { siblingData }: { siblingData?: Record<string, unknown> }) => {
        if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
          return 'Discount value must be greater than zero.';
        }
        if (siblingData?.discountType === 'percentage' && value > 100) {
          return 'Percentage discount cannot exceed 100.';
        }
        return true;
      },
    },
    {
      name: 'currency',
      type: 'text',
      label: { ar: 'العملة', en: 'Currency' },
      defaultValue: 'EGP',
      required: true,
    },
    {
      name: 'minSubtotal',
      type: 'number',
      label: { ar: 'الحد الأدنى للطلب', en: 'Minimum Subtotal' },
      defaultValue: 0,
      required: true,
      min: 0,
      admin: {
        components: {
          Cell: '@/modules/admin/components/cells/EgpCurrencyCell#EgpCurrencyCell',
        },
      },
    },
    {
      name: 'maxUses',
      type: 'number',
      label: { ar: 'الحد الأقصى للاستخدام', en: 'Max Uses' },
      min: 1,
    },
    {
      name: 'usedCount',
      type: 'number',
      label: { ar: 'مرات الاستخدام', en: 'Used Count' },
      defaultValue: 0,
      required: true,
      min: 0,
      admin: {
        readOnly: true,
      },
    },
    {
      name: 'perCustomerLimit',
      type: 'number',
      label: { ar: 'الحد لكل عميل', en: 'Per Customer Limit' },
      min: 1,
    },
    {
      name: 'startsAt',
      type: 'date',
      label: { ar: 'تاريخ البداية', en: 'Starts At' },
    },
    {
      name: 'expiresAt',
      type: 'date',
      label: { ar: 'تاريخ الانتهاء', en: 'Expires At' },
    },
    {
      name: 'eligibleItemTypes',
      type: 'json',
      label: { ar: 'أنواع العناصر المؤهلة', en: 'Eligible Item Types' },
    },
    {
      name: 'eligibleProductIds',
      type: 'json',
      label: { ar: 'المنتجات المؤهلة', en: 'Eligible Product IDs' },
    },
    {
      name: 'eligibleCategoryIds',
      type: 'json',
      label: { ar: 'التصنيفات المؤهلة', en: 'Eligible Category IDs' },
    },
  ],
};
