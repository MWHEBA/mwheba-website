import { buildConfig } from 'payload';
import sharp from 'sharp';
import { postgresAdapter } from '@payloadcms/db-postgres';
import { lexicalEditor } from '@payloadcms/richtext-lexical';
import { ecommercePlugin } from '@payloadcms/plugin-ecommerce';
import { ar } from '@payloadcms/translations/languages/ar';

import { Users } from './modules/identity/collections/Users';
import { SecurityAuditLogs } from './modules/identity/collections/SecurityAuditLogs';
import { addressesCollectionOverride } from './modules/identity/collections/AddressesOverride';
import { MerchantProfile } from './modules/identity/globals/MerchantProfile';
import { hasRole, isStorefrontCustomer } from './modules/identity/access/roles';
import { customerEmailAdapter, customerSiteOrigin } from './modules/identity/services/customerMail';
import { Media } from './modules/customization/collections/Media';
import { ArtworkAssets } from './modules/customization/collections/ArtworkAssets';
import { BankTransfers } from './modules/payments/collections/BankTransfers';
import { PaymentEvents } from './modules/payments/collections/PaymentEvents';
import { PaymentAttempts } from './modules/payments/collections/PaymentAttempts';
import { PaymentCollections } from './modules/payments/collections/PaymentCollections';
import { CourierRemittances } from './modules/payments/collections/CourierRemittances';
import { FulfillmentJobs } from './modules/fulfillment/collections/FulfillmentJobs';
import { ServiceBriefs } from './modules/fulfillment/collections/ServiceBriefs';
import { Categories } from './modules/catalog/collections/Categories';
import { ProductTags } from './modules/catalog/collections/ProductTags';
import { productsCollectionOverride } from './modules/catalog/collections/Products';
import {
  variantOptionsCollectionOverride,
  variantsCollectionOverride,
  variantTypesCollectionOverride,
} from './modules/catalog/collections/Variants';
import { cartItemMatcher, cartsCollectionOverride } from './modules/cart-checkout/collections/CartsOverride';
import { Pages } from './modules/content/collections/Pages';
import { PortfolioProjects } from './modules/content/collections/PortfolioProjects';
import { BlogPosts } from './modules/content/collections/BlogPosts';
import { Inquiries } from './modules/content/collections/Inquiries';
import { RateLimitEvents } from './modules/content/collections/RateLimitEvents';
import { Navigation } from './modules/content/globals/Navigation';
import { InquirySettings } from './modules/content/globals/InquirySettings';
import { CommerceSettings } from './modules/orders/globals/CommerceSettings';
import { ShippingZones } from './modules/orders/collections/ShippingZones';
import { Coupons } from './modules/orders/collections/Coupons';
import { ordersCollectionOverride, transactionsCollectionOverride } from './modules/orders/collections/OrdersOverride';
import { inventoryEndpoints } from './modules/inventory/endpoints/inventory';
import { adminNavBadgesEndpoint } from './modules/admin/endpoints/navBadges';
import { paymobWebhookHandler } from './modules/payments/endpoints/paymobWebhook';
import { signPrivateMedia, downloadPrivateMedia } from './modules/customization/endpoints/privateMedia';

const dbUri = process.env.DATABASE_URI || 'postgres://postgres@127.0.0.1:5432/mwheba_dev';

export function resolvePayloadSecret(): string {
  const secret = process.env.PAYLOAD_SECRET?.trim();
  if (secret && secret.length >= 32) {
    return secret;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'SECURITY_CONFIGURATION_ERROR: PAYLOAD_SECRET (minimum 32 characters) must be configured in production.'
    );
  }
  return secret || 'mwheba-dev-foundation-secret-key-32chars-min';
}

