# Security Step 2H — Privileged route authorization

## Changes
- Added the existing `requireOwner` guard to staff provisioning/update.
- Added the existing `requireOwner` guard to admin monitoring.
- Added the existing `requireOwner` guard to session revocation.
- The guard validates the bearer token against a stored token hash and rejects inactive, revoked, non-owner, malformed-expiry, and expired sessions.

## Important setup constraint
Because staff provisioning is now owner-protected, the initial owner account must be provisioned through a separately secured, out-of-band setup process before this route can be used. Do not create a public bootstrap endpoint or bypass owner authorization to solve first-owner setup.

## Safety boundary
The global `ADMIN_AUTH_NOT_CONFIGURED` HTTP 503 hold remains active. No admin route is enabled by this patch. Real OTP delivery and initial-owner provisioning remain unconfigured and must be implemented/reviewed before removing the hold.

## Verification
Regression tests are added in `tests/admin-session-step-2h.test.js`. They have not been executed in a Node runtime in this GitHub-only session. GitHub read-back verification is required before considering this stage complete.

## Dependency
This branch is based on `security/step-2g-otp-hardening` and must remain in the ordered security PR chain.
