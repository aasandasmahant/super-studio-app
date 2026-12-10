# Security Step 2G — OTP hardening

## Changes

- OTP challenges persist an HMAC-SHA-256 digest bound to the challenge ID, never the plaintext OTP.
- HMAC uses the server-only `ADMIN_OTP_PEPPER`; it must contain at least 32 bytes and is never committed to the repository.
- OTP comparison uses `crypto.timingSafeEqual`.
- The helper rejects malformed challenge IDs and anything other than a six-digit OTP.
- OTP expiry rejects malformed/non-finite timestamps and rejects at the expiry boundary.
- Invalid OTP submissions increment a per-challenge counter; the challenge is deleted after five invalid attempts.
- Successful verification consumes the challenge before creating a session, preventing replay.

## Required deployment configuration

Generate a unique secret outside the repository, for example with `openssl rand -hex 32`, and set it as `ADMIN_OTP_PEPPER` in the server's secret environment. Do not put the value in source code, GitHub commits, client-side configuration, or logs. If it is absent or shorter than 32 bytes, OTP hashing fails closed.

## Safety boundary

The existing router-wide HTTP 503 hold (`ADMIN_AUTH_NOT_CONFIGURED`) is unchanged. Admin authentication remains unavailable until persistent storage, owner authorization, CSRF protection, rate limiting, audit logging, and real OTP delivery are configured and independently verified. This patch does not enable admin routes.

## Verification

Tests in `tests/admin-session-step-2g.test.js` now exercise the HMAC helper, challenge binding, malformed input rejection, weak/missing pepper rejection, attempt limit, expiry, one-time challenge consumption, and the existing 503 hold. GitHub Actions and a dependency-backed full test run must still pass before merge or production use.

## Dependency

This branch is based on `security/step-2f-session-validation`; preserve the ordered security PR chain. Do not merge this branch directly to the default branch out of order.
