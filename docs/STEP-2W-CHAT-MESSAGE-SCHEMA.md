# Security Step 2W — Strict chat message payload schema

## Finding
The public chat message builder previously coerced arbitrary values to strings and silently accepted extra properties. Room names were also sanitized and truncated rather than validated, which could produce surprising room identifiers. Client identity fields were ignored but not explicitly rejected.

## Changes
- Require a JSON object payload.
- Require message text to be a string; reject numbers, arrays, objects, booleans, and null instead of coercing them.
- Permit only `text`, legacy `message`, and optional `room` fields; reject identity/role and unknown fields.
- Reject simultaneous `text` and `message` aliases.
- Validate room names as 1–32 ASCII letters, digits, underscores, or hyphens; default to `general`.
- Preserve the 500-character message limit and fixed unauthenticated display name `Guest`.

## Security boundary
This does not add authentication or establish user ownership. It rejects caller-supplied identity and role claims. Message deletion remains disabled until a trusted authenticated principal is integrated.

## Verification
Added unit tests for accepted payloads, type coercion attempts, identity spoofing fields, unknown fields, room validation, alias ambiguity, and message length boundaries. GitHub Actions determines final pass/fail status.
