# Stage 4 — Server Bootstrap and Readiness

## Goal
Stabilize the existing Node/Express entry point without changing the active YouTube-style Home screen, restoring the removed B2 screen, or adding video feeds/calling.

## Changes in this stage
- Replaced the duplicate `app.listen()` declarations with one listener.
- The listener starts only when `server.js` is executed directly; importing the app for tests does not bind a port.
- Database connection failure is reported but does not crash the app's public health endpoints.
- Added a self-test for the real public endpoints: `/health`, `/api/status`, and `/api/public-config`.
- Exported `{ app, startServer }` for future integration tests.
- Added Node built-in tests for syntax, one-listener startup structure, and self-test endpoint selection.

## Run in Termux
```bash
npm test
node server.js --self-test
```

## Acceptance criteria
- `node --check server.js` succeeds.
- `npm test` passes.
- `node server.js --self-test` returns PASS for the three public readiness endpoints and exits with status 0.
- Exactly one HTTP listener is created.

## Not claimed complete
This stage does not make authentication, payments, owner administration, referrals, commissions, chat persistence, or notifications production-ready. Existing payment/owner routes still need an authentication and authorization audit before they can be exposed in production. A passing self-test is not a production-readiness certification.
