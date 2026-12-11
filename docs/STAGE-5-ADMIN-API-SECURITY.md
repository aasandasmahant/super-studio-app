# Stage 5 — Privileged API Security Boundary

## Goal
Prevent unauthenticated access to owner, payment, advertising and user-administration data/actions while secure persistent sign-in and role authorisation are not yet wired.

## Implemented
- Added `security/admin-api-guard.js`, a fail-closed middleware returning HTTP 503 with `ADMIN_API_AUTH_NOT_READY` and `Cache-Control: no-store`.
- Mounted the guard before `/api/owner`, `/api/payments`, `/api/ads`, `/api/users`, and `/admin-panel` routers.
- Blocked legacy unauthenticated `POST /api/purchase-confirm` and `POST /api/paypal` endpoints before their older handlers.
- Added tests proving both read and write requests are denied.
- Step 1B: mounted the shared fail-closed guard before handlers in the Owner, payment, advertising, chat, product, support and legacy admin router modules.
- Removed the legacy admin router's hard-coded `ChangeMe123` fallback and query-string key path.
- Added `tests/privileged-router-guard.test.js` to assert each privileged router mounts the guard before its route handlers.

## Intentional impact
These privileged admin APIs will remain unavailable until persistent session authentication, role checks, CSRF protection and audit logging are fully connected. Public Home and Discover routes are not guarded by this middleware. Manual user chat routes are not changed in this stage.

## Validation still required
Run `node --test tests/admin-api-guard.test.js tests/privileged-router-guard.test.js`, `node --check server.js`, and `node server.js --self-test` in Termux. The repository's current `server.js` is a native HTTP server and does not mount these Express router modules; this patch protects the modules if/when mounted, but wiring the authenticated admin API into the active server remains a separate integration task. This is a security containment stage, not completion of login or production security.
