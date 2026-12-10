# Security Step 2Z — Strict chat history query validation

## Risk addressed
The history endpoint previously read the first occurrence of each query parameter and silently ignored unknown parameters. Duplicate parameters can be interpreted differently by clients, proxies, and application layers, creating ambiguous request semantics.

## Changes
- Accept only the documented `room`, `limit`, and `before` query parameters.
- Reject duplicate occurrences of any supported parameter with HTTP 400.
- Reject unknown query parameters with HTTP 400.
- Keep the existing default room, default page size (50), maximum page size (100), cursor format, response shape, and chronological pagination behavior.
- Do not change message authentication, guest identity, product discovery, or the product home screen.

## Tests added
- Valid single-valued query parameters.
- Duplicate room, limit, and cursor parameters.
- Unknown query parameter rejection.
- Default and maximum page-size behavior.
- Invalid room, limit, and cursor values.

## Verification status
Source and test files are committed to the Step 2Z branch. GitHub Actions and runtime tests must pass before this step is considered verified or merged. No production deployment verification is claimed.
