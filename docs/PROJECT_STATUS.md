# MWHEBA 2.0 | Master Project Status, Architecture & Handover Ledger

> **Document Status:** Authoritative Master Reference  
> **Last Updated:** 2026-11-30  
> **Current Engine:** Next.js `16.4.5` (App Router + Turbopack) / Payload CMS `3.91.0` / PostgreSQL 13/16+  
> **Verified Local Runtime:** Node.js `v22.x` on Windows 10 x64  
> **Migrations:** 30 / 30 Applied Cleanly (`src/migrations/`)  
> **Type Safety:** Strict TypeScript (`npx tsc --noEmit` exited `0`)  
> **Production Build:** 69 Static & Dynamic Routes Generated Cleanly (`npm run build`)  

---

## 1. Executive Summary

MWHEBA 2.0 is a bilingual (Arabic RTL / English LTR) corporate agency platform and B2B/reusable commerce template built on Next.js 16, Payload CMS 3.91, and PostgreSQL. It supports physical merchandise (configurable MOQ, mixed-variant aggregation, line-item artwork uploads, separate printing fees, and SKU-level inventory), fixed-price digital services, Cash on Delivery (COD) with courier remittance, manual bank transfer verification, merchant-managed shipping zones and coupons, and Paymob online payment initiation/webhook reconciliation.

All local P0, P1, and Step 4 modularization work is implemented and verified locally against a clean disposable PostgreSQL database.

---

## 2. Phase & Commerce Platform Completion Status

```
[Phase 0–8: Core Agency, B2B Commerce & Hardening] ──► COMPLETE LOCALLY
[Phase 10: Marketing & Parity Revamp]              ──► COMPLETE LOCALLY
[Commerce Step 1: Baseline Blockers & Outbox]      ──► COMPLETE LOCALLY
[Commerce Step 2: MerchantProfile & Isolation]     ──► COMPLETE LOCALLY
[Commerce Step 3 / P1: Shipping, Coupons, Paymob]  ──► COMPLETE LOCALLY
[Commerce Step 4: Portal/Theme Split & Config]     ──► COMPLETE LOCALLY
```

### Detailed Module & Step Breakdown:

| Track / Step | Description | Key Deliverables & Evidence | Local Status |
|---|---|---|---|
| **P0 Catalog, Cart & Inventory** | Published products/variants, taxonomy, persistent cart, SKU-level transactional inventory. | `Products`, `Variants`, `Categories`, `ProductTags`, `inventoryService.ts`, `InventoryControls` (`tests/b2b*.test.ts`, `tests/inventoryOrders.test.ts`). | **COMPLETED** |
| **P0 Checkout, COD & Bank Transfer** | Server-authoritative quotes, COD eligibility/collection/remittance, bank transfer review, financial ledger. | `checkoutQuote.ts`, `orderService.ts`, `codSettlementService.ts`, `bankTransferService.ts` (`tests/pay*.test.ts`). | **COMPLETED** |
| **Step 1: Pre-Staging Blockers** | Seed variant fix, crash-safe order-confirmation outbox with DB leases & batch runner, robots/sitemap hardening, fail-loud `backup.sh`/`restore.sh`. | `seed.ts`, `orderNotificationOutbox.ts`, `/api/orders/notifications`, `robots.ts`, `restore.sh` (`tests/orderNotificationOutbox.test.ts`). | **COMPLETED** |
| **Step 2: MerchantProfile & Tenant Isolation** | `MerchantProfile` global, unified `deploymentOrigin`, tenant-safe inquiry defaults, B2B flag lifecycle gating, `admin.hidden` on internal collections, neutral schema/email/SEO projections. | `MerchantProfile.ts`, `merchantProfile.ts`, `deploymentOrigin.ts`, `schemaGenerator.ts`, `emailTemplates.ts` (`tests/merchantProfileStep2.test.ts`). | **COMPLETED** |
| **Step 3 / P1: Commercial Capabilities** | Payload Admin `ShippingZones` & `Coupons` collections, per-customer/product/category coupon rules & line allocations, automatic coupon release on cancellation, Paymob initiation/webhook/expiry reconciliation. | `ShippingZones.ts`, `Coupons.ts`, `shippingZones.ts`, `couponEngine.ts`, `orderLifecycle.ts`, `paymobInitiation.ts`, `paymobEngine.ts` (`tests/p1CommerceCapabilities.test.ts`). | **COMPLETED** |
| **Step 4: Modular Config & Theme Boundary** | Thin `src/payload.config.ts` (188 lines), `(portal)` vs `(storefront)` route groups, CSS split (`core.css`, `portal.css`, `.theme-mwheba`-scoped `theme.css`), named gateway `src/themes/active.ts`, 8 extracted storefront views. | `AddressesOverride.ts`, `CartsOverride.ts`, `OrdersOverride.ts`, `src/themes/mwheba/views/*` (`tests/step4ThemeAndConfigBoundary.test.ts`, `tests/bilingualLayout.postbuild.test.ts`). | **COMPLETED** |

