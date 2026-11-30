# Store configuration and client onboarding

## Shared objective

Build a reusable storefront template on Next.js, Payload CMS and PostgreSQL that merchants can operate from Payload Admin. Copy the template into a separate repository for each client and deploy that copy with its own business data, storage and secrets. Deliver a reliable cash-on-delivery purchase flow first. The full commercial release also includes online payments, configurable shipping zones and rates, and coupons.

## Scope and dependencies

This P0 module packages the template and documents how each new client gets an independent repository and deployment. The merchant can update normal store details from Payload Admin. Follow the [delivery plan](README.md), and consume the checkout settings contracts from [shipping](shipping.md), [cash on delivery](cash-on-delivery.md) and [online payments](online-payments.md) as each capability ships.

Some MWHEBA settings already exist in `CommerceSettings`, `InquirySettings` and the environment. Layout branding, contact channels, SEO and seeded users also have hardcoded values. Audit route-specific marketing content, sample data and redirects as well as the obvious logo and name. [Commerce settings](../../src/modules/orders/globals/CommerceSettings.ts) · [Inquiry settings](../../src/modules/content/globals/InquirySettings.ts) · [Header](../../src/shared/ui/layout/Header.tsx) · [Footer](../../src/shared/ui/layout/Footer.tsx) · [SEO](../../src/shared/lib/seo.ts) · [Schema](../../src/shared/lib/schemaGenerator.ts) · [Seed](../../src/scripts/seed.ts)

## Configuration boundaries

| Owner | Data | Storage and access |
| --- | --- | --- |
| Merchant administrator | Localized display and organization names, logos and favicon, brand tokens, contact information and social links, supported locales, return and privacy pages, navigation and configurable storefront content | Payload globals, media and content collections. Validated writes limited by role. Expose a safe public projection. |
| Merchant operations and finance | Supported sales modes, approved currency and pricing settings, delivery or pickup, COD availability, finance and notification routing, approved customer-visible payment information and feature options | Reuse domain settings, with role-specific access. Order-affecting changes apply to fresh quotes and preserve historical order snapshots. |
| Deployment operator | Trusted public origin, runtime database identity, upload and backup locations, signing secrets, email transport credentials and per-merchant payment-provider secrets | Deployment configuration. Keep private values out of public environment variables, storefront data, CMS exports and logs. |

Keep one authoritative source per setting. Use the approved deployment origin for canonical links and server-generated callbacks. If both a merchant-facing domain field and the deployment origin are needed, validate their relationship at activation. Never use a request-provided host as the authority for email, checkout and provider callback URLs.

## Implementation sequence

1. Inventory merchant-specific hardcoding. Search for MWHEBA names, logos, addresses, phone and WhatsApp links, mail recipients, SEO titles, JSON-LD, defaults and redirect destinations. Include homepage and service copy, emails, favicon, policy links, store placeholders and demo accounts.
2. Add a typed merchant-profile Payload Global for public identity and presentation. Reuse current Navigation, InquirySettings and CommerceSettings for domain-owned fields. Define owner and finance permissions and a public read projection. Add an additive migration and backfill MWHEBA values only for its deployment.
3. Read the profile through one server accessor. Reuse it across public layout, metadata, sitemap, structured data, storefront labels and notifications. Use validated brand tokens through existing CSS variables. Keep a single shared `[locale]/layout.tsx` for `html`, `body`, `Cairo` font, `CartProvider` and `core.css`, while isolating nested `(portal)` dashboards (`/account/*`, `/finance/*`, `/checkout`) from swappable `(storefront)` theme layouts (`src/themes/active.ts` -> `src/themes/<theme-id>/`). Use cache boundaries safe for the current deployment and invalidate changed content by its documented mode.
4. Move production requirements into deployment configuration checks. Verify explicit database URL, signing secrets, trusted public origin and private storage. Use a separate credential set and storage root for each deployment. Keep payment, coupon and shipping options unavailable until the merchant supplies their required configuration. Require an approved delivery or pickup option and COD configuration for the pilot.
5. Define a repeatable template copy procedure. Create a new independent repository from a reviewed template version and record its source version. Supply deployment-specific configuration, apply migrations and run a safe bootstrap for the authorized owner, approved merchant profile and catalog. Keep client data, live credentials and test accounts outside the copied template. Record settings outstanding for activation.
6. Document operator inputs, the independent release procedure for each client repository, and how to apply selected template fixes in a reviewed client update. Document migration, backup and restore for one client's database and private files. Verify setup on the target host using the first client's isolated staging deployment. Use a preview or maintenance state until setup validates.
7. Require real notification transport for flows that depend on delivery, including password recovery. Wire per-deployment transport and run staging confirmation and retry checks with test recipients. Preserve pending and failed work for operations follow-up. [Operations manual](../../docs/ops/OPERATIONS_MANUAL.md)

