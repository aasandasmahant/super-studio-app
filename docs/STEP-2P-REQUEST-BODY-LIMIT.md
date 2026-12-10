# Step 2P — Native HTTP request-body limits

## Changes
- Added a 64 KiB maximum for request bodies handled by the native Node.js HTTP server.
- Count incoming bytes before retaining chunks; reject oversized payloads with HTTP 413 and `REQUEST_BODY_TOO_LARGE`.
- Drain the remaining request stream after rejecting an oversized body so the server does not leave the request paused.
- Assemble accepted chunks as a Buffer before UTF-8 decoding, avoiding corruption when a multibyte character is split across network chunks.
- Reject malformed JSON and non-object JSON with HTTP 400 and `INVALID_REQUEST_BODY`.
- Route both existing JSON body consumers (bookmark toggle and chat message) through controlled error handling.

## Safety boundaries
- The existing public Product Home Screen and product endpoint are unchanged.
- Admin authentication remains disabled with its existing HTTP 503 hold.
- Payouts remain disabled until the required authentication and payment controls are verified.
- This is a single-process request parsing hardening change; it does not claim to add a reverse-proxy or deployment-wide request limit.

## Verification
- Added `tests/request-body-limit-step-2p.test.js` to assert the byte limit, overflow handling, JSON validation, UTF-8-safe assembly, and coverage of all current request-body call sites.
- Updated four pre-existing regression tests to match the actual native HTTP server, HMAC OTP helper, and atomic admin-state storage implementation.
- GitHub Actions runtime verification has not yet been observed for the latest commits. Do not treat these changes as CI-passing until a fresh run completes.
