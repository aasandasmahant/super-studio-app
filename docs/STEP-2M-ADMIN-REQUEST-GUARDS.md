# Security Step 2M — Admin request guard primitives

## Audit finding
The privileged Express admin router remains globally blocked by a first-match HTTP 503 middleware and is not mounted by the native HTTP server. Therefore no request middleware added behind that hold can be treated as active protection today. This step adds isolated, testable guard primitives for a future reviewed activation; it does not enable or mount the admin API.

## Added
- Bounded in-memory rate limiter with expiry, Retry-After, HTTP 429, and fail-closed HTTP 503 when its key capacity is exhausted.
- Rate-limit identity uses the direct socket remote address and deliberately ignores caller-controlled X-Forwarded-For.
- JSON object-body validator rejects non-JSON requests, arrays/non-plain objects, unknown fields, missing required fields, unsupported value types, and overlong strings.
- Regression tests cover throttling, spoofed forwarded headers, capacity exhaustion, content type, schema violations, and valid requests.

## Limitations and activation requirements
- In-memory rate limiting is single-process only and resets on restart. Multi-instance production needs a shared atomic store or gateway-level rate limiting.
- This validator runs after body parsing; the HTTP server/framework must also enforce a small parser-level body-size limit before parsing.
- These helpers are not yet wired into active routes. Route-specific allowlists and thresholds must be reviewed before any route is enabled.
- The admin router remains globally HTTP 503 and unmounted; payout remains HTTP 503. Product feed/home screen unchanged.

## Verification
Tests are committed but not executed in a Node.js runtime in this GitHub-only session. GitHub read-back checks are performed before opening the draft PR.
