import { APIError, type Access, type CollectionBeforeChangeHook, type CollectionConfig } from 'payload';
import { hasRole } from '@/modules/identity/access/roles';
import { isRetiredCart } from '../services/cartStorage';

export const cartItemMatcher = ({ existingItem, newItem }: any) => {
  return (
    existingItem.product === newItem.product &&
    existingItem.variant === newItem.variant &&
    existingItem.artworkAssetId === newItem.artworkAssetId &&
    existingItem.printingNotes === newItem.printingNotes
  );
};

export const cartsCollectionOverride = ({
  defaultCollection,
}: {
  defaultCollection: CollectionConfig;
}): CollectionConfig => {
  // Storefront writes go through the signed session and locked cart service.
  // Keep native reads and staff administration available.
  const staffCartAccess: Access = ({ req }) => hasRole(req.user, ['super_admin']);
  defaultCollection.labels = {
    singular: { ar: 'سلة تسوق', en: 'Cart' },
    plural: { ar: 'سلال التسوق', en: 'Carts' },
  };
  defaultCollection.admin = {
    ...defaultCollection.admin,
    description: {
      ar: 'سلال التسوق النشطة والمرتبطة بجلسات الشراء (للمشرف العام فقط)',
      en: 'Active and historical checkout cart sessions (Super Admin only).',
    },
    hidden: ({ user }) => !hasRole(user, ['super_admin']),
  };
  defaultCollection.access = {
    ...defaultCollection.access,
    create: staffCartAccess,
    update: staffCartAccess,
    delete: staffCartAccess,
  };
  defaultCollection.endpoints = [];
  defaultCollection.hooks = {
    ...defaultCollection.hooks,
    beforeChange: [
      ({ originalDoc }) => {
        if (originalDoc && isRetiredCart(originalDoc)) {
          throw new APIError('CART_NOT_ACTIVE', 409, undefined, true);
        }
      },
      ...(defaultCollection.hooks?.beforeChange ?? []).map<CollectionBeforeChangeHook>((hook) => (args) =>
        args.req.context?.preserveCartSubtotal ? args.data : hook(args)
      ),
    ],
  };
  const itemsField = defaultCollection.fields.find((f: any) => f.name === 'items');
  if (itemsField && 'fields' in itemsField && Array.isArray(itemsField.fields)) {
    itemsField.fields.push(
      {
        name: 'artworkAssetId',
        type: 'text',
        admin: { description: 'Attached customer vector logo / artwork reference' },
      },
      {
        name: 'printingNotes',
        type: 'textarea',
        admin: { description: 'Specific customization notes for this line' },
      },
      {
        name: 'customizationFee',
        type: 'number',
        defaultValue: 0,
        admin: { description: 'Itemized separate printing fee for this line' },
      }
    );
  }
  defaultCollection.fields.push({
    name: 'appliedOperations',
    type: 'json',
    defaultValue: [],
    access: { create: () => false, update: () => false },
    admin: {
      readOnly: true,
      description: 'Independent idempotency operation keys applied to this cart',
    },
  });
  return defaultCollection;
};