## Storefront theming, CSS isolation and purge rules

- **Fixed portal vs. swappable storefront:** Keep `/admin`, `/account/*`, `/finance/*` and `/checkout` in fixed platform shells (`(payload)` and `(portal)` scoped under `.portal-scope`) with `src/styles/portal.css`. Isolate client-facing marketing and catalog presentation in `(storefront)` behind a single typed code gateway (`src/themes/active.ts` -> `src/themes/<theme-id>/`, starting with `src/themes/mwheba/`) so switching themes is a one-line change with zero runtime DB switching or dead-theme CSS bundling.
- **No CSS leakage across navigation:** Because Next.js App Router retains loaded stylesheets across soft route transitions, theme stylesheets must never define unscoped global tag selectors (`a`, `button`, `h1`, `.card`) or global `body`/`html` overrides; scope all rules under `.theme-<id>` or use CSS Modules, expose only validated semantic brand tokens at root scope, and verify bidirectional `storefront -> checkout/account -> storefront` navigation plus `/admin` CSS isolation.
- **Zero cross-theme imports & typed commerce contract:** Map every retained URL (`/[locale]`, `/store`, `/store/[slug]`, `/blog`, `/blog/[slug]`, `/about`, `/contact`, `/[...slug]`) to a server loader and named theme view, expose a typed client commerce contract (`useCart`, `AddToCartControl`, `VariantSelector`) in `src/shared/ui/commerce/` so alternate themes never import server modules or another theme, and promote shared UI into `src/shared/ui/`.
- **Schema-safe, dependency-safe purge when cloning for a client:** On a disposable client copy only, remove unused `src/themes/*` folders and `src/shared/ui/studio/`, MWHEBA agency routes (`/services`, `/portfolio`, `/design-system` + coupled postbuild assertions), `src/shared/data/agencyData.ts` (replacing `[locale]/about/page.tsx` with DB-driven content), `src/scripts/migration/data/legacy*.ts` (with `importPosts.ts`/legacy fixtures), `docs/audit/*` (with legacy redirect CSV tests), `public/brand/*`, `public/clients/*`, static MWHEBA app icons (`src/app/icon.png`, `src/app/apple-icon.png`, `public/favicon.ico`), demo seeds, navigation fallbacks, `src/config/redirects.json` (reset to `[]`), and both static/dynamic agency URLs in `src/app/sitemap.ts`. Preserve core PostgreSQL collections and migrations and enforce B2B flags (`enableCustomArtwork`, `enableFixedServices`) across catalog, cart, quote, order commit, purpose-gated `upload-artwork/route.ts` (`artwork` vs. `service_brief`), and brief entry points so new disabled-flag work is rejected without breaking enabled service-brief attachments or previously accepted orders.
- **Tenant-safe inquiry, email & origin defaults:** Add a forward migration/bootstrap so new tenants start with safely unconfigured `InquirySettings` (zero MWHEBA sales recipient fallback) and fail closed on live dispatch without an authorized recipient. Unify one validated deployment origin across `src/shared/lib/seo.ts` and `customerMail.ts`, and render merchant labels in shared email templates and portal metadata from `MerchantProfile`.
- **Named re-exports in `src/themes/active.ts`:** Export theme views as named re-exports (not a single monolithic object) and verify emitted route chunks via fresh `npm run build` -> `npm run test:postbuild` checks.
- **Clean Payload Admin UX for merchants:** Hide internal technical collections (`rate-limit-events`, `payment-events`, `payment-attempts`, `carts`, `security-audit-logs`) from non-`super_admin` staff via `admin.hidden`, organize visible collections into clear operational groups, and test collection `access` rules independently of UI visibility.
- **Explicit v1 Egypt/EGP boundary & fail-loud off-site backups:** Document that v1 targets `EG` / `EGP` / `ar`+`en` (until hardcoded `EG`/`EGP` references are abstracted), align `backup.sh` and `restore.sh` media roots with `PRIVATE_UPLOAD_DIR`, emit a paired manifest (`backupId`, `merchantId`), and before dropping or replacing any target database/storage verify existence, readability, decryption keys, checksums, **pair cohesion (`backupId` + `merchantId`)**, and an **actual isolated restore & full extraction** (`pg_restore --exit-on-error` into an isolated temporary DB + full storage extraction into an isolated temp directory). Remove `|| true` error suppression from `pg_restore` and pre-restore dumps, and require off-site replication of encrypted backups with off-host key storage in production.
- **Thin `payload.config.ts`:** Extract inline hooks and collection overrides from `src/payload.config.ts` in focused, behavior-preserving tickets before provisioning the first client copy.

