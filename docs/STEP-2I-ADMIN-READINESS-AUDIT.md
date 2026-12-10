# Security Step 2I — Admin deployment readiness audit

## Findings
- The repository entrypoint `server.js` is a native Node.js HTTP server, not an Express application.
- It explicitly does not mount routers from `./routes`; therefore `routes/adminAuth.js` is not currently reachable through the running server.
- The admin router itself retains a global HTTP 503 hold with `ADMIN_AUTH_NOT_CONFIGURED`.
- The initial owner account provisioning process is not implemented.
- Real OTP email delivery is not configured.
- The PayPal payout endpoint remains disabled with HTTP 503 and `ADMIN_API_AUTH_NOT_READY`.

## Step 2I correction
Updated the admin router's security-hold comment to describe the actual blockers accurately: missing server mounting, missing secure initial-owner provisioning, and missing real OTP delivery. No route was enabled and no public bootstrap endpoint was added.

## Required before activation
1. Design a one-time, deployment-only owner bootstrap using a secret supplied outside source control; it must be disabled after first owner creation.
2. Configure real OTP delivery and fail closed when required mail configuration is missing.
3. Integrate the Express router deliberately, with body limits, secure headers, request throttling, and route-level authorization.
4. Replace local JSON state with a concurrency-safe persistent store before multi-process or VPS deployment.
5. Run integration tests for owner setup, OTP, session lifecycle, revocation, and unauthorized access.
6. Remove the 503 hold only after all prerequisites are reviewed and verified.

## Verification
Static regression tests are added in `tests/admin-readiness-step-2i.test.js`. GitHub read-back checks are required; tests have not been executed in a Node runtime in this GitHub-only session.

## Safety boundary
This is a readiness audit and safe documentation correction. It does not activate admin authentication, mount the router, provision an owner, or enable payouts.
