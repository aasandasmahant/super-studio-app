# Security Step 2I — Admin deployment readiness audit

## Findings

- The declared `server.js` entrypoint is a native Node.js HTTP server, not an Express application.
- It does not mount routers from `./routes`; therefore `routes/adminAuth.js` is not reachable through the declared running entrypoint.
- The admin router retains a global HTTP 503 hold with `ADMIN_AUTH_NOT_CONFIGURED`.
- The initial owner account provisioning process is not implemented.
- Real OTP email delivery is not configured.
- The PayPal payout endpoint remains disabled with HTTP 503 and `ADMIN_API_AUTH_NOT_READY`.

## Correction applied

Updated the admin router's security-hold comment to describe the actual blockers accurately. No route was enabled, no public bootstrap endpoint was added, and the Step 2G peppered OTP helper plus Step 2H owner guards are preserved.

## Required before activation

1. Design a one-time, deployment-only owner bootstrap using a secret supplied outside source control; disable it after first owner creation.
2. Configure real OTP delivery and fail closed when required mail configuration is missing.
3. Integrate the Express router deliberately, with request body limits, secure headers, request throttling, and route-level authorization.
4. Replace local JSON state with a concurrency-safe persistent store before multi-process or VPS deployment.
5. Run integration tests for owner setup, OTP, session lifecycle, revocation, and unauthorized access.
6. Remove the 503 hold only after all prerequisites are reviewed and verified.

## Verification

Regression tests are in `tests/admin-readiness-step-2i.test.js`. GitHub read-back checks are required; full repository tests, GitHub Actions, and Termux runtime tests remain unverified.

## Safety boundary

This is a readiness audit and safe documentation correction. It does not activate admin authentication, mount the router, provision an owner, or enable payouts.
