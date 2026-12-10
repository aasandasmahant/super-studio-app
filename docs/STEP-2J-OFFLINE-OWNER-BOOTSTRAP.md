# Security Step 2J — Offline initial owner bootstrap

## Implemented
- Added a dedicated offline bootstrap helper and CLI script; no HTTP route is created.
- Requires explicit `ADMIN_BOOTSTRAP_CONFIRM=CREATE_FIRST_OWNER`.
- Requires owner name, valid email, and a 14–128 character password supplied through environment variables, not source code or command-line arguments.
- Stores only a salted scrypt password hash; never stores or prints the password.
- Refuses to create another owner if any owner record already exists, including inactive records.
- Uses an exclusive filesystem lock before loading state to prevent two bootstrap processes from creating competing first-owner records.
- Marks the first owner email as unverified; real OTP delivery and email verification are still required before normal admin login should be enabled.
- Writes a security audit event when the persistent state supports login logs.

## Offline-only usage
Run the script from a trusted deployment shell with `ADMIN_BOOTSTRAP_CONFIRM`, `ADMIN_OWNER_NAME`, `ADMIN_OWNER_EMAIL`, and `ADMIN_OWNER_PASSWORD` set in the process environment. Do not put secrets in Git, shell history, URLs, source files, or screenshots. Remove the variables immediately after the one-time operation. If the process crashes and leaves the lock file behind, verify no bootstrap process is running before removing the stale lock.

## Not enabled
- No Express route or public endpoint was added.
- The admin router's global 503 hold remains in place.
- The native HTTP server does not mount the admin router.
- Payouts remain disabled.

## Verification
Regression tests are added in `tests/owner-bootstrap-step-2j.test.js`. GitHub read-back verification is required; tests have not been executed in a Node runtime in this GitHub-only session.

## Remaining prerequisites
Real OTP mail delivery, owner email verification, secure deployment secret handling, concurrency-safe storage/locking, admin router integration, and end-to-end tests remain required before enabling admin authentication.
