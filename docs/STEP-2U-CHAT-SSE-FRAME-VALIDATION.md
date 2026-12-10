# Security Step 2U — Validate and bound chat SSE event frames

## Changes
- Accept only event names containing ASCII letters, digits, underscore, and hyphen.
- Reject empty event names and names longer than 64 characters.
- Serialize payloads safely and reject circular/unserializable values.
- Enforce a 16 KiB UTF-8 limit on each complete event frame.
- Return `false` without broadcasting when an event frame is invalid.

## Preserved
- Existing `connected`, `message`, and `deleted` event names remain valid.
- Valid SSE frame format and the existing stream endpoint remain unchanged.
- Product feed, Product Home Screen, and payment/admin endpoints are untouched.
- Public chat identity remains Guest-only; message deletion remains disabled pending authenticated ownership.

## Verification
- Added Node built-in regression tests for framing, event-name injection, size limits, serialization errors, and invalid broadcast rejection.
- GitHub Actions is the authority for runtime test status; do not treat source-level assertions as a passing runtime test.
