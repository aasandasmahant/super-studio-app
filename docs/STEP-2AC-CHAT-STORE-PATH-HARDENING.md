# Step 2AC — Chat Store Path Hardening

## Changes
- Inspect the data directory with lstat and reject symlinked or non-directory paths.
- Inspect an existing message store with lstat and reject symlinks and non-regular files.
- Enforce private directory (0700) and message-file (0600) permissions.
- Inspect lock paths without following symlinks. Existing locks, including stale-looking locks, fail closed with `CHAT_STORE_BUSY`; automatic stale-lock deletion is disabled to prevent pathname replacement races.

## Tests
- Added focused filesystem-stat validation tests for directories, regular files, and missing metadata.

## Verification
- Tests are committed but have not been executed in Termux or CI for this PR.
- Confirm permission behavior on the actual VPS filesystem before production deployment.

## Dependency and scope
This draft depends on Step 2AB, 2AA, 2Z, and 2Y in sequence. Product Home Screen and Product Discovery are unchanged.

## Remaining security limitation
The current lstat-then-open/chmod sequence is still vulnerable to a path replacement (TOCTOU) race. These checks reject ordinary symlink/non-file cases but do not provide descriptor-relative path safety. Do not treat this step as fully hardened or production-ready until file operations are anchored to a verified directory descriptor and race-tested on the target Linux filesystem.
