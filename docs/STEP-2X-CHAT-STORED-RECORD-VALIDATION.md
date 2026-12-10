# Security Step 2X — Validate persisted chat message records

## Finding
The chat store previously checked only that the JSON file contained a messages array. Malformed or unexpected records could therefore be returned by the history API and propagated to live clients.

## Changes
- Added a strict stored-message validator for message IDs, room names, display-name and text types/lengths, timestamps, and allowed keys.
- Reject the entire stored dataset with the existing fail-closed storage error if any record is invalid.
- Export the validator for direct unit testing and validate records before both loading and saving.
- Bound the loaded record count to the existing 1,000-message retention limit.
- Preserve existing legacy records with a string display name, including the current AasanDas record, while new unauthenticated messages continue to use Guest.

## Verification
- Added unit tests for current legacy and Guest records, malformed IDs, invalid rooms, missing/oversized text, invalid timestamps, unexpected fields, and oversized IDs.
- GitHub Actions result is authoritative for the final test status; the initial CI run exposed a missing module export, which was corrected in the follow-up commit.
