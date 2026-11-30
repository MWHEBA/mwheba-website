# AiBmSchool YSS v3.3.4 — Security Hardening & Disaster Recovery Analysis

> **Source Reference:** Promotional/summary card (`05 — التحديث الأمني النهائي` / `AiBmSchool YSS v3.3.4` — *Security Hardening & Disaster Recovery*, labeled *"تحديث أمني فقط — مقترح ولم يُنفذ بعد"*).
> **Target Codebase Evaluated:** MWHEBA 2.0 (`Next.js 16.4.5` + `Payload CMS 3.91.0` + `PostgreSQL`).

---

## 1. Extracted Checklist (Verbatim from Image)

- **Title:** `05 — التحديث الأمني النهائي`
- **System / Version:** `AiBmSchool YSS v3.3.4`
- **Category:** `Security Hardening & Disaster Recovery`
- **Status Note:** `تحديث أمني فقط — مقترح ولم يُنفذ بعد`

| # | Item |
|---|---|
| 01 | `HMAC Request Signing` |
| 02 | `Replay Attack Protection` |
| 03 | `Secret Rotation` |
| 04 | `Two-Factor Authentication — TOTP` |
| 05 | `Step-up Authentication` |
| 06 | `Session Security` |
| 07 | `Brute Force Protection` |
| 08 | `API Rate Limiting` |
| 09 | `AI Cost Abuse Protection` |
| 10 | `Prompt Injection Protection` |
| 11 | `Security Headers & CSP` |
| 12 | `Server-Side Backup Encryption` |
| 13 | `Pre-Destructive Operation Backup` |
| 14 | `Security Audit Log` |
| 15 | `Dependency Vulnerability Audit` |
| 16 | `Emergency Lockdown Mode` |

---

## 2. Executive Critique of the List Itself

As a high-level marketing/slide summary, the list names recognizable security concepts, but **as an engineering specification it is severely incomplete**:
1. **Labels without threat models or acceptance criteria:** Naming "Session Security" or "Secret Rotation" without defining TTLs, key-versioning windows, revocation mechanisms, or storage guarantees leaves 90% of the actual security engineering undefined.
2. **Missing foundational controls:** The list omits critical web/commerce controls such as **CSRF protection** (beyond SameSite assumptions), **Authorization / IDOR / RBAC enforcement**, **File Upload validation & malware/polyglot defense**, **SSRF protection**, **SQL/NoSQL injection & input validation**, and **Automated Restore Testing** (backups without verified restore drills are useless).
3. **Domain mismatch (if applied blindly):** Items `09` and `10` are AI-specific. Applying them to a non-AI application is wasted effort, whereas missing payment/webhook/file-upload controls in an e-commerce app is a real risk.

---

## 3. Point-by-Point Technical Evaluation & Completeness

### 01. HMAC Request Signing
- **Checklist Completeness:** **4/10** — Does not specify *which* requests (webhooks, internal service-to-service, signed URLs, or client API), canonicalization rules, algorithm (`HMAC-SHA256`/`SHA-512`), or constant-time comparison (`timingSafeEqual`). Also useless if used from browser JS where the secret would be exposed.
- **MWHEBA 2.0 Status:** **Partial / Context-Appropriate.**
  - Implemented for private artwork download URLs in `src/modules/customization/lib/privateStorage.ts` (`createHmac('sha256', ...)` + `timingSafeEqual`), signed cart cookies (`cartSession.ts`), and dormant Paymob webhook verification in `src/modules/payments/adapters/paymobEngine.ts` (`calculatePaymobHmac`).
  - Not used for general browser-to-API requests (correctly, since browsers cannot hold HMAC secrets).

