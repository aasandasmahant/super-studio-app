# Security Step 2E — Admin state and session-token storage

**Status:** Two code defects corrected behind the existing Admin Authentication 503 hold. Login remains disabled.

## Fix 1 — persistent state getter

The previous `getAuthState()` inspected an undeclared legacy global, returned a newly-created empty object, and left the actual persistent store return unreachable. This meant staff, sessions, OTP challenges and login-attempt state could be disconnected from the persistent JSON store.

It now normalizes the persistent state returned by `loadAdminState()` and returns that same persistent proxy.

## Fix 2 — bearer token was persisted in plaintext

The previous OTP verification flow stored both the raw bearer token and its SHA-256 hash in the session object. It now stores only `tokenHash`; the raw token remains a local variable and is returned once in the login response. Existing owner verification and logout code already compare the presented token's digest against `tokenHash`.

## Safety boundary retained

- The router-wide `ADMIN_AUTH_NOT_CONFIGURED` 503 middleware remains in place.
- OTP delivery is still not configured; no OTP is sent or exposed.
- No admin login, staff provisioning, monitoring or revocation route was enabled.
- The raw bearer token is not committed to the repository.

## Verification

- Added static regression tests for persistent-state return, hash-only session storage, and the fail-closed router hold.
- Full runtime tests and Termux tests have not been run. The code behind the router hold must not be considered production-operational until the full authentication flow, OTP delivery, CSRF, RBAC and audit trail are implemented and tested.