## How to verify

Run from the repository root using the disposable database and test storage described in the [delivery plan](README.md).

```sh
npm run typecheck
npx vitest run --fileParallelism=false tests/foundation.test.ts tests/rbac.test.ts tests/cmsSeoAndSitemaps.test.ts tests/mig04TechnicalSeo.test.ts tests/marketingLayout.test.tsx tests/emailTemplates.test.ts
npm run build
npm run test:postbuild
```

Add automated coverage and a repeatable HTTP or owner-led acceptance check for the following cases.

| Acceptance case | Expected result |
| --- | --- |
| Provision the first client copy from a reviewed template version | Its independent repository records the template version. Its staging deployment uses the intended profile, site origin, staff, catalog and settings. Re-running bootstrap preserves existing merchant data and owner identity. |
| Change merchant profile | Payload edits appear in the header, footer, contact details, metadata and messages. |
| Switch enabled locale | The public pages expose supported localized names, metadata and directions, with predictable fallback for optional values. |
| Missing required production configuration | Startup or launch validation fails clearly. Public responses, logs and exports expose no secrets. |
| Deployment isolation | The staging deployment uses its own database, credentials, private storage and backup destination. Use synthetic fixtures to verify it rejects sessions and signed asset links created with a different signing configuration, and order references outside its data. |
| Resume or restore one client | Snapshot and files restore consistently in its approved staging target. |
| Existing MWHEBA profile | Upgrading maintains approved MWHEBA branding, content and storefront URLs. A bootstrap test with a synthetic merchant profile verifies that a new brand exposes its own data and does not inherit demo accounts. |
| Storefront/portal isolation and clean client purge | Navigating between `(storefront)` and `(portal)` preserves `CartProvider` and applies no theme CSS leakage to `/account/*`, `/finance/*` or `/checkout`. Removing unused themes and MWHEBA agency routes/assets leaves `typecheck`, `npm test`, `npm run build` and `test:postbuild` green. |

## Definition of done

- An authorized owner can provision, brand and operate a storefront using documented inputs and Payload settings.
- The first client copy runs in its own isolated staging deployment. Its owner can update the merchant profile and run a test order.
- The operator can reproduce setup, verify database and file backup/restore, and activate only the client's approved features.
- Existing MWHEBA data has a reviewed migration path. Required production fields and test coverage are documented in the implementation handoff.
