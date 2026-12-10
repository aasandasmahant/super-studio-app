# Security Step 2O — Standard test command

## Scope
This step makes the existing Node.js regression suite discoverable through the standard npm workflow. It does not activate or mount privileged routes.

## Changes
- Added `npm test` using Node's built-in test runner: `node --test` (automatic discovery across the repository's test directories).
- Updated the Step 2N regression assertion to require the new test command.

## Safety holds preserved
- Admin router remains fail-closed with HTTP 503 and is not mounted by the active native HTTP server.
- Owner bootstrap remains offline-only.
- PayPal payout remains disabled with HTTP 503.
- Product feed and Product Discovery Home Screen remain unchanged.

## Verification limits
GitHub branch read-back can confirm the committed file contents, but it does not execute Node.js tests. Runtime test results must be obtained from a Node.js environment or GitHub Actions before treating the suite as passing.
