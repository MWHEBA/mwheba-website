import type { Payload } from 'payload';

export interface TestMerchantProfileOverrides {
  isConfigured?: boolean;
  storeNameAr?: string;
  storeNameEn?: string;
  legalNameAr?: string;
  legalNameEn?: string;
  supportEmail?: string | null;
  enableCustomArtwork?: boolean;
  enableFixedServices?: boolean;
}

/**
 * Enables B2B MerchantProfile feature flags (and optional branding) for tests
 * running against a clean migrated database, returning an async restorer.
 */
export async function configureTestMerchantProfile(
  payload: Payload,
  overrides: TestMerchantProfileOverrides = {}
): Promise<() => Promise<void>> {
  const prev = (await payload.findGlobal({
    slug: 'merchant-profile',
    overrideAccess: true,
  })) as unknown as Record<string, unknown>;

  await payload.updateGlobal({
    slug: 'merchant-profile',
    overrideAccess: true,
    data: {
      isConfigured: overrides.isConfigured ?? true,
      enableCustomArtwork: overrides.enableCustomArtwork ?? true,
      enableFixedServices: overrides.enableFixedServices ?? true,
      ...(overrides.storeNameAr !== undefined ? { storeNameAr: overrides.storeNameAr } : {}),
      ...(overrides.storeNameEn !== undefined ? { storeNameEn: overrides.storeNameEn } : {}),
      ...(overrides.legalNameAr !== undefined ? { legalNameAr: overrides.legalNameAr } : {}),
      ...(overrides.legalNameEn !== undefined ? { legalNameEn: overrides.legalNameEn } : {}),
      ...(overrides.supportEmail !== undefined ? { supportEmail: overrides.supportEmail } : {}),
    },
  });

  return async () => {
    await payload.updateGlobal({
      slug: 'merchant-profile',
      overrideAccess: true,
      data: {
        isConfigured: Boolean(prev?.isConfigured),
        enableCustomArtwork: Boolean(prev?.enableCustomArtwork),
        enableFixedServices: Boolean(prev?.enableFixedServices),
        ...(typeof prev?.storeNameAr === 'string' ? { storeNameAr: prev.storeNameAr } : {}),
        ...(typeof prev?.storeNameEn === 'string' ? { storeNameEn: prev.storeNameEn } : {}),
        ...(typeof prev?.legalNameAr === 'string' ? { legalNameAr: prev.legalNameAr } : {}),
        ...(typeof prev?.legalNameEn === 'string' ? { legalNameEn: prev.legalNameEn } : {}),
        ...(typeof prev?.supportEmail === 'string' || prev?.supportEmail === null ? { supportEmail: prev.supportEmail } : {}),
      },
    });
  };
}
