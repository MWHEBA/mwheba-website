import type { CollectionConfig } from 'payload';
import { hasRole, isStorefrontCustomer } from '../access/roles';

const arRegionNames =
  typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function'
    ? new Intl.DisplayNames(['ar'], { type: 'region' })
    : null;

function localizeCountryOptionLabel(code: string, fallback: string): { ar: string; en: string } {
  if (arRegionNames) {
    try {
      const translated = arRegionNames.of(code.toUpperCase());
      if (translated && translated.trim().length > 0) {
        return { ar: translated, en: fallback };
      }
    } catch {
      // Fallback for non-ISO codes
    }
  }
  return { ar: fallback, en: fallback };
}

export const addressesCollectionOverride = ({
  defaultCollection,
}: {
  defaultCollection: CollectionConfig;
}): CollectionConfig => ({
  ...defaultCollection,
  labels: {
    singular: { ar: 'عنوان', en: 'Address' },
    plural: { ar: 'عناوين العملاء', en: 'Addresses' },
  },
  admin: {
    ...defaultCollection.admin,
    description: {
      ar: 'عناوين الشحن المسجلة لحسابات العملاء',
      en: 'Saved customer shipping addresses.',
    },
  },
  fields: defaultCollection.fields.map((field) => {
    if (field.type === 'select' && field.name === 'country') {
      const mergedOptions = [...field.options, { label: 'Egypt', value: 'EG' }];
      return {
        ...field,
        options: mergedOptions.map((opt) => {
          if (typeof opt === 'string') {
            return { label: localizeCountryOptionLabel(opt, opt), value: opt };
          }
          const enLabel = typeof opt.label === 'string' ? opt.label : opt.value;
          return {
            ...opt,
            label:
              typeof opt.label === 'object' || typeof opt.label === 'function'
                ? opt.label
                : localizeCountryOptionLabel(opt.value, enLabel),
          };
        }),
      };
    }
    return field;
  }),
  access: {
    ...defaultCollection.access,
    create: ({ req }) => hasRole(req.user, ['super_admin']) || isStorefrontCustomer(req.user),
  },
  hooks: {
    ...defaultCollection.hooks,
    beforeChange: [
      ...(defaultCollection.hooks?.beforeChange ?? []),
      ({ data, operation, originalDoc }) => {
        // An existing address can be edited or deleted, but never reassigned to
        // another account, which could invalidate a customer's default address.
        if (operation === 'update') data.customer = originalDoc.customer;
        return data;
      },
    ],
  },
});
