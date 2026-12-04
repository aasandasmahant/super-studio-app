# Stage 3 — Frontend Screens Audit and Build Plan

**Branch:** `stage-3/frontend-screens`  
**Base:** `stage-2/home-screen`  
**Goal:** Complete the real Super Studio product-discovery app screens without reintroducing the removed B2 prototype.

## Existing screens confirmed in the active Home
- Home / Product Feed: exists; reads the read-only catalog endpoint and has loading, disconnected and empty states.
- Product Details: exists as a modal with product image, description, buy link when present, comments and share action.
- Chat: exists as a basic client-side conversation; persistence and real-time delivery are not connected.
- Saved Bookmarks: exists but currently stored in client memory and uses the current product list.
- Profile / Earnings: exists as a screen, but account and payout actions require backend/security verification.
- Login: currently has a front-end name-based fallback; this is not secure authentication and must be replaced with real session-backed auth before production.
- Settings / Privacy / Terms / About / Disclaimer: currently information dialogs/menu items, not a complete settings screen.

## Stage 3 work packages
1. Discover screen: dedicated product discovery/search/filter view, preserving the Home feed.
2. Product Details screen: accessible responsive detail view, safe external links, product source and honest unavailable-data states.
3. Community / Chat screen: clear conversation UI and backend-ready loading/empty/error states; do not claim realtime delivery until connected.
4. Notifications screen: UI shell with honest empty state until notification API exists.
5. Saved Items screen: empty/loading/error states and persistent storage integration contract.
6. User Profile screen: profile, referral and commission summaries only from server-confirmed session data.
7. Authentication screens: login, registration, OTP/reset UI only when backed by secure server endpoints; remove any name-based admin shortcut.
8. Settings screen: language, theme, privacy and account controls with clear save/error states.
9. Shared UI: mobile-first responsive layouts, keyboard accessibility, loading skeletons, empty states, error states and consistent navigation.

## Acceptance criteria
- One active Home only; the duplicate B2 prototype stays removed.
- No fake products, fake users, fake notification counts, fake commission amounts or pretend chat delivery.
- All user-specific values come from authenticated server responses; client-side name entry cannot grant admin access.
- No audio/video calling and no video-streaming feed.
- Test widths: 360px, 390px, 412px and desktop.
- Run JavaScript syntax checks and browser/device tests before marking the stage complete.

## Stage 3 implementation update

Implemented on `stage-3/frontend-screens`:
- Added a dedicated Discover screen with live-catalog-only results, text search, category and price filters.
- Added a Notifications screen with an explicit unavailable/empty state; no fake alerts or unread counts.
- Replaced the Settings information-only dialog route with a real settings screen containing language and appearance controls. The current preference apply is session-only; durable preference storage and full translation are not claimed.
- Added Discover and Notifications to the navigation and menu while preserving the existing Home product feed.
- Added a light appearance preview.
- Removed the name-only login UI path from the profile and removed the client fallback that treated a typed name containing "admin" as an administrator. Secure authentication is clearly marked unavailable until a real server session flow is connected.
- Did not add video feed or audio/video calling.

## Remaining Stage 3 work
- Build and connect secure registration/login/OTP/password reset with server-side sessions and role authorization.
- Persist bookmarks and preferences to the authenticated account.
- Connect real-time/persistent chat and server-backed profile/referral/commission data.
- Add notification API integration, delivery/error states and accessibility review.
- Complete responsive testing at 360px, 390px, 412px and desktop.
- Run Node syntax checks, browser tests and Android device tests.

## Stage 3 status
**Audit and work breakdown:** complete.  
**Initial screen implementation:** partial; Discover, Notifications and Settings shells added.  
**Security improvement:** name-only login/admin shortcut removed from the profile flow; server auth is not yet complete.  
**Runtime verification:** pending; no claim of production readiness.



## Stage 3 follow-up: local persistence

Implemented on the same branch:
- Saved product IDs now persist in browser localStorage and are restored on page load.
- Bookmark removal updates local storage; storage failures show a clear message.
- Theme (dark/light) and language preference values persist locally and are restored on page load.
- Saved product price display uses the catalog currency field.
- The UI explicitly states that bookmarks/preferences are device/browser-local only; account/cloud synchronization is not implemented.
- Language selection stores the preference only; full interface translation is still pending.

Validation performed: source-level checks confirmed persistence helpers, save handlers, initialization order, theme CSS, currency display, and navigation entries exist. Runtime browser/Android testing remains pending.


## Stage 3 security follow-up — authentication safety hold

Date: 2026-12-04

### Changes made on this branch
- Disabled all `/api/user-auth` endpoints with HTTP 503 and a stable `AUTH_NOT_CONFIGURED` response. The prior prototype used an in-memory account map, allowed password setting without a verified account flow, and returned password-reset codes in API responses.
- Disabled all `/api/auth` admin-auth endpoints with HTTP 503. The prior router allowed staff provisioning without owner authorization, held staff/OTP/session state in memory, and returned an OTP preview instead of delivering a real email.
- Disabled `POST /api/login` name-only role assignment. A display name can no longer grant an admin role.
- Disabled the legacy `POST /api/admin/login` endpoint rather than relying on a predictable development password hash and issuing an unvalidated token.

