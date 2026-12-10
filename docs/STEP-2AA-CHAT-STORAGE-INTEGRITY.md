# Step 2AA — Chat Storage Integrity

## Changes
- Require stored message timestamps to use canonical ISO-8601 UTC output.
- Validate message collections as a whole, rejecting duplicate message IDs.
- Apply collection validation on both JSON-store reads and writes, preventing ambiguous pagination cursors from entering or persisting in the store.
- Preserve the existing 1,000-message retention limit and atomic-file-write approach.

## Tests added
- Canonical and non-canonical timestamp cases.
- Unique and duplicate message IDs.
- Invalid records and the maximum store size.

## Verification status
- Tests are committed but have not been executed in a runtime in this change.
- No claim is made that GitHub Actions or Termux tests passed.
- Review and merge Step 2Z before merging this dependent change.

## Scope
- Chat storage only. Product discovery and the product home screen are not modified.
