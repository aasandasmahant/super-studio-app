# Security Step 2N — Admin authentication integration audit

## Scope
This is an integration/readiness audit of the security work through Step 2M. It deliberately does not activate, mount, or expose privileged routes.

## Confirmed integration state

| Area | Current state | Consequence |
|---|---|---|
| HTTP entrypoint | `server.js` creates a native Node.js HTTP server | The Express admin router is not reachable through the active server |
| Admin router | First middleware returns HTTP 503 `ADMIN_AUTH_NOT_CONFIGURED` before route handlers | All admin router routes remain deliberately blocked |
| Request guards | Step 2M limiter and body validator are standalone helpers | No active admin endpoint currently receives these guards |
| Body parsing | Admin router has no integrated bounded JSON parser; native server has a separate unbounded `readBody` helper for other routes | Do not wire admin routes until a strict byte limit and parse-error handling are implemented before validation |
| OTP | HMAC pepper is required; handler labels mail delivery `requires_smtp_config` | No real OTP email delivery is integrated; login cannot be considered operational |
| First owner | Explicitly confirmed offline CLI with an exclusive lock | No public owner-bootstrap route exists |
| State storage | Atomic file replacement, restrictive permissions, lock and stale-write detection | Useful single-host protection, not a transactional multi-instance database |
| Payout | Native endpoint returns HTTP 503 `ADMIN_API_AUTH_NOT_READY` | Payout remains disabled |
| Automated tests | Node test files exist, but package.json has no test script | A standard `npm test` workflow is not configured |

## Step 2N changes
- Added a static integration regression suite covering the route hold/order, native server non-mounting, unintegrated request guards, missing SMTP configuration, CLI-only bootstrap, payout hold, file-store limitation, and missing package test script.
- Added this readiness report to make the blockers and safe activation sequence explicit.

## Required work before any activation
1. Choose and implement one deliberate server integration architecture; do not casually mix the native HTTP handler and Express middleware.
2. Add a bounded request-body parser with strict JSON content type, size cap, malformed-body handling, and route-specific allowlists.
3. Integrate route-specific rate limits using a shared atomic store or trusted gateway for multi-instance deployment.
4. Implement and test real OTP email delivery; never return OTP values or treat challenge creation as delivery success.
5. Define production persistence and concurrency semantics; migrate away from the current single-host JSON store before multi-instance operation.
6. Add end-to-end tests for owner bootstrap, password login, OTP delivery/verification, session expiry/revocation, role authorization, CSRF/origin protections where cookie sessions are used, and audit logging.
7. Add a documented test command and run the complete suite in a Node.js environment.
8. Only after independent review, replace the global 503 hold and enable individual routes in a controlled deployment.

## Explicit safety holds preserved
- Admin router remains globally HTTP 503 and is not mounted by `server.js`.
- Owner bootstrap remains offline-only.
- PayPal payout remains HTTP 503.
- Product feed and YouTube-style Product Discovery Home Screen are unchanged.

## Verification limits
The new tests are committed as regression checks but were not executed in a Node.js runtime during this GitHub-only change. GitHub file read-back is the only verification performed here; this is not a runtime or production-readiness certification.
