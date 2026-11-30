import type { CollectionConfig } from 'payload';
import { hasRole } from '@/modules/identity/access/roles';

export const Coupons: CollectionConfig = {
  slug: 'coupons',
  labels: {
    singular: 'Coupon',
    plural: 'Coupons',
  },
  admin: {
    group: 'Orders',
    useAsTitle: 'code',
    defaultColumns: ['code', 'discountType', 'discountValue', 'isActive', 'usedCount', 'maxUses', 'expiresAt'],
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
      required: true,
      unique: true,
      index: true,
    },
    {
      name: 'isActive',
      type: 'checkbox',
      defaultValue: true,
      required: true,
    },
    {
      name: 'discountType',
      type: 'select',
      required: true,
      options: [
        { label: 'Fixed Amount (EGP)', value: 'fixed' },
        { label: 'Percentage (%)', value: 'percentage' },
      ],
    },
    {
      name: 'discountValue',
      type: 'number',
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
      defaultValue: 'EGP',
      required: true,
    },
    {
      name: 'minSubtotal',
      type: 'number',
      defaultValue: 0,
      required: true,
      min: 0,
    },
    {
      name: 'maxUses',
      type: 'number',
      min: 1,
    },
    {
      name: 'usedCount',
      type: 'number',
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
      min: 1,
    },
    {
      name: 'startsAt',
      type: 'date',
    },
    {
      name: 'expiresAt',
      type: 'date',
    },
    {
      name: 'eligibleItemTypes',
      type: 'json',
    },
    {
      name: 'eligibleProductIds',
      type: 'json',
    },
    {
      name: 'eligibleCategoryIds',
      type: 'json',
    },
  ],
};
