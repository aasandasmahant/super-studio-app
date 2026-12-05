# Stage 5 — Privileged API Security Boundary

## Goal
Prevent unauthenticated access to owner, payment, advertising and user-administration data/actions while secure persistent sign-in and role authorisation are not yet wired.

## Implemented
- Added `security/admin-api-guard.js`, a fail-closed middleware returning HTTP 503 with `ADMIN_API_AUTH_NOT_READY` and `Cache-Control: no-store`.
- Mounted the guard before `/api/owner`, `/api/payments`, `/api/ads`, `/api/users`, and `/admin-panel` routers.
- Blocked legacy unauthenticated `POST /api/purchase-confirm` and `POST /api/paypal` endpoints before their older handlers.
- Added tests proving both read and write requests are denied.

## Intentional impact
These privileged admin APIs will remain unavailable until persistent session authentication, role checks, CSRF protection and audit logging are fully connected. Public Home and Discover routes are not guarded by this middleware. Manual user chat routes are not changed in this stage.

## Validation still required
Run `npm test`, `node --check server.js`, and `node server.js --self-test` in Termux. This is a security containment stage, not completion of login or production security.
