# Security Step 2T — Bound live chat stream resources

## Changes
- Limit concurrent public Server-Sent Events chat connections to 100.
- Return HTTP 503 with `CHAT_STREAM_CAPACITY` and a retry hint when the limit is reached.
- Track keepalive timers per connection and clear them on response close or error.
- Remove clients when a response write reports backpressure, rather than retaining slow consumers indefinitely.
- Disable proxy buffering for the event stream where the proxy honors `X-Accel-Buffering: no`.

## Preserved
- Chat message read/send API behavior and message format are unchanged.
- Message deletion remains disabled until authenticated ownership checks exist.
- Product feed, Product Discovery endpoints, and Product Home Screen are unchanged.
- Admin authentication and payout fail-closed holds are unchanged.

## Limitations
- The cap is per Node.js process; multiple instances need a shared connection limit at the reverse proxy or gateway.
- This does not add private chat, user authentication, or multi-instance pub/sub.
- The stream remains public and carries public chat events.

## Verification
- Added a Node built-in test for connection cap, cleanup, backpressure handling, and the existing deletion hold.
- GitHub source read-back confirms the patch contents; runtime test status must come from GitHub Actions.