export default buildConfig({
  sharp,
  email: customerEmailAdapter(),
  serverURL: customerSiteOrigin(),
  secret: resolvePayloadSecret(),
  admin: {
    user: Users.slug,
    theme: 'light',
    dateFormat: 'd MMM yyyy, HH:mm',
    avatar: {
      Component: '@/modules/admin/components/AdminAccountAvatar#AdminAccountAvatar',
    },
    meta: {
      titleSuffix: ' — MWHEBA',
      icons: [{ rel: 'icon', type: 'image/png', url: '/icon.png' }],
    },
    components: {
      Nav: '@/modules/admin/components/AdminNav#AdminNav',
      actions: ['@/modules/admin/components/AdminHeaderActions#AdminHeaderActions'],
      graphics: {
        Logo: '@/modules/admin/components/AdminBrandLogo#AdminBrandLogo',
        Icon: '@/modules/admin/components/AdminBrandIcon#AdminBrandIcon',
      },
      beforeLogin: ['@/modules/admin/components/AdminLoginHeader#AdminLoginHeader'],
      afterLogin: ['@/modules/admin/components/AdminLoginFooter#AdminLoginFooter'],
      views: {
        account: {
          Component: '@/modules/admin/views/AccountView#AccountView',
        },
        dashboard: {
          Component: '@/modules/admin/views/DashboardView#DashboardView',
        },
        opsOrders: {
          Component: '@/modules/admin/views/OrdersOpsView#OrdersOpsView',
          path: '/orders',
        },
        opsServiceJobs: {
          Component: '@/modules/admin/views/ServiceJobsOpsView#ServiceJobsOpsView',
          path: '/service-jobs',
        },
        opsFulfillmentJobs: {
          Component: '@/modules/admin/views/PhysicalJobsOpsView#PhysicalJobsOpsView',
          path: '/fulfillment-jobs',
        },
        opsProducts: {
          Component: '@/modules/admin/views/ProductsOpsView#ProductsOpsView',
          path: '/products',
        },
        opsFinance: {
          Component: '@/modules/admin/views/FinanceOpsView#FinanceOpsView',
          path: '/finance',
        },
      },
    },
  },
  endpoints: [
    ...inventoryEndpoints,
    adminNavBadgesEndpoint,
    { path: '/private-media/:id/sign', method: 'post', handler: signPrivateMedia },
    { path: '/private-media/:id/download', method: 'get', handler: downloadPrivateMedia },
    {
      path: '/paymob/webhook',
      method: 'post' as const,
      handler: async (req) => {
        if (process.env.ENABLE_PAYMOB_GATEWAY === 'true') {
          return paymobWebhookHandler(req);
        }
        return Response.json(
          {
            error: 'PAYMOB_DISABLED',
            message:
              'Paymob gateway is disabled. Set ENABLE_PAYMOB_GATEWAY=true and configure PAYMOB_HMAC_SECRET to activate.',
          },
          { status: 404 }
        );
      },
    },
  ],
  collections: [
    Users,
    SecurityAuditLogs,
    Pages,
    PortfolioProjects,
    BlogPosts,
    Inquiries,
    RateLimitEvents,
    Categories,
    ProductTags,
    Media,
    ArtworkAssets,
    BankTransfers,
    PaymentEvents,
    PaymentAttempts,
    PaymentCollections,
    CourierRemittances,
    FulfillmentJobs,
    ServiceBriefs,
    ShippingZones,
    Coupons,
  ],
  i18n: {
    fallbackLanguage: 'ar',
    supportedLanguages: { ar },
  },
  localization: {
    locales: [
      {
        code: 'ar',
        label: 'العربية (Arabic)',
        rtl: true,
      },
      {
        code: 'en',
        label: 'English',
        rtl: false,
      },
    ],
    defaultLocale: 'ar',
    fallback: true,
  },
  editor: lexicalEditor({}),
  globals: [MerchantProfile, Navigation, InquirySettings, CommerceSettings],
  typescript: {
    outputFile: './src/payload-types.ts',
  },
  db: postgresAdapter({
    pool: {
      connectionString: dbUri,
    },
    push: false,
  }),
  plugins: [
    ecommercePlugin({
      customers: {
        slug: Users.slug,
      },
      addresses: {
        addressesCollectionOverride,
      },
      // Stock is maintained by the canonical inventory ledger (D-018).
      inventory: false,
      access: {
        isAdmin: ({ req }: any) => hasRole(req.user, ['super_admin']),
        adminOnlyFieldAccess: ({ req }: any) => hasRole(req.user, ['super_admin']),
        adminOrPublishedStatus: ({ req }: any) => {
          if (hasRole(req.user, ['super_admin', 'catalog_manager', 'marketer'])) return true;
          return { _status: { equals: 'published' } };
        },
        isCustomer: ({ req }) => isStorefrontCustomer(req.user),
        isAuthenticated: ({ req }: any) => Boolean(req.user),
        isDocumentOwner: ({ req }: any) => {
          if (!req.user) return false;
          return { customer: { equals: req.user.id } };
        },
      },
      currencies: {
        defaultCurrency: 'EGP',
        supportedCurrencies: [
          {
            code: 'EGP',
            decimals: 2,
            label: 'Egyptian Pound',
            symbol: 'EGP',
          },
        ],
      },
      products: {
        variants: {
          variantsCollectionOverride,
          variantTypesCollectionOverride,
          variantOptionsCollectionOverride,
        },
        productsCollectionOverride,
      },
      carts: {
        allowGuestCarts: true,
        cartItemMatcher,
        cartsCollectionOverride,
      },
      orders: {
        ordersCollectionOverride,
      },
      transactions: {
        transactionsCollectionOverride,
      },
    }),
  ],
});