---

## 3. Workspace Documentation Inventory

### 3.1 Architectural Contracts & Specifications (`docs/specs/`)
- [`docs/specs/PROJECT_SPEC.md`](file:///c:/Users/UTD/Desktop/MWHEBA%20Agency/docs/specs/PROJECT_SPEC.md): Core functional specification and business requirements.
- [`docs/specs/ARCHITECTURE.md`](file:///c:/Users/UTD/Desktop/MWHEBA%20Agency/docs/specs/ARCHITECTURE.md): System architecture, monolith boundaries, and security model.
- [`docs/specs/DATA_MODEL.md`](file:///c:/Users/UTD/Desktop/MWHEBA%20Agency/docs/specs/DATA_MODEL.md): Relational schemas, collections, fields, and access policies.
- [`docs/specs/QUALITY_GATES.md`](file:///c:/Users/UTD/Desktop/MWHEBA%20Agency/docs/specs/QUALITY_GATES.md): Enforced verification rules and acceptance thresholds.
- [`docs/specs/DECISIONS.md`](file:///c:/Users/UTD/Desktop/MWHEBA%20Agency/docs/specs/DECISIONS.md): Architectural decision records (ADRs).
- [`plans/MASTER_PLAN.md`](file:///c:/Users/UTD/Desktop/MWHEBA%20Agency/plans/MASTER_PLAN.md): Historical execution ledger for Phases 0–10.
- [`plans/commerce-platform/README.md`](file:///c:/Users/UTD/Desktop/MWHEBA%20Agency/plans/commerce-platform/README.md): Reusable commerce platform delivery plan and module guides.

### 3.2 Operational Runbooks & Handover (`docs/`)
- [`docs/ops/OPERATIONS_MANUAL.md`](file:///c:/Users/UTD/Desktop/MWHEBA%20Agency/docs/ops/OPERATIONS_MANUAL.md): Unified operational manual covering pre-launch cutover, disaster recovery, rollback procedures, RBAC matrix, and transactional emails.
- [`docs/ops/production-dependencies-audit.md`](file:///c:/Users/UTD/Desktop/MWHEBA%20Agency/docs/ops/production-dependencies-audit.md): Complete supply-chain audit, Next 16 verification, `sharp@0.35.5`, and dependency triage.
- [`docs/handover/admin-guide.md`](file:///c:/Users/UTD/Desktop/MWHEBA%20Agency/docs/handover/admin-guide.md): Client administration and content management guide.

---

## 4. Pre-Launch Hosting, Staging & Commercial Gates (Awaiting Owner Action)

The following gates require external server access, live credentials, or owner-led acceptance outside local automated checks:

1. **Clean Client Copy Purge Drill (Release Gate):**
   - Clone a disposable template repository and execute the clean client purge (removing agency routes/assets/legacy scripts) to verify green `typecheck`, `npm test`, `npm run build`, and `test:postbuild` on the first client copy.
2. **Contabo VM Snapshot & OS/Node.js Maintenance (Owner Gate):**
   - Take a VM snapshot and verify CloudLinux / cPanel Passenger runs Node.js 22+ LTS cleanly.
3. **Isolated Staging Deployment & Background Schedulers (Staging Gate):**
   - Deploy to isolated staging with dedicated PostgreSQL, `PRIVATE_UPLOAD_DIR` outside `public_html`, and scheduled triggers for `/api/orders/notifications` and `/api/payments/paymob/reconcile`.
4. **Live SMTP & Paymob Sandbox Smoke Verification (Operational Gate):**
   - Configure real `SMTP_*` credentials and Paymob sandbox credentials (`ENABLE_PAYMOB_GATEWAY=true`), and record live initiation, settlement, failure, and retry evidence.
5. **Owner-Led Browser Walkthrough (Owner Gate):**
   - Manual visual verification of storefront, portal (`/checkout`, `/account/*`, `/finance/*`), Payload `/admin`, and RTL/LTR layouts in a live browser (strictly adhering to the agent zero-browser rule).
6. **Accountant VAT Sign-Off & Official Bank IBAN (Commercial Gate):**
   - Certified accountant review of VAT treatment and official company bank IBAN for manual bank transfers.
