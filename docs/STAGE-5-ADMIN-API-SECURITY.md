# Stage 5 — Privileged API Security Boundary

## Goal
Prevent unauthenticated access to owner, payment, advertising, chat-moderation, product-administration and support-administration data/actions while secure persistent sign-in and role authorisation are not yet wired.

## Implemented safeguards
- Added `security/admin-api-guard.js`, a fail-closed middleware returning HTTP 503 with `ADMIN_API_AUTH_NOT_READY` and `Cache-Control: no-store`.
- Applied the guard to legacy owner/admin, payment-admin, ads-admin, chat-admin, support-admin and product-admin routers before their privileged handlers.
- Removed the hardcoded `ChangeMe123` fallback from the legacy admin status endpoint.
- Disabled the legacy owner login route that returned a password-hash prefix without authenticating a user.
- Added regression coverage for all guarded legacy admin router modules.
- The separate `adminAuth` router already has its own fail-closed boundary.

## Important integration limitation
The repository contains multiple server/router generations. The root `server.js` is a native Node HTTP server and does not mount these Express routers. These changes secure the affected routers wherever they are mounted, but do not prove that every route in every alternate server entry point is protected. A complete route-mount inventory and end-to-end integration test remain required.

## Intentional impact
Privileged admin operations remain unavailable until persistent session authentication, role checks, CSRF protection and audit logging are fully connected. Public product Home Screen routes are not changed. This is a security containment stage, not completion of login or production security.

## Validation still required
Run `npm test`, `node --check server.js`, and integration tests against every supported server entry point. Do not enable admin operations until secure authentication and authorization are verified.
