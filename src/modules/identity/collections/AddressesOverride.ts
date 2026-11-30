import type { CollectionConfig } from 'payload';
import { hasRole, isStorefrontCustomer } from '../access/roles';

export const addressesCollectionOverride = ({
  defaultCollection,
}: {
  defaultCollection: CollectionConfig;
}): CollectionConfig => ({
  ...defaultCollection,
  fields: defaultCollection.fields.map((field) =>
    field.type === 'select' && field.name === 'country'
      ? { ...field, options: [...field.options, { label: 'Egypt', value: 'EG' }] }
      : field
  ),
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
