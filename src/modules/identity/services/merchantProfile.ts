import { getPayload, type Payload } from 'payload';
import configPromise from '@/payload.config';

export interface PublicMerchantProfile {
  isConfigured: boolean;
  storeNameAr: string;
  storeNameEn: string;
  legalNameAr: string;
  legalNameEn: string;
  taglineAr: string;
  taglineEn: string;
  descriptionAr: string;
  descriptionEn: string;
  logoUrl: string | null;
  faviconUrl: string | null;
  brandPrimary: string | null;
  brandPrimaryDark: string | null;
  brandPrimaryLight: string | null;
  brandAccent: string | null;
  supportEmail: string | null;
  supportPhone: string | null;
  whatsappNumber: string | null;
  addressAr: string | null;
  addressEn: string | null;
  enableCustomArtwork: boolean;
  enableFixedServices: boolean;
}

const NEUTRAL_DEFAULT_PROFILE: PublicMerchantProfile = {
  isConfigured: false,
  storeNameAr: 'المتجر الإلكتروني',
  storeNameEn: 'Online Store',
  legalNameAr: 'المتجر الإلكتروني',
  legalNameEn: 'Online Store',
  taglineAr: 'متجر إلكتروني متكامل',
  taglineEn: 'Modern Online Storefront',
  descriptionAr: 'متجر إلكتروني متكامل للمنتجات والخدمات.',
  descriptionEn: 'Modern online storefront for products and services.',
  logoUrl: null,
  faviconUrl: null,
  brandPrimary: null,
  brandPrimaryDark: null,
  brandPrimaryLight: null,
  brandAccent: null,
  supportEmail: null,
  supportPhone: null,
  whatsappNumber: null,
  addressAr: null,
  addressEn: null,
  enableCustomArtwork: false,
  enableFixedServices: false,
};

function extractMediaUrl(media: unknown): string | null {
  if (media && typeof media === 'object' && 'url' in media && typeof (media as { url?: unknown }).url === 'string') {
    return (media as { url: string }).url;
  }
  return null;
}

/**
 * Single server accessor for the public MerchantProfile projection (B02, B07).
 * Falls back to neutral non-MWHEBA labels when unconfigured.
 */
export async function getMerchantProfile(payloadArg?: Payload): Promise<PublicMerchantProfile> {
  try {
    const payload = payloadArg ?? (await getPayload({ config: configPromise }));
    const raw = (await payload.findGlobal({
      slug: 'merchant-profile' as never,
      depth: 1,
    })) as Record<string, unknown> | null;

    if (!raw) return NEUTRAL_DEFAULT_PROFILE;

    return {
      isConfigured: Boolean(raw.isConfigured),
      storeNameAr: typeof raw.storeNameAr === 'string' && raw.storeNameAr.trim() ? raw.storeNameAr.trim() : NEUTRAL_DEFAULT_PROFILE.storeNameAr,
      storeNameEn: typeof raw.storeNameEn === 'string' && raw.storeNameEn.trim() ? raw.storeNameEn.trim() : NEUTRAL_DEFAULT_PROFILE.storeNameEn,
      legalNameAr: typeof raw.legalNameAr === 'string' && raw.legalNameAr.trim() ? raw.legalNameAr.trim() : (typeof raw.storeNameAr === 'string' && raw.storeNameAr.trim() ? raw.storeNameAr.trim() : NEUTRAL_DEFAULT_PROFILE.legalNameAr),
      legalNameEn: typeof raw.legalNameEn === 'string' && raw.legalNameEn.trim() ? raw.legalNameEn.trim() : (typeof raw.storeNameEn === 'string' && raw.storeNameEn.trim() ? raw.storeNameEn.trim() : NEUTRAL_DEFAULT_PROFILE.legalNameEn),
      taglineAr: typeof raw.taglineAr === 'string' && raw.taglineAr.trim() ? raw.taglineAr.trim() : NEUTRAL_DEFAULT_PROFILE.taglineAr,
      taglineEn: typeof raw.taglineEn === 'string' && raw.taglineEn.trim() ? raw.taglineEn.trim() : NEUTRAL_DEFAULT_PROFILE.taglineEn,
      descriptionAr: typeof raw.descriptionAr === 'string' && raw.descriptionAr.trim() ? raw.descriptionAr.trim() : NEUTRAL_DEFAULT_PROFILE.descriptionAr,
      descriptionEn: typeof raw.descriptionEn === 'string' && raw.descriptionEn.trim() ? raw.descriptionEn.trim() : NEUTRAL_DEFAULT_PROFILE.descriptionEn,
      logoUrl: extractMediaUrl(raw.logo),
      faviconUrl: extractMediaUrl(raw.favicon),
      brandPrimary: typeof raw.brandPrimary === 'string' && raw.brandPrimary.trim() ? raw.brandPrimary.trim() : null,
      brandPrimaryDark: typeof raw.brandPrimaryDark === 'string' && raw.brandPrimaryDark.trim() ? raw.brandPrimaryDark.trim() : null,
      brandPrimaryLight: typeof raw.brandPrimaryLight === 'string' && raw.brandPrimaryLight.trim() ? raw.brandPrimaryLight.trim() : null,
      brandAccent: typeof raw.brandAccent === 'string' && raw.brandAccent.trim() ? raw.brandAccent.trim() : null,
      supportEmail: typeof raw.supportEmail === 'string' && raw.supportEmail.trim() ? raw.supportEmail.trim() : null,
      supportPhone: typeof raw.supportPhone === 'string' && raw.supportPhone.trim() ? raw.supportPhone.trim() : null,
      whatsappNumber: typeof raw.whatsappNumber === 'string' && raw.whatsappNumber.trim() ? raw.whatsappNumber.trim() : null,
      addressAr: typeof raw.addressAr === 'string' && raw.addressAr.trim() ? raw.addressAr.trim() : null,
      addressEn: typeof raw.addressEn === 'string' && raw.addressEn.trim() ? raw.addressEn.trim() : null,
      enableCustomArtwork: Boolean(raw.enableCustomArtwork),
      enableFixedServices: Boolean(raw.enableFixedServices),
    };
  } catch {
    return NEUTRAL_DEFAULT_PROFILE;
  }
}
