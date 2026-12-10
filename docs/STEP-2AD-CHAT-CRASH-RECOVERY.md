# Step 2AD — Chat Crash Recovery and Lock Ownership

## Changes
- Assign each chat writer a cryptographically random lock ownership token.
- Verify lock file inode identity and ownership metadata before writing the message store.
- Abort the write with CHAT_STORE_LOCK_LOST if ownership is no longer valid.
- Release a lock only when the current process still owns the same lock file, avoiding unconditional deletion of another writer's lock.
- Return a controlled service-unavailable response when lock ownership is lost.

## Tests
- Added tests for valid lock records, mismatched tokens, malformed metadata, and unsafe process IDs.

## Verification
- Tests are committed but have not been executed in CI or Termux for this PR.
- This filesystem lock is a lightweight single-host coordination mechanism; it is not a distributed lock for multiple VPS hosts or network filesystems.
- Crash recovery and stale-lock races require validation on the target deployment filesystem.

## Dependency
Draft PR depends on Step 2AC, 2AB, 2AA, 2Z, and 2Y in order. Product Home Screen and Product Discovery are unchanged.
