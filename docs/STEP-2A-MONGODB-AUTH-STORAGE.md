# Step 2A — MongoDB authentication storage foundation

This step introduces a native MongoDB-driver adapter using the existing `mongodb` dependency. It does not add Mongoose or change the product home screen.

## Collections and indexes
- `auth_users`: unique normalized email and sparse unique phone indexes.
- `auth_sessions`: unique SHA-256 token-hash index, TTL expiry, and user/revocation lookup index.
- `auth_challenges`: TTL expiry and user/purpose/consumption lookup indexes.

## Security properties
- Only opaque session tokens are accepted; only SHA-256 digests are persisted.
- Password hashes must use the existing scrypt format; plaintext passwords are rejected.
- Account roles and statuses are allow-listed.
- Session lookup requires an unexpired, unrevoked session and an active account.
- MongoDB URI is read from `MONGODB_URI` or `MONGO_URI`; no URI means fail-closed storage.
- The Mongo client uses a small connection pool suitable for a lightweight deployment.

## Not enabled by this step
No login endpoint, owner credential, password reset, MFA, or privileged-route authorization is enabled here. Those require a separately reviewed provisioning and verification flow. Existing Mongoose-based middleware is not silently switched to this adapter. The product home screen is unchanged.

## Configuration
Set `MONGODB_URI` (or `MONGO_URI`) and optionally `MONGO_DB_NAME` in the deployment environment. Never commit secrets.
