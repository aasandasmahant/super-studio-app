# Security Step 2H — Privileged route authorization

## Changes

- Staff provisioning/update now requires the shared `requireOwner` guard.
- Admin session monitoring now requires the shared `requireOwner` guard.
- Session revocation now requires the shared `requireOwner` guard.
- The guard validates a bearer token against its stored token hash and rejects inactive, revoked, non-owner, malformed-expiry, and expired sessions.
- This branch is rebased on the current Step 2G branch and retains its HMAC-peppered OTP helper and `ADMIN_OTP_PEPPER` configuration requirement.

## Initial-owner setup constraint

Because staff provisioning is owner-protected, the first owner account must be provisioned through a separately secured, out-of-band process before these operations can be enabled. Do not create a public bootstrap endpoint or bypass owner authorization to solve first-owner setup.

## Safety boundary

The global `ADMIN_AUTH_NOT_CONFIGURED` HTTP 503 hold remains active. No admin route is enabled by this patch. Real OTP delivery, durable owner provisioning, CSRF protection, and end-to-end authorization tests remain required before removing the hold.

## Verification

Regression tests are in `tests/admin-session-step-2h.test.js`. They verify route guard placement, owner-session rejection conditions, preservation of the Step 2G OTP helper, and the global 503 hold. Full repository tests, GitHub Actions, and Termux runtime verification are still required before merge or production use.

## Dependency

This branch is based on the updated `security/step-2g-otp-hardening` branch. Keep the ordered security PR chain; do not merge directly to the default branch out of order.
