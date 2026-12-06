import type { CollectionConfig } from 'payload';
import { hasRole } from '@/modules/identity/access/roles';
import { fulfillmentRegions } from '../logic/fulfillmentRegions';

const VALID_REGION_CODES = new Set<string>(fulfillmentRegions.map((r) => r.code));

export const ShippingZones: CollectionConfig = {
  slug: 'shipping-zones',
  labels: {
    singular: { ar: 'منطقة شحن', en: 'Shipping Zone' },
    plural: { ar: 'مناطق الشحن', en: 'Shipping Zones' },
  },
  admin: {
    group: 'Orders',
    useAsTitle: 'code',
    defaultColumns: ['code', 'nameAr', 'isActive', 'priority', 'updatedAt'],
    description: {
      ar: 'إعداد مناطق التوصيل والمحافظات وتعريفات الشحن',
      en: 'Configure regional delivery coverage, shipping methods, and tariffs.',
    },
  },
  access: {
    read: ({ req }) => hasRole(req.user, ['super_admin', 'operations', 'finance']),
    create: ({ req }) => hasRole(req.user, ['super_admin', 'operations']),
    update: ({ req }) => hasRole(req.user, ['super_admin', 'operations']),
    delete: ({ req }) => hasRole(req.user, ['super_admin', 'operations']),
  },
  hooks: {
    beforeValidate: [
      ({ data }) => {
        if (data && typeof data.code === 'string') {
          data.code = data.code.trim().toLowerCase();
        }
        return data;
      },
    ],
  },
  fields: [
    {
      name: 'code',
      type: 'text',
      label: { ar: 'كود المنطقة', en: 'Zone Code' },
      required: true,
      unique: true,
      index: true,
      validate: (value: unknown) => {
        if (typeof value !== 'string' || !/^[a-z0-9_-]{2,64}$/.test(value.trim().toLowerCase())) {
          return 'Zone code must be 2–64 lowercase alphanumeric, hyphen, or underscore characters.';
        }
        return true;
      },
    },
    {
      name: 'nameAr',
      type: 'text',
      label: { ar: 'الاسم بالعربية', en: 'Arabic Name' },
      required: true,
    },
    {
      name: 'nameEn',
      type: 'text',
      label: { ar: 'الاسم بالإنجليزية', en: 'English Name' },
      required: true,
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
      name: 'priority',
      type: 'number',
      label: { ar: 'الأولوية', en: 'Priority' },
      defaultValue: 100,
      required: true,
    },
    {
      name: 'regionCodes',
      type: 'json',
      label: { ar: 'أكواد المحافظات', en: 'Region Codes' },
      required: true,
      validate: (value: unknown) => {
        if (!Array.isArray(value) || value.length === 0) {
          return 'Provide at least one governorate region code (e.g. ["EG-C"]).';
        }
        for (const code of value) {
          if (typeof code !== 'string' || !VALID_REGION_CODES.has(code)) {
            return `Unsupported region code: ${String(code)}`;
          }
        }
        return true;
      },
    },
    {
      name: 'methods',
      type: 'json',
      label: { ar: 'طرق وأسعار التوصيل', en: 'Delivery Methods' },
      required: true,
      validate: (value: unknown) => {
        if (!Array.isArray(value) || value.length === 0) {
          return 'Provide at least one shipping or pickup method.';
        }
        for (const m of value) {
          if (!m || typeof m !== 'object') return 'Each method must be an object.';
          const item = m as Record<string, unknown>;
          if (typeof item.id !== 'string' || !item.id.trim()) return 'Each method requires an id.';
          if (item.method !== 'shipping' && item.method !== 'pickup') {
            return 'Method type must be "shipping" or "pickup".';
          }
          if (typeof item.labelAr !== 'string' || !item.labelAr.trim() || typeof item.labelEn !== 'string' || !item.labelEn.trim()) {
            return 'Each method requires labelAr and labelEn.';
          }
          if (typeof item.amount !== 'number' || !Number.isFinite(item.amount) || item.amount < 0) {
            return 'Each method requires a non-negative numeric amount.';
          }
          if (typeof item.codAllowed !== 'boolean') {
            return 'Each method requires a boolean codAllowed flag.';
          }
        }
        return true;
      },
    },
  ],
};
