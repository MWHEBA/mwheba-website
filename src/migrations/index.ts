import * as migration_20261103_013744_baseline_foundation from './20261103_013744_baseline_foundation';
import * as migration_20261103_013844_add_categories from './20261103_013844_add_categories';
import * as migration_20261103_035158_add_localized_pages_and_blocks from './20261103_035158_add_localized_pages_and_blocks';
import * as migration_20261103_042157_add_navigation_global from './20261103_042157_add_navigation_global';
import * as migration_20261103_044622_add_portfolio_projects from './20261103_044622_add_portfolio_projects';
import * as migration_20261103_095701_add_blog_posts from './20261103_095701_add_blog_posts';
import * as migration_20261103_122500_add_inquiries_and_settings from './20261103_122500_add_inquiries_and_settings';
import * as migration_20261103_140000_extend_products_b2b from './20261103_140000_extend_products_b2b';
import * as migration_20261103_160000_add_cart_idempotency from './20261103_160000_add_cart_idempotency';
import * as migration_20261103_170000_preserve_guest_secrets_and_schema from './20261103_170000_preserve_guest_secrets_and_schema';
import * as migration_20261104_080000_add_artwork_assets_b2b from './20261104_080000_add_artwork_assets_b2b';
import * as migration_20261104_083000_update_artwork_scan_status_default from './20261104_083000_update_artwork_scan_status_default';
import * as migration_20261104_090000_add_order_snapshots_b2b from './20261104_090000_add_order_snapshots_b2b';
import * as migration_20261104_100000_add_order_cart_link_and_idempotency from './20261104_100000_add_order_cart_link_and_idempotency';
import * as migration_20261104_110000_b2b05_fulfillment_jobs_and_briefs from './20261104_110000_b2b05_fulfillment_jobs_and_briefs';
import * as migration_20261104_120000_b2b05_creative_role_and_unique_brief from './20261104_120000_b2b05_creative_role_and_unique_brief';
import * as migration_20261104_130000_b2b06_commerce_settings_and_policy from './20261104_130000_b2b06_commerce_settings_and_policy';
import * as migration_20261104_140000_pay03_bank_transfer_settings from './20261104_140000_pay03_bank_transfer_settings';
import * as migration_20261104_150000_pay05_financial_ledger_and_tax from './20261104_150000_pay05_financial_ledger_and_tax';
import * as migration_20261104_210000_mig01_content_provenance_and_approval from './20261104_210000_mig01_content_provenance_and_approval';
import * as migration_20261125_080000_catalog_taxonomy from './20261125_080000_catalog_taxonomy';
import * as migration_20261125_090000_catalog_products from './20261125_090000_catalog_products';
import * as migration_20261125_100000_customer_default_address from './20261125_100000_customer_default_address';
import * as migration_20261125_110000_pilot_fulfillment from './20261125_110000_pilot_fulfillment';
import * as migration_20261126_090000_store_inventory from './20261126_090000_store_inventory';
import * as migration_20261130_180457_add_security_audit_logs from './20261130_180457_add_security_audit_logs';
import * as migration_20261130_214500_order_notification_outbox from './20261130_214500_order_notification_outbox';
import * as migration_20261130_220000_merchant_profile from './20261130_220000_merchant_profile';
import * as migration_20261130_223000_p1_shipping_coupons from './20261130_223000_p1_shipping_coupons';
import * as migration_20261201_010000_p1_admin_collections_and_coupon_rules from './20261201_010000_p1_admin_collections_and_coupon_rules';
import * as migration_20261206_051000_users_login_with_username from './20261206_051000_users_login_with_username';

