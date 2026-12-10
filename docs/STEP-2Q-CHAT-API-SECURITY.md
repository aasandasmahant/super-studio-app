# Step 2Q — Chat API request and access hardening

## Changes
- Added a 16 KiB byte limit to the dedicated `/api/chat/messages` JSON parser.
- Rejected oversized bodies with HTTP 413, unsupported content types with HTTP 415, and malformed/non-object JSON with HTTP 400.
- Drain rejected request streams instead of destroying the client socket.
- Decode complete buffers as UTF-8 so multibyte characters are not corrupted at chunk boundaries.
- Disabled public message deletion with HTTP 503 `MESSAGE_DELETE_AUTH_NOT_READY` because the current application has no authenticated message-owner identity or authorization check. This prevents any visitor from deleting another visitor's message.
- Bounded the in-memory rate-limiter key map to 10,000 clients and periodically removes expired entries.
- Rate limiting now keys on the TCP peer address, not the caller-controlled `X-Forwarded-For` header.

## Preserved
- Chat message reading and sending remain available.
- Existing message length and text escaping validation remain in `yaschat-store.js`.
- Product Home Screen and product APIs are unchanged.
- Admin authentication and payout safety holds remain unchanged.

## Limitations
- Message deletion remains unavailable until authenticated identity and per-message ownership/role authorization are implemented.
- IP-based rate limiting is process-local and should be paired with correctly configured trusted-proxy handling and deployment-level limits in production.
- These changes do not provide end-to-end chat authentication or multi-instance rate limiting.

## Verification
- Added `tests/chat-api-security-step-2q.test.js` for source-level regression checks.
- A fresh GitHub Actions run is still required to establish runtime test status; source-level tests alone are not a CI pass.
