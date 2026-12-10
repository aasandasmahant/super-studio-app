# Security Step 2C — Privileged route lockdown

**Status:** Defensive lockdown applied; admin authentication is not production-ready.

## Changes made

- Added the shared fail-closed `security/admin-api-guard.js` middleware before route handlers in:
  - `routes/admin.js`
  - `routes/adAdmin.js`
  - `routes/ads-admin.js`
  - `routes/chat-admin.js`
  - `routes/chatAdmin.js`
  - `routes/owner-admin.js`
  - `routes/ownerAdmin.js`
  - `routes/payment-admin.js`
  - `routes/paymentAdmin.js`
  - `routes/productAdmin.js`
  - `routes/supportAdmin.js`
  - `routes/userSupport.js`
  - `routes/user-support.js`
  - `routes/testingSuite.js`
- Kept `routes/adminAuth.js` behind its existing explicit 503 security hold.
- Disabled the native HTTP `POST /api/paypal/payout` handler with a non-cacheable 503 response. The previous handler could invoke a payout function without owner authentication or payment authorization.
- No credentials, API keys, or production secrets were added.

## Findings that remain open

1. Several legacy route files used the hard-coded fallback `ADMIN_KEY || 'ChangeMe123'`. The new route-level hold prevents those handlers from running when those routers are mounted; the legacy credential code still needs removal as part of the later auth refactor.
2. `routes/owner-admin.js` is not a real authentication flow; it hashes a supplied password and returns a hash prefix. It must not be enabled.
3. `routes/adminAuth.js` currently disables all its endpoints, and its OTP delivery is not configured. The code behind the hold still needs a full refactor: owner-only staff provisioning, verified mail delivery, persistent challenge state, attempt limits, token-hash-only storage, revocation, expiry and audit events.
4. The admin role/permission matrix is not yet enforced across the legacy route implementations.
5. The repository's `server.js` is a native HTTP server; the current source review did not establish that every Express router is mounted in the live startup path. Therefore route middleware changes are defense-in-depth, not proof that every deployed endpoint is protected. Route mounting and deployment entrypoint must be verified before release.

## Verification limits

This change is intentionally fail-closed. It does not make admin login, staff management, chat administration, payouts or other privileged features operational. The repository's full dependency-backed test suite and Termux runtime tests have not been run in this environment.

## Next step

Step 2D should map every route mount and startup entrypoint, remove legacy shared-key authentication, and implement one persistent owner session + explicit role/permission middleware before any privileged route is re-enabled.