### 02. Replay Attack Protection
- **Checklist Completeness:** **3/10** — HMAC alone does not stop replay. A complete spec requires a **timestamp window** (e.g., ±5 min), a **unique nonce/jti**, and a **server-side spent-nonce store** (Redis/DB) with TTL.
- **MWHEBA 2.0 Status:** **Partial.**
  - Artwork download tokens (`privateStorage.ts`) enforce an `exp` timestamp (default 900s), which limits the window, **but do not track single-use nonces**—a valid signed URL can be replayed within the 15-minute window.
  - COD remittance/collection relies on idempotent state transitions rather than nonce-based request replay protection.

### 03. Secret Rotation
- **Checklist Completeness:** **3/10** — Missing dual-key / grace-period verification (`kid` or primary+secondary secret fallback), zero-downtime rollout, and session/token invalidation impact. Rotating `PAYLOAD_SECRET` abruptly logs out all users and breaks all active signed URLs/cookies.
- **MWHEBA 2.0 Status:** **Missing.**
  - `getSigningSecret()` in `privateStorage.ts` and `secret` in `src/payload.config.ts` accept only a single string (`MEDIA_SIGNING_SECRET` / `PAYLOAD_SECRET`). No multi-key rotation or `kid` mechanism exists.
  - Note: `src/payload.config.ts` line 54 still has a hardcoded fallback string `'mwheba-dev-foundation-secret-key-32chars-min'` if `PAYLOAD_SECRET` is unset.

### 04. Two-Factor Authentication — TOTP
- **Checklist Completeness:** **5/10** — TOTP is standard, but a complete spec must define **recovery/backup codes**, **rate limiting on TOTP verification** (6-digit codes are brute-forceable without strict lockouts), **encrypted secret storage at rest**, and **admin-only vs. customer scope**.
- **MWHEBA 2.0 Status:** **Missing.**
  - `src/modules/identity/collections/Users.ts` uses standard Payload email/password auth only. No TOTP/MFA is implemented for `super_admin`, `finance`, or other staff roles.

### 05. Step-up Authentication
- **Checklist Completeness:** **4/10** — Requires defining *which* high-risk actions trigger re-authentication (e.g., changing password/email, approving bank transfers, issuing refunds, exporting backups, role changes) and how short-lived the elevated claim is.
- **MWHEBA 2.0 Status:** **Missing.**
  - Sensitive actions (e.g., bank transfer verification, COD remittance, staff user updates) rely on the existing session cookie and RBAC role check without requiring fresh password/TOTP re-verification.

### 06. Session Security
- **Checklist Completeness:** **4/10** — Too broad. Needs explicit rules for `HttpOnly`, `Secure`, `SameSite`, absolute vs. idle timeout, **session revocation / logout-all-devices**, and **session rotation on privilege/password change**.
- **MWHEBA 2.0 Status:** **Partial.**
  - `Users.ts` configures `cookies: { secure: secureAccountCookie(), sameSite: 'Lax' }`.
  - `src/app/api/account/[operation]/route.ts` enforces `sameAccountOrigin(request)` and `Cache-Control: private, no-store`.
  - Gaps: No explicit server-side session revocation list (JWTs remain valid until expiry unless rotated/blacklisted) and no documented idle vs. absolute lifetime policy beyond Payload defaults.

### 07. Brute Force Protection
- **Checklist Completeness:** **5/10** — Must cover **per-account lockout + per-IP throttling + credential-stuffing protection**, while avoiding trivial DoS lockouts against legitimate users (e.g., locking out an admin account from any IP).
- **MWHEBA 2.0 Status:** **Partial / Gap on Storefront & Admin.**
  - `Users.ts` does **not** explicitly configure Payload's `auth.maxLoginAttempts` or `auth.lockTime` (relies on Payload defaults if any, rather than explicit hardened thresholds).
  - `src/app/api/account/[operation]/route.ts` does not apply `checkRateLimitPersistent` to `login`, `recover`, or `reset` operations.

