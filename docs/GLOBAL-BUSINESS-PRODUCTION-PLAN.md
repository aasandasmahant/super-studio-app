# Global Business Production Build Plan

## Product direction
Build the existing Super Studio product-discovery and community experience into a real, multi-country business platform. Preserve the current main YouTube-style product Home Screen in `public/index.html`. The retired `frontend_v2` / B2 prototype must remain removed and must not be reintroduced.

## Non-negotiable release rule
A feature is not "live" merely because a button, screen, sample card, or API route exists. Mark a capability production-ready only after its provider is configured, server-side authorization is enforced, data persists, failure cases are handled, and automated or documented runtime tests pass.

## Workstreams and acceptance gates

### 1. Product experience and global UX
- Keep the existing main Home Screen as the canonical entry point.
- Remove sample/example offers from production presentation; label fixtures clearly in development.
- Add accessible loading, empty, error, offline, and retry states to search, product details, chat, profile, and admin experiences.
- Make layouts responsive and keyboard/screen-reader usable.
- Add locale-aware language, currency, number/date formatting, country selection, and RTL support where required.
- Acceptance: mobile and desktop browser tests cover the main user journeys; no dead controls or placeholder links remain.

### 2. Identity, roles, and account safety
- Replace name-based role assignment and demo login behavior with real authentication.
- Enforce authorization on every owner/admin route on the server, not only in the UI.
- Remove default credentials, development OTP previews, and API responses containing reset codes.
- Add secure session/token lifecycle, password hashing, rate limits, CSRF/origin protections where applicable, and audit logs.
- Acceptance: unauthenticated and lower-privilege users are denied protected operations; tests cover login, logout, reset, and role boundaries.

### 3. Data and reliability
- Connect the production database during server startup and fail safely when required configuration is missing.
- Standardize environment variable names and validate configuration at boot.
- Replace in-memory users, chat, admin settings, and commission state with persistent models and migrations/indexes.
- Add backups, restore drills, health/readiness checks, structured logs, and graceful shutdown.
- Acceptance: data survives restart; backup restore and database failure behavior are tested.

### 4. Real product and affiliate supply
- Integrate approved affiliate/catalog providers through server-side adapters; never expose private API keys in browser code.
- Store provider, country, currency, price timestamp, availability, destination URL, disclosure, and attribution metadata.
- Reject placeholder/example.com offers in production.
- Handle provider rate limits, timeouts, stale prices, missing images, and regional availability.
- Acceptance: every displayed offer is traceable to a configured provider or clearly marked editorial content; click tracking is not counted as a sale.

### 5. Revenue, referrals, and payouts
- Separate clicks, leads, confirmed sales, refunds, chargebacks, and payable commissions.
- Calculate commission only from verified provider events or reconciled reports, with idempotency and immutable ledger entries.
- Keep referral percentages configurable and subject to provider terms, refund windows, and applicable laws.
- Integrate payment/payout providers only after credentials, webhook signature verification, supported-country checks, and end-to-end sandbox tests.
- Acceptance: duplicate webhooks cannot double-credit; refunds reverse commissions; admin reports reconcile to provider records.

### 6. Admin, moderation, and operations
- Provide least-privilege owner/admin access, approval queues, moderation actions, provider health, payout reconciliation, and audit history.
- Require confirmation and audit records for destructive or financial actions.
- Acceptance: each admin control maps to an authenticated backend operation with tests and visible success/failure results.

### 7. Deployment and global launch
- Container/VPS deployment with reverse proxy, HTTPS, secure headers, process supervision, environment secrets, and documented rollback.
- Configure CDN/static asset caching, database backups, monitoring, error alerts, and region-aware provider settings.
- Add CI for lint/typecheck/tests and a staging deployment before production.
- Complete privacy policy, terms, affiliate disclosures, cookie/consent requirements, tax and consumer-law review for launch markets.
- Acceptance: repeatable staging deployment, smoke tests, rollback rehearsal, and launch checklist sign-off.

## Execution order
1. Finish B2 removal verification and preserve the canonical Home Screen.
2. Fix P0 security issues before exposing admin, account, or financial routes.
3. Establish database startup, persistent identity, and role enforcement.
4. Replace demo product data with provider-backed catalog adapters.
5. Build verified transaction/commission ledger and payout reconciliation.
6. Complete responsive UX, localization, admin workflows, and accessibility.
7. Add CI, staging/VPS deployment, monitoring, backup/restore, and launch compliance.

## Current verified state (2026-12-04)
- The two files in the root `frontend_v2` directory and their duplicate copies under `essential_parts/frontend_v2` were deleted on branch `work/production-readiness`.
- The branch tree no longer contains paths named `frontend_v2` or `B2`.
- `public/index.html` and `public/responsive-yaschat.css` still exist on that branch.
- These changes have not been merged into `main`.
- This document is a build plan, not evidence that the listed production capabilities have been implemented or tested.
