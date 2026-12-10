# Security Step 2K — Admin state storage integrity

## Changes
- Serialize writes with an exclusive lock file; a second writer fails closed with `ADMIN_STATE_WRITE_LOCKED` rather than racing the first writer.
- Detect on-disk changes since the process loaded its admin state. A stale process now fails with `ADMIN_STATE_CONCURRENT_MODIFICATION` rather than silently overwriting another process's newer state.
- Use a unique, exclusive temporary file per process/write instead of a shared `.tmp` path.
- Write with restrictive file permissions, fsync the temporary file, then atomically rename it into place.
- Attempt to fsync the storage directory after rename for improved crash durability.
- Remove abandoned temporary files when a write fails.
- Validate the shape of security-critical state collections during load; malformed JSON or collection types fail closed.

## Important limitation
The exclusive lock is held only during each synchronous write. If a process crashes while holding it, an operator must verify that no writer remains and remove the stale lock file before retrying. This is conflict detection, not a multi-process transaction database. A concurrent write is rejected; because this module currently loads state once per process, restart the process to reload state before retrying. Existing callers do not yet implement automatic reload/retry. For high-traffic multi-instance production deployments, move admin state to a transactional database with unique constraints and transactions before enabling admin authentication.

## Preserved safety holds
- Admin Express router remains globally disabled with HTTP 503.
- Native HTTP server still does not mount the admin router.
- Payout endpoint remains HTTP 503.
- Product feed and home screen are not changed.

## Verification
Static regression checks have been added to `tests/owner-bootstrap-step-2j.test.js`. They have not been executed in a Node.js runtime in this GitHub-only session. GitHub read-back verification is performed before opening the draft PR.
