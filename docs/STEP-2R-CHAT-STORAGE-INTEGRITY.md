# Step 2R — Chat message storage integrity

## Changes
- Create the chat data directory with restrictive owner-only permissions (0700) and the initial store file with owner-only permissions (0600).
- Replace direct writes to the live JSON file with a unique same-directory temporary file, file flush, and atomic rename.
- Flush the containing directory where supported so the rename is more durable across abrupt restarts.
- Clean up temporary files when a write fails.
- Treat malformed JSON or an invalid store shape as `CHAT_STORE_UNAVAILABLE`; do not silently return an empty list and overwrite potentially recoverable messages.
- Return controlled HTTP 503 responses for chat reads and writes when storage is unavailable.
- Preserve the existing 1,000-message retention cap and 500-character message limit.

## Preserved
- Chat message API paths and successful response shapes remain unchanged.
- Product Home Screen and product APIs remain unchanged.
- Message deletion remains disabled until authenticated ownership checks exist.
- Admin authentication and payout safety holds remain unchanged.

## Limitations
- Atomic rename protects file replacement from partial writes, but JSON file storage is still single-process/single-host storage; it is not a transactional multi-instance database.
- This does not implement a MongoDB adapter. The current MongoDB auto-connect hook does not route message reads/writes through MongoDB.
- A fresh CI run is required after this commit before claiming the latest branch is fully test-passing.