### 08. API Rate Limiting
- **Checklist Completeness:** **5/10** — Needs tiering (public anonymous vs. authenticated vs. expensive endpoints like uploads/search), distributed store (not in-memory per worker), proper `429` + `Retry-After`, and trusted proxy IP extraction (`X-Forwarded-For` spoofing risk).
- **MWHEBA 2.0 Status:** **Partial (Strong in one module, missing elsewhere).**
  - `src/modules/content/lib/inquiryRateLimiter.ts` implements a solid PostgreSQL-backed atomic rate limiter using `pg_advisory_xact_lock` (5 inquiries / 10 min / IP, fail-closed on DB failure).
  - However, this is scoped to inquiries; auth endpoints (`/api/account/*`), cart/checkout endpoints, and upload endpoints do not share a global API rate-limiting layer.

### 09. AI Cost Abuse Protection
- **Checklist Completeness:** **4/10** — Needs per-user/per-tenant token & dollar quotas, hard circuit breakers, max input/output token caps, streaming abort on budget exhaustion, and anomaly alerting.
- **MWHEBA 2.0 Status:** **Not Applicable (N/A).**
  - MWHEBA 2.0 has no LLM/AI generation endpoints in `src/`. Implementing this now would be dead code unless AI features are added later.

### 10. Prompt Injection Protection
- **Checklist Completeness:** **3/10** — Worthless as a generic bullet. Prompt injection cannot be "solved" by regex filtering alone; it requires **strict privilege separation (least-privilege tool access)**, **human-in-the-loop for state-changing actions**, and **untrusted-data isolation** when LLMs read external text.
- **MWHEBA 2.0 Status:** **Not Applicable (N/A).**
  - No AI/LLM agents or prompt pipelines exist in MWHEBA 2.0.

