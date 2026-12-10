# Security Step 2G — OTP hardening

## Changes
- OTP challenges now persist `otpHash`, derived from the challenge ID and OTP, instead of the plaintext OTP.
- OTP hash comparison uses `crypto.timingSafeEqual`.
- OTP expiry rejects malformed/non-finite timestamps and rejects at the expiry boundary.
- Invalid OTP submissions increment a per-challenge counter.
- The challenge is deleted after the configured maximum of five invalid attempts.
- Successful verification continues to consume the challenge before creating a session, preventing replay.

## Safety boundary
The existing router-wide HTTP 503 hold (`ADMIN_AUTH_NOT_CONFIGURED`) is unchanged. Admin authentication remains unavailable until persistent storage, owner authorization, and real OTP delivery are configured and independently verified. This patch does not enable the admin routes.

## Verification
Static regression tests are added in `tests/admin-session-step-2g.test.js`. They have not been executed in a Node runtime in this GitHub-only session. Review and runtime testing are still required before merge or production use.

## Dependency
This branch is based on `security/step-2f-session-validation`; preserve the existing ordered security PR chain. Do not merge this branch directly to the default branch out of order.