### Explicitly not complete
- No real user registration/login, password reset, OTP delivery, secure session cookie, logout/revocation, or cloud account persistence is implemented by this change.
- No database schema or email/SMS provider has been configured.
- This is a fail-closed safety measure, not a finished authentication system.
- Runtime/API tests and Android browser testing remain required before merge.

### Required implementation before enabling authentication
1. Persistent user and session models with unique normalized email/phone identifiers.
2. Password hashing using Node.js scrypt or Argon2 with per-user salts and safe parameters.
3. Verified email/phone OTP delivery through configured provider; never return OTP/reset secrets to clients.
4. Rate limits, expiry, one-time challenge consumption, attempt counters and generic account-enumeration-safe responses.
5. HttpOnly, Secure, SameSite session cookies; server-side session validation and CSRF protections for state-changing requests.
6. Owner-only authorization middleware for staff creation, session monitoring and revocation.
7. Automated tests for success, invalid credentials, expired/replayed OTP, brute-force limits, privilege escalation and logout.


## Stage 3 authentication foundation — persistent data layer

Added source files on this branch:
- `models/AuthUser.js`: normalized unique email, optional unique phone, password hash excluded from normal queries, verification timestamps, status and constrained role enum.
- `models/AuthSession.js`: stores only a token digest, user reference, expiry and revocation fields; TTL expiry index is declared.
- `models/AuthChallenge.js`: stores only a challenge digest, purpose, expiry, one-time consumption and attempt count; TTL expiry index is declared.
- `security/auth-primitives.js`: async Node.js scrypt password hashing/verification, email normalization, password policy, cryptographically random opaque tokens, SHA-256 secret digests and six-digit challenge generation.
- `tests/auth-primitives.test.js`: Node built-in tests for password policy, hash/verify, token digest and normalization.
- Added `npm test` script using Node's built-in test runner; no additional package dependency required.

### Activation blockers and safeguards
- These are model/helper foundations only. No registration/login endpoints have been connected.
- MongoDB must be configured, and the unique/TTL indexes must be created and verified before production use. Existing DB config has `autoIndex: false`; index migration/initialization is a required next task.
- Email/SMS provider is not configured. OTP delivery must be implemented before any challenge endpoint is enabled.
- Secure cookie/session middleware, CSRF protection, rate limiting, owner bootstrap/provisioning and full integration tests remain outstanding.
- Existing auth endpoints remain intentionally disabled with HTTP 503.
- Runtime tests have not been run in this GitHub-only change. Run `npm test` in a Node environment before merging.


## Stage 3 authentication index setup — explicit migration

Added `scripts/create-auth-indexes.js` and the `npm run auth:indexes` command.
- Connects using the existing `MONGO_URI` / `MONGODB_URI` configuration and `MONGO_DB_NAME` (default `MangoTV`).
- Creates the declared unique email and sparse unique phone indexes, session token digest uniqueness, user lookup indexes, and session/challenge TTL indexes.
- Prints the index names returned by MongoDB after creation so an operator can verify what exists.
- The operation is non-destructive: it creates indexes only and never drops collections or indexes.
- If duplicate email/phone values prevent unique-index creation, the command fails and reports the MongoDB error; records must be reviewed and reconciled manually.

Run only after configuring a valid MongoDB connection:
```bash
npm run auth:indexes
```

**Important:** this command has not been run against a live database in this task. The indexes are not confirmed to exist until the command succeeds and its verification output is reviewed. Keep authentication endpoints disabled until the remaining session, CSRF, rate-limit, owner authorization and OTP-delivery controls are implemented and tested.


## Stage 3 security middleware foundations

Added `security/session-middleware.js`:
- Parses cookies without adding a cookie-parser dependency.
- Provides HttpOnly session-cookie creation and clearing helpers with SameSite=Lax and production Secure flag.
- Provides signed, double-submit CSRF token/cookie helpers. Unsafe methods are rejected unless the CSRF cookie and `X-CSRF-Token` header match and the HMAC signature verifies.
- Provides a configurable request rate limiter with 429 responses and standard RateLimit headers.
- Provides database-backed session authentication: validates the opaque session-token digest, revocation/expiry, and active account status before attaching a minimal `req.auth` object.

Added `tests/session-middleware.test.js` for cookie parsing/flags, CSRF signature/tamper detection, and rate-limit behavior.

### Integration and production limitations
- Middleware is deliberately **not mounted globally** and no authentication endpoint is enabled by this commit. Route-by-route integration must happen only after auditing which endpoints require a signed-in user and which require an owner/staff role.
- Configure `CSRF_SECRET` with at least 32 random characters before using CSRF helpers.
- The included rate limiter stores counters in process memory. It is suitable only as a single-process safety layer/test foundation; production multi-instance deployment needs a shared store (for example Redis) and trusted-proxy configuration review.
- Session-cookie issuance, CSRF bootstrap endpoint, logout/revocation route, role authorization and full API integration tests remain outstanding.
- No live database, browser, or Android runtime test was performed here. Run `npm test` in a Node environment; keep all auth routes disabled until the full integration and security review passes.