export const migrations = [
  {
    up: migration_20261103_013744_baseline_foundation.up,
    down: migration_20261103_013744_baseline_foundation.down,
    name: '20261103_013744_baseline_foundation',
  },
  {
    up: migration_20261103_013844_add_categories.up,
    down: migration_20261103_013844_add_categories.down,
    name: '20261103_013844_add_categories',
  },
  {
    up: migration_20261103_035158_add_localized_pages_and_blocks.up,
    down: migration_20261103_035158_add_localized_pages_and_blocks.down,
    name: '20261103_035158_add_localized_pages_and_blocks',
  },
  {
    up: migration_20261103_042157_add_navigation_global.up,
    down: migration_20261103_042157_add_navigation_global.down,
    name: '20261103_042157_add_navigation_global',
  },
  {
    up: migration_20261103_044622_add_portfolio_projects.up,
    down: migration_20261103_044622_add_portfolio_projects.down,
    name: '20261103_044622_add_portfolio_projects',
  },
  {
    up: migration_20261103_095701_add_blog_posts.up,
    down: migration_20261103_095701_add_blog_posts.down,
    name: '20261103_095701_add_blog_posts',
  },
  {
    up: migration_20261103_122500_add_inquiries_and_settings.up,
    down: migration_20261103_122500_add_inquiries_and_settings.down,
    name: '20261103_122500_add_inquiries_and_settings',
  },
  {
    up: migration_20261103_140000_extend_products_b2b.up,
    down: migration_20261103_140000_extend_products_b2b.down,
    name: '20261103_140000_extend_products_b2b',
  },
  {
    up: migration_20261103_160000_add_cart_idempotency.up,
    down: migration_20261103_160000_add_cart_idempotency.down,
    name: '20261103_160000_add_cart_idempotency',
  },
  {
    up: migration_20261103_170000_preserve_guest_secrets_and_schema.up,
    down: migration_20261103_170000_preserve_guest_secrets_and_schema.down,
    name: '20261103_170000_preserve_guest_secrets_and_schema',
  },
  {
    up: migration_20261104_080000_add_artwork_assets_b2b.up,
    down: migration_20261104_080000_add_artwork_assets_b2b.down,
    name: '20261104_080000_add_artwork_assets_b2b',
  },
  {
    up: migration_20261104_083000_update_artwork_scan_status_default.up,
    down: migration_20261104_083000_update_artwork_scan_status_default.down,
    name: '20261104_083000_update_artwork_scan_status_default',
  },
  {
    up: migration_20261104_090000_add_order_snapshots_b2b.up,
    down: migration_20261104_090000_add_order_snapshots_b2b.down,
    name: '20261104_090000_add_order_snapshots_b2b',
  },
  {
    up: migration_20261104_100000_add_order_cart_link_and_idempotency.up,
    down: migration_20261104_100000_add_order_cart_link_and_idempotency.down,
    name: '20261104_100000_add_order_cart_link_and_idempotency',
  },
  {
    up: migration_20261104_110000_b2b05_fulfillment_jobs_and_briefs.up,
    down: migration_20261104_110000_b2b05_fulfillment_jobs_and_briefs.down,
    name: '20261104_110000_b2b05_fulfillment_jobs_and_briefs',
  },
  {
    up: migration_20261104_120000_b2b05_creative_role_and_unique_brief.up,
    down: migration_20261104_120000_b2b05_creative_role_and_unique_brief.down,
    name: '20261104_120000_b2b05_creative_role_and_unique_brief',
  },
  {
    up: migration_20261104_130000_b2b06_commerce_settings_and_policy.up,
    down: migration_20261104_130000_b2b06_commerce_settings_and_policy.down,
    name: '20261104_130000_b2b06_commerce_settings_and_policy',
  },
  {
    up: migration_20261104_140000_pay03_bank_transfer_settings.up,
    down: migration_20261104_140000_pay03_bank_transfer_settings.down,
    name: '20261104_140000_pay03_bank_transfer_settings',
  },
  {
    up: migration_20261104_150000_pay05_financial_ledger_and_tax.up,
    down: migration_20261104_150000_pay05_financial_ledger_and_tax.down,
    name: '20261104_150000_pay05_financial_ledger_and_tax',
  },
  {
    up: migration_20261104_210000_mig01_content_provenance_and_approval.up,
    down: migration_20261104_210000_mig01_content_provenance_and_approval.down,
    name: '20261104_210000_mig01_content_provenance_and_approval',
  },
  {
    up: migration_20261125_080000_catalog_taxonomy.up,
    down: migration_20261125_080000_catalog_taxonomy.down,
    name: '20261125_080000_catalog_taxonomy',
  },
  {
    up: migration_20261125_090000_catalog_products.up,
    down: migration_20261125_090000_catalog_products.down,
    name: '20261125_090000_catalog_products',
  },
  {
    up: migration_20261125_100000_customer_default_address.up,
    down: migration_20261125_100000_customer_default_address.down,
    name: '20261125_100000_customer_default_address',
  },
  {
    up: migration_20261125_110000_pilot_fulfillment.up,
    down: migration_20261125_110000_pilot_fulfillment.down,
    name: '20261125_110000_pilot_fulfillment',
  },
  {
    up: migration_20261126_090000_store_inventory.up,
    down: migration_20261126_090000_store_inventory.down,
    name: '20261126_090000_store_inventory',
  },
  {
    up: migration_20261130_180457_add_security_audit_logs.up,
    down: migration_20261130_180457_add_security_audit_logs.down,
    name: '20261130_180457_add_security_audit_logs'
  },
  {
    up: migration_20261130_214500_order_notification_outbox.up,
    down: migration_20261130_214500_order_notification_outbox.down,
    name: '20261130_214500_order_notification_outbox',
  },
  {
    up: migration_20261130_220000_merchant_profile.up,
    down: migration_20261130_220000_merchant_profile.down,
    name: '20261130_220000_merchant_profile',
  },
  {
    up: migration_20261130_223000_p1_shipping_coupons.up,
    down: migration_20261130_223000_p1_shipping_coupons.down,
    name: '20261130_223000_p1_shipping_coupons',
  },
  {
    up: migration_20261201_010000_p1_admin_collections_and_coupon_rules.up,
    down: migration_20261201_010000_p1_admin_collections_and_coupon_rules.down,
    name: '20261201_010000_p1_admin_collections_and_coupon_rules',
  },
  {
    up: migration_20261206_051000_users_login_with_username.up,
    down: migration_20261206_051000_users_login_with_username.down,
    name: '20261206_051000_users_login_with_username',
  },
];
