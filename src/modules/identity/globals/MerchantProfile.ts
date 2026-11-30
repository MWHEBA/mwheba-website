import type { GlobalConfig } from 'payload';
import { hasRole } from '../access/roles';

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

function validateHexColor(value: unknown): true | string {
  if (value == null || value === '') return true;
  if (typeof value === 'string' && HEX_COLOR_REGEX.test(value.trim())) return true;
  return 'Color must be a 6-digit hex value (e.g. #01578a).';
}

export const MerchantProfile: GlobalConfig = {
  slug: 'merchant-profile',
  label: 'Merchant Profile & Feature Flags',
  admin: {
    group: 'Settings',
  },
  access: {
    read: () => true,
    update: ({ req }) => hasRole(req.user, ['super_admin', 'finance']),
  },
  fields: [
    {
      name: 'isConfigured',
      type: 'checkbox',
      defaultValue: false,
      label: 'Merchant Profile Activated',
    },
    {
      name: 'storeNameAr',
      type: 'text',
      defaultValue: 'المتجر الإلكتروني',
      label: 'Store Display Name (Arabic)',
    },
    {
      name: 'storeNameEn',
      type: 'text',
      defaultValue: 'Online Store',
      label: 'Store Display Name (English)',
    },
    {
      name: 'legalNameAr',
      type: 'text',
      label: 'Legal Entity Name (Arabic)',
    },
    {
      name: 'legalNameEn',
      type: 'text',
      label: 'Legal Entity Name (English)',
    },
    {
      name: 'taglineAr',
      type: 'text',
      label: 'Tagline (Arabic)',
    },
    {
      name: 'taglineEn',
      type: 'text',
      label: 'Tagline (English)',
    },
    {
      name: 'descriptionAr',
      type: 'textarea',
      label: 'Default Meta Description (Arabic)',
    },
    {
      name: 'descriptionEn',
      type: 'textarea',
      label: 'Default Meta Description (English)',
    },
    {
      name: 'logo',
      type: 'upload',
      relationTo: 'media',
      label: 'Store Logo',
    },
    {
      name: 'favicon',
      type: 'upload',
      relationTo: 'media',
      label: 'Store Favicon',
    },
    {
      name: 'brandPrimary',
      type: 'text',
      validate: validateHexColor,
      label: 'Primary Brand Color (--brand-primary)',
    },
    {
      name: 'brandPrimaryDark',
      type: 'text',
      validate: validateHexColor,
      label: 'Dark Brand Color (--brand-primary-dark)',
    },
    {
      name: 'brandPrimaryLight',
      type: 'text',
      validate: validateHexColor,
      label: 'Light Brand Color (--brand-primary-light)',
    },
    {
      name: 'brandAccent',
      type: 'text',
      validate: validateHexColor,
      label: 'Accent Brand Color (--brand-accent)',
    },
    {
      name: 'supportEmail',
      type: 'email',
      label: 'Public Support Email',
    },
    {
      name: 'supportPhone',
      type: 'text',
      label: 'Public Support Phone',
    },
    {
      name: 'whatsappNumber',
      type: 'text',
      label: 'WhatsApp Number',
    },
    {
      name: 'addressAr',
      type: 'text',
      label: 'Business Address (Arabic)',
    },
    {
      name: 'addressEn',
      type: 'text',
      label: 'Business Address (English)',
    },
    {
      name: 'enableCustomArtwork',
      type: 'checkbox',
      defaultValue: false,
      label: 'Enable Custom Artwork Uploads (B2B)',
    },
    {
      name: 'enableFixedServices',
      type: 'checkbox',
      defaultValue: false,
      label: 'Enable Fixed-Price Services & Briefs (B2B)',
    },
  ],
};
