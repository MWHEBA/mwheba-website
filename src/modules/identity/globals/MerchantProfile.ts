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
  label: { ar: 'بيانات المنشأة والهوية', en: 'Merchant Profile & Feature Flags' },
  admin: {
    group: 'Settings',
    description: {
      ar: 'بيانات الشركة، الشعار، ألوان الهوية، قنوات الدعم، ومفاتيح تفعيل خدمات المتجر',
      en: 'Store identity, logo, brand palette, support channels, and B2B feature flags.',
    },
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
      label: { ar: 'تفعيل ملف المنشأة', en: 'Merchant Profile Activated' },
    },
    {
      name: 'storeNameAr',
      type: 'text',
      defaultValue: 'المتجر الإلكتروني',
      label: { ar: 'اسم العرض (عربي)', en: 'Store Display Name (Arabic)' },
    },
    {
      name: 'storeNameEn',
      type: 'text',
      defaultValue: 'Online Store',
      label: { ar: 'اسم العرض (إنجليزي)', en: 'Store Display Name (English)' },
    },
    {
      name: 'legalNameAr',
      type: 'text',
      label: { ar: 'الاسم القانوني (عربي)', en: 'Legal Entity Name (Arabic)' },
    },
    {
      name: 'legalNameEn',
      type: 'text',
      label: { ar: 'الاسم القانوني (إنجليزي)', en: 'Legal Entity Name (English)' },
    },
    {
      name: 'taglineAr',
      type: 'text',
      label: { ar: 'الشعار اللفظي (عربي)', en: 'Tagline (Arabic)' },
    },
    {
      name: 'taglineEn',
      type: 'text',
      label: { ar: 'الشعار اللفظي (إنجليزي)', en: 'Tagline (English)' },
    },
    {
      name: 'descriptionAr',
      type: 'textarea',
      label: { ar: 'الوصف الافتراضي لمحركات البحث (عربي)', en: 'Default Meta Description (Arabic)' },
    },
    {
      name: 'descriptionEn',
      type: 'textarea',
      label: { ar: 'الوصف الافتراضي لمحركات البحث (إنجليزي)', en: 'Default Meta Description (English)' },
    },
    {
      name: 'logo',
      type: 'upload',
      relationTo: 'media',
      label: { ar: 'شعار المتجر', en: 'Store Logo' },
    },
    {
      name: 'favicon',
      type: 'upload',
      relationTo: 'media',
      label: { ar: 'أيقونة المتصفح (Favicon)', en: 'Store Favicon' },
    },
    {
      name: 'brandPrimary',
      type: 'text',
      validate: validateHexColor,
      label: { ar: 'اللون الأساسي (--brand-primary)', en: 'Primary Brand Color (--brand-primary)' },
    },
    {
      name: 'brandPrimaryDark',
      type: 'text',
      validate: validateHexColor,
      label: { ar: 'اللون الأساسي الداكن (--brand-primary-dark)', en: 'Dark Brand Color (--brand-primary-dark)' },
    },
    {
      name: 'brandPrimaryLight',
      type: 'text',
      validate: validateHexColor,
      label: { ar: 'اللون الأساسي الفاتح (--brand-primary-light)', en: 'Light Brand Color (--brand-primary-light)' },
    },
    {
      name: 'brandAccent',
      type: 'text',
      validate: validateHexColor,
      label: { ar: 'اللون المميز (--brand-accent)', en: 'Accent Brand Color (--brand-accent)' },
    },
    {
      name: 'supportEmail',
      type: 'email',
      label: { ar: 'بريد الدعم العام', en: 'Public Support Email' },
    },
    {
      name: 'supportPhone',
      type: 'text',
      label: { ar: 'هاتف الدعم العام', en: 'Public Support Phone' },
    },
    {
      name: 'whatsappNumber',
      type: 'text',
      label: { ar: 'رقم الواتساب', en: 'WhatsApp Number' },
    },
    {
      name: 'addressAr',
      type: 'text',
      label: { ar: 'عنوان الشركة (عربي)', en: 'Business Address (Arabic)' },
    },
    {
      name: 'addressEn',
      type: 'text',
      label: { ar: 'عنوان الشركة (إنجليزي)', en: 'Business Address (English)' },
    },
    {
      name: 'enableCustomArtwork',
      type: 'checkbox',
      defaultValue: false,
      label: { ar: 'تفعيل رفع التصاميم المخصصة (B2B)', en: 'Enable Custom Artwork Uploads (B2B)' },
    },
    {
      name: 'enableFixedServices',
      type: 'checkbox',
      defaultValue: false,
      label: { ar: 'تفعيل باقات الخدمات الثابتة والـ Briefs', en: 'Enable Fixed-Price Services & Briefs (B2B)' },
    },
  ],
};
