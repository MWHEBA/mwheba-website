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
