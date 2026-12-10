# Security Step 2S — Prevent chat display-name spoofing

## Finding
The active `/api/chat/messages` endpoint accepted `user` or `sender` directly from the request body and persisted it as the message display name. The chat page also exposed an editable name field. Because user login is deliberately held at HTTP 503 and the session middleware is not mounted on this native HTTP server, the supplied name was not a verified account identity.

## Change
- New messages from the active public chat API are labelled `Guest` by the server.
- The active chat page no longer asks for a display name and sends only message text.
- Client-supplied `user` and `sender` values are ignored by the message builder.
- Existing message deletion remains disabled until authenticated ownership checks exist.
- Added regression tests for name-spoofing prevention.

## Scope and limitations
- This endpoint remains a public community chat: message history and live events are not private or user-scoped.
- This step does not claim account login, private conversations, verified user identity, or message ownership.
- The Express `chat-module.js` group/referral routes are not mounted by the active `server.js` entrypoint and are not changed here.
- User authentication routes remain unavailable with `AUTH_NOT_CONFIGURED`; no client-provided identifier is treated as authentication.
- Existing historical messages are not rewritten. Their stored display names may have originated from earlier client input.

## Verification
- Added source-level regression tests under `tests/chat-identity-step-2s.test.js`.
- GitHub Actions will run the complete Node.js test suite after this commit.
- Product feed, product endpoints, and Product Home Screen are unchanged.
