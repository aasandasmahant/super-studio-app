# Security Step 2D — Server startup and route-mount audit

**Status:** Audit and low-risk cleanup completed. No privileged Express router was enabled.

## Confirmed active entrypoint

- `package.json` declares `server.js` as `main` and `npm start` runs `node server.js`.
- `start-yaschat-vps.sh` also starts `node server.js`.
- `server.js` creates a native Node.js `http.createServer`; it does not create an Express application.
- The old `registerChatRoutes(app)` call was guarded by `typeof app !== 'undefined'`, but no `app` was created in this file. It was a dead no-op. The unused import and call were removed and the boundary is now explicit.

## Route-mount findings

- The 14 legacy Express admin routers protected in Step 2C are not imported or mounted by the declared `server.js` entrypoint.
- `routes/adminAuth.js` is also not mounted by this entrypoint and remains behind its own 503 hold.
- `chat-module.js` exposes `registerChatRoutes(app)`, but the active native server does not create an Express app. Its group, message, referral and payout-request routes therefore are not activated by this call path.
- This is not proof that the routers are unused by every possible launcher. It means their use through the declared npm/VPS entrypoint is not established.

## Conflicting / alternate launch paths

- `essential_parts/server.js` is a separate native HTTP server with a different set of APIs and an insecure development fallback in its admin secret helper. Do not use it as a production entrypoint.
- `monetization_server.js` creates a separate Express app and listens on port 3000. It is not the package's declared main entrypoint.
- `start-3000.sh` changes directory to `$HOME/super-studio-fresh`, which may be a different checkout from this repository. It must not be treated as proof that this repository's current `server.js` is running.

## Safe changes

- Removed the unused `registerChatRoutes` import and the no-op call with an undefined `app` from `server.js`.
- Added a regression audit test that records the current entrypoint boundary and prevents silently assuming the Express admin routers are mounted.

## Remaining blockers

1. Choose one supported production server architecture (native HTTP or Express) and one authoritative launcher.
2. If migrating to Express, port the current native HTTP endpoints without changing existing product/chat behavior, then mount each router behind authentication and role authorization.
3. Keep all admin routers fail-closed until persistent owner authentication, real OTP delivery, CSRF protection, permission checks and audit logging are implemented.
4. Audit the alternate server files and launcher scripts before deleting or consolidating them.
5. Run the full repository test suite and device/Termux smoke tests after the chosen server architecture is integrated.

**Verification:** the changed `server.js` was fetched back from the branch. This audit did not run the full dependency-backed application or Termux. No live routes were enabled and no production secrets were added.
