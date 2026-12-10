# Security Step 2J — Offline initial owner bootstrap

## Implemented

- Added an offline-only helper and CLI; no HTTP route is created.
- Requires explicit `ADMIN_BOOTSTRAP_CONFIRM=CREATE_FIRST_OWNER`.
- Requires owner name, valid email, and a 14–128 character password from environment variables, not source code or command-line arguments.
- Stores only a salted scrypt password hash; never stores or prints the password.
- Refuses to create another owner if any owner record already exists, including inactive records.
- Refuses to reuse an email already assigned to another staff account.
- Acquires an exclusive filesystem lock before loading persistent state.
- Retains the lock marker after success instead of unlinking it by pathname; this avoids a lock-replacement race and prevents accidental reruns.
- Marks the first owner's email unverified; actual email verification and OTP delivery remain prerequisites before normal admin login.
- Writes an audit event when login logs are available.

## Offline-only usage

Run `node scripts/bootstrap-owner.js` from a trusted deployment shell with `ADMIN_BOOTSTRAP_CONFIRM`, `ADMIN_OWNER_NAME`, `ADMIN_OWNER_EMAIL`, and `ADMIN_OWNER_PASSWORD` injected into the process environment by a secure secret mechanism. Do not put secrets in Git, shell history, URLs, source files, or screenshots. Remove the variables from the deployment configuration after the one-time operation.

The marker `storage/admin-owner-bootstrap.lock` is intentionally retained after success. If bootstrap fails or the process crashes, inspect the admin state and confirm no bootstrap process is active before an operator removes the marker. Never automatically delete this lock by pathname.

## Not enabled

- No Express route or public endpoint was added.
- The admin router's global 503 hold remains in place.
- The native HTTP server does not mount the admin router.
- Payouts remain disabled.

## Verification

Regression tests in `tests/owner-bootstrap-step-2j.test.js` cover one-owner enforcement, password hashing, explicit confirmation, duplicate email rejection, lock-marker retention, and the absence of an HTTP bootstrap route. Full repository tests, GitHub Actions, and Termux runtime tests remain required before merge or production use.

## Remaining prerequisites

Real OTP mail delivery, owner email verification, secure deployment secret handling, concurrency-safe persistent storage, admin router integration, and end-to-end tests remain required before enabling admin authentication.
