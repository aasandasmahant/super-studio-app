# Stage 6 — Secure user authentication

## Added
- Public registration creates only the `user` role; the request cannot choose a role.
- Passwords use the existing scrypt password primitive; plaintext passwords are never stored.
- Login creates a random opaque session token; MongoDB stores only its SHA-256 digest.
- Session cookies are HttpOnly, SameSite=Lax, seven-day expiry, and Secure in production.
- Authenticated profile endpoint: `GET /api/auth/me`.
- Logout revokes the persistent session and clears its cookie.
- CSRF bootstrap endpoint: `GET /api/auth/csrf`; mutating auth endpoints require the signed CSRF cookie and matching `X-CSRF-Token` header.
- Registration/login have basic per-process rate limits.

## Required environment
- `MONGO_URI` (or `MONGODB_URI`) must point to MongoDB.
- `CSRF_SECRET` must be a random secret of at least 32 characters.
- Set `NODE_ENV=production` behind HTTPS so session/CSRF cookies receive Secure.

## Important boundaries
- Registration always assigns `role=user`; no public owner/admin creation or role changes exist.
- This stage does not implement email/phone OTP delivery, password reset, account verification, distributed rate limiting, or owner provisioning.
- Privileged routes remain fail-closed under the Stage 5 guard.
- Run `npm run auth:indexes` once against the configured MongoDB database before production use.
- Do not deploy without HTTPS, backups, configured secrets, and runtime tests.
