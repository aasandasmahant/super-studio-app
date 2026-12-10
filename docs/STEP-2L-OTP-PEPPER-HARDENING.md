# Security Step 2L — Admin OTP pepper hardening

## Changes
- Replace the unkeyed SHA-256 OTP digest with HMAC-SHA-256.
- Require a server-only `ADMIN_OTP_PEPPER` containing at least 32 UTF-8 bytes; no default, generated fallback, or source-controlled secret is provided.
- Bind the digest to both the challenge ID and six-digit OTP.
- Keep constant-time digest comparison and fail verification closed when the pepper is missing or malformed.
- OTP request and verification handlers return HTTP 503 with `ADMIN_OTP_SECRET_NOT_CONFIGURED` if the secret is absent or too short.
- Add regression tests for missing/short pepper, challenge binding, wrong OTP, wrong pepper, and malformed values.
- Add a blank environment-variable placeholder only; operators must supply a securely generated secret through deployment secret management.

## Deployment and compatibility
Set `ADMIN_OTP_PEPPER` to a randomly generated secret of at least 32 bytes in the server's secret manager before OTP routes are ever enabled. Never commit the actual value or print it in logs. Existing OTP hashes created with the previous unkeyed SHA-256 format will not verify after this change; this is safe because the admin router remains globally disabled and real OTP email delivery is not configured. Any pending challenges should be discarded during a future controlled activation.

## Preserved safety holds
- Admin Express router remains globally disabled with HTTP 503.
- Native HTTP server still does not mount the admin router.
- Payout endpoint remains HTTP 503.
- Product feed and YouTube-style product home screen are untouched.

## Verification
The new Node.js test file is committed but has not been executed in a Node.js runtime in this GitHub-only session. GitHub read-back checks are performed before opening the draft PR.
