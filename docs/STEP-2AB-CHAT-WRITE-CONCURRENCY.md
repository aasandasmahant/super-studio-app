# Step 2AB — Chat Write Concurrency Protection

## Changes
- Added a filesystem exclusive-create lock around the read/append/write transaction.
- Routed POST message persistence through one append operation so concurrent server processes cannot silently overwrite one another's latest messages.
- A currently held lock returns a controlled CHAT_STORE_BUSY response instead of performing an unsafe write.
- Existing locks, including stale-looking locks, fail closed with `CHAT_STORE_BUSY`; automatic stale-lock deletion is disabled because pathname-based deletion can race with a replacement lock.
- After confirming no writer is active, an operator may remove an orphaned lock during controlled maintenance; do not automatically unlink it in request handling.
- Preserved atomic temp-file replacement and the 1,000-message retention cap.

## Tests
- Added boundary tests for stale-lock age and invalid timestamps.

## Verification
- Tests are committed but have not been executed in Termux or CI for this PR.
- Review the lock recovery behavior on the target VPS filesystem before production rollout.
- This step depends on Step 2AA, then Step 2Z and Step 2Y in sequence.

## Scope
Chat message persistence only. Product discovery and the product home screen are unchanged.
