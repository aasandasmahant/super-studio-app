# Stage 5 — Privileged API Security Boundary

## Goal
Prevent unauthenticated access to owner, payment, advertising and user-administration data/actions while secure persistent sign-in and role authorisation are not yet wired.

## Implemented safeguards
- Added `security/admin-api-guard.js`, a fail-closed middleware returning HTTP 503 with `ADMIN_API_AUTH_NOT_READY` and `Cache-Control: no-store`.
- The owner dashboard, user lists, admin provisioning, settings, ad controls and backup metadata routers now use the guard before any handler.
- The legacy owner login route no longer returns a password-hash prefix or implies that authentication succeeded.
- The legacy `/admin/status` endpoint no longer accepts a hardcoded fallback key; it returns the fail-closed response.
- Added regression coverage for the three legacy admin route modules.
- The separate `adminAuth` router already has its own fail-closed boundary.

## Important integration limitation
The repository currently contains multiple server/router generations. The root `server.js` is a native Node HTTP server and does not mount these Express routers. These changes secure the affected routers wherever they are mounted, but do not prove that every route in every alternate server entry point is protected. A complete route-mount inventory and end-to-end integration test remain required.

## Intentional impact
Privileged owner/admin API operations remain unavailable until persistent session authentication, role checks, CSRF protection and audit logging are fully connected. Public product Home Screen routes are not changed. This is a security containment stage, not completion of login or production security.

## Validation still required
Run `npm test`, `node --check server.js`, and integration tests against every supported server entry point. Do not enable admin operations until secure authentication and authorization are verified.
