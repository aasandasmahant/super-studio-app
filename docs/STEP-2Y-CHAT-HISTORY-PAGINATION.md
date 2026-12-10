# Security Step 2Y — Bounded cursor pagination for chat history

## Changes
- Added cursor-based history pagination using the existing immutable message ID.
- Default page size is 50; maximum page size is 100.
- Pages preserve chronological order and return `hasMore` and `nextCursor`.
- Cursor values are validated and unknown cursors return a 400-level API error.
- Room names are strictly validated rather than silently truncated.
- Existing GET endpoint and default room remain compatible; callers that omit cursor still receive the latest page.

## Verification
- Added tests for bounded newest-page retrieval, previous-page cursor behavior, no duplicates, room isolation, invalid cursors, and page-size constants.
- GitHub Actions must pass before this step is considered complete.