### 11. Security Headers & CSP
- **Checklist Completeness:** **6/10** — Good baseline, but CSP quality depends entirely on avoiding `'unsafe-inline'` and `'unsafe-eval'` via nonces/hashes.
- **MWHEBA 2.0 Status:** **Implemented (Transitional / Weakened CSP).**
  - `src/proxy.ts` sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security: max-age=2592000`, and `Content-Security-Policy`.
  - **Flaws observed in `src/proxy.ts`:**
    1. CSP uses `script-src 'self' 'unsafe-inline' 'unsafe-eval'` and `style-src 'self' 'unsafe-inline'`, which neutralizes most XSS protection from CSP.
    2. Includes deprecated `X-XSS-Protection: 1; mode=block`.
    3. HSTS is 30 days (`2592000`) without `includeSubDomains`.

### 12. Server-Side Backup Encryption
- **Checklist Completeness:** **5/10** — Must specify **off-site/immutable storage**, **key separation** (encryption key must NOT live on the same server/disk as the backup), and **automated restore verification**. Encrypting a backup on the same compromised host with a key stored on that host achieves nothing.
- **MWHEBA 2.0 Status:** **Missing Encryption.**
  - `src/scripts/ops/backup.sh` creates `pg_dump` (`.dump`) and `tar.gz` archives + `sha256sum` integrity checksums, **but does not encrypt the dump or the storage archive** (no `gpg`, `age`, or `openssl` encryption).

### 13. Pre-Destructive Operation Backup
- **Checklist Completeness:** **5/10** — Good operational practice (before migrations, bulk deletes, `restore.sh`, or schema drops), but requires defining *which* operations trigger it automatically vs. manually, and retention/rollback timeouts.
- **MWHEBA 2.0 Status:** **Partial / Manual Only.**
  - `src/scripts/ops/restore.sh` runs `DROP DATABASE IF EXISTS` and `CREATE DATABASE` **without automatically taking a pre-destructive snapshot first**. Pre-deploy snapshots are documented as manual owner gates (`Contabo VM Snapshot` in `docs/PROJECT_STATUS.md`).

### 14. Security Audit Log
- **Checklist Completeness:** **4/10** — A real security audit log must be **append-only / tamper-evident**, separate from normal application logs, and cover **auth events (login success/fail, lockouts, password resets), RBAC/role changes, admin data exports, and financial state changes** with actor, IP, user-agent, and correlation ID.
- **MWHEBA 2.0 Status:** **Partial (Domain-Scoped Only).**
  - Order lifecycle and COD financial actions have domain audit logs (`src/modules/payments/services/codAudit.ts`, `orderLifecycle.ts`).
  - There is **no dedicated, centralized Security Audit Log** tracking admin logins, failed login bursts, permission denials, or user/role mutations.

### 15. Dependency Vulnerability Audit
- **Checklist Completeness:** **6/10** — Must be **automated in CI/CD** (e.g., `npm audit`, Dependabot/Renovate, lockfile integrity) with defined SLA policies for Critical/High CVEs, not a one-time manual run.
- **MWHEBA 2.0 Status:** **Implemented (Manual Baseline, No CI Gate Observed).**
  - `docs/ops/production-dependencies-audit.md` documents a thorough `npm audit --omit=dev` triage (Next `16.4.5`, `sharp@0.35.5`, overrides for `undici`, `dompurify`, `postcss`).
  - However, `package.json` has no `audit` script, and continuous automated enforcement depends on CI/CD setup.

### 16. Emergency Lockdown Mode
- **Checklist Completeness:** **4/10** — Sounds dramatic, often poorly implemented. Needs clear levels: read-only mode vs. full maintenance (`503`), **who can trigger/lift it** (out-of-band CLI/env/WAF vs. admin UI—if the admin UI is compromised, an in-app toggle is useless), and **preservation of healthcheck/status endpoints**.
- **MWHEBA 2.0 Status:** **Missing.**
  - No global maintenance/lockdown switch or read-only circuit breaker exists in `src/proxy.ts` or `payload.config.ts`.

---

## 4. Summary Scorecard

| # | Control | Checklist Quality | MWHEBA 2.0 Status | Priority for MWHEBA 2.0 |
|---|---|---|---|---|
| 01 | HMAC Request Signing | 4/10 | Partial (Media & Paymob) | Low (already covered where needed) |
| 02 | Replay Attack Protection | 3/10 | Partial (TTL only, no nonce) | Medium (add nonce if needed for webhooks) |
| 03 | Secret Rotation | 3/10 | Missing (single secret + dev fallback) | **High** (remove dev fallback in prod; plan rotation) |
| 04 | Two-Factor Auth (TOTP) | 5/10 | Missing | **High** (for `super_admin` & `finance`) |
| 05 | Step-up Authentication | 4/10 | Missing | Medium (for financial/admin actions) |
| 06 | Session Security | 4/10 | Partial | Medium (add session revocation / explicit TTLs) |
| 07 | Brute Force Protection | 5/10 | Partial / Weak | **High** (configure `maxLoginAttempts` + rate-limit `/api/account/*`) |
| 08 | API Rate Limiting | 5/10 | Partial (Inquiries only) | **High** (extend to auth, uploads, checkout) |
| 09 | AI Cost Abuse Protection | 4/10 | N/A | None (no AI features) |
| 10 | Prompt Injection Protection | 3/10 | N/A | None (no AI features) |
| 11 | Security Headers & CSP | 6/10 | Implemented (Weak CSP) | Medium (tighten `'unsafe-inline'`/`'unsafe-eval'`) |
| 12 | Server-Side Backup Encryption | 5/10 | Missing | **High** (encrypt `backup.sh` output + off-site key) |
| 13 | Pre-Destructive Op Backup | 5/10 | Manual only | Medium (auto-snapshot before `restore.sh` / migrations) |
| 14 | Security Audit Log | 4/10 | Partial (COD/Orders only) | **High** (add auth & admin security event logging) |
| 15 | Dependency Vulnerability Audit | 6/10 | Implemented (Manual) | Medium (automate in CI) |
| 16 | Emergency Lockdown Mode | 4/10 | Missing | Low–Medium (out-of-band kill switch / Cloudflare) |
