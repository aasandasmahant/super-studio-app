# Chat Step 1 — Unified Architecture Foundation

**Repository:** `aasandasmahant/super-studio-app`  
**Owner / author:** Aasan Das Mahant  
**Target baseline:** `main`  
**Working branch:** `chat/step-1-unified-architecture`

## Scope

This step is an additive, read-only audit foundation. It deliberately does not replace the existing home screen, delete legacy chat files, migrate user data, or claim production readiness.

## Initial source findings

The inspected source tree contains several overlapping chat implementations:

- `server.js`: native Node.js HTTP server, a legacy `/api/chat/message` handler and JSON-backed state.
- `chat-module.js`: Express-style route registration and a separate message/group store.
- `yaschat-routes.js`: another chat API layer.
- `yaschat-live.js`: browser chat UI and live-transport client.
- `models/ChatAdmin.js` and `routes/chatAdmin.js`: chat moderation/admin state and routes.
- `routes/user-auth-routes.js`: currently contains a fail-closed 503 guard; authenticated chat is therefore not established by this router.

These findings mean the modules must not simply be concatenated or mounted blindly. In particular, the native HTTP server and Express-style router registration need one deliberate integration boundary.

## Architecture decisions for the next steps

1. **One transport boundary:** retain one HTTP server and mount one clearly defined chat router/handler through it. Do not register routes against an undefined `app`.
2. **One canonical message service:** route handlers, real-time delivery and admin moderation must use the same message service and persistence adapter.
3. **Identity from verified sessions:** never trust a client-supplied sender/user ID as authentication.
4. **Real-time delivery after persistence:** persist and validate a message first, then broadcast the saved message to authorized room members.
5. **Compatibility before removal:** inventory and test existing endpoints before deprecating duplicate handlers; preserve the product home screen and existing user data.
6. **Production gates:** secure authentication, authorization, rate limits, input validation, output encoding, upload controls, retention/backup, observability and automated integration tests are required before release.

## Step 1 deliverables

- `scripts/chat-architecture-audit.js`: dependency-free, read-only static audit.
- `npm run audit:chat`: repeatable local audit command.
- This document: findings and integration contract.

## Run locally

```bash
npm run audit:chat
```

The audit prints source-file presence and static risk indicators. It is not a runtime test and does not prove that messaging, SSE, authentication or admin routes work.

## Acceptance criteria

- [x] Work is isolated on a feature branch.
- [x] Audit is read-only and uses Node.js built-ins only.
- [x] Existing product home screen and legacy data are untouched.
- [x] Findings and architecture constraints are documented.
- [ ] Run the audit on the user's Termux checkout.
- [ ] Add automated route-level and multi-user integration tests.
- [ ] Approve a single transport, auth and persistence design before implementation.

## Explicitly out of scope

No message schema migration, route deletion, admin-key rotation, auth implementation, WebSocket/SSE rewrite, media upload or calling feature is claimed as completed in Step 1.
