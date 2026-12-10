# Security Step 2V — Hide unavailable chat deletion controls

## Finding
The server correctly rejects message deletion with `MESSAGE_DELETE_AUTH_NOT_READY` because authenticated message-owner identity is not integrated. The chat UI nevertheless rendered a Delete button for every message, causing a predictable failed request and exposing an action that is not available.

## Changes
- Removed the Delete button and its client-side DELETE request from the chat UI.
- Removed the now-unused delete-button CSS and stale user-input CSS selector.
- Kept server-side deletion fail-closed; no public deletion route was enabled.
- Preserved message rendering, sending, initial history loading, and live SSE updates.

## Security boundary
This change does not claim to implement ownership. Deletion must remain unavailable until a trusted server-side authenticated principal is available and each stored message is bound to that principal. Client-supplied user IDs or display names must never authorize deletion.

## Verification
- Added regression tests asserting that the UI exposes no delete action.
- Added regression tests asserting that server-side deletion still returns the fail-closed 503 response.
- Added regression tests preserving safe `textContent` rendering for message content.
- Runtime status is determined by GitHub Actions; source changes alone are not a passing test result.
