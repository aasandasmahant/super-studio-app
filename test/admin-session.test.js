const test = require('node:test');
const assert = require('node:assert/strict');

const TEST_SECRET = 'test-only-admin-session-secret-32-bytes-minimum';
process.env.ADMIN_SESSION_SECRET = TEST_SECRET;

const { createSessionToken, verifySessionToken } = require('../security/admin-session.js');

test('creates and verifies a valid HMAC admin session token', () => {
  const token = createSessionToken('owner-1', 120);
  const decoded = verifySessionToken(token);
  assert.ok(decoded);
  assert.equal(decoded.sub, 'owner-1');
  assert.ok(decoded.exp > Math.floor(Date.now() / 1000));
});

test('rejects tampered, malformed, and expired tokens', () => {
  const token = createSessionToken('owner-1', 120);
  assert.equal(verifySessionToken(token + 'tampered'), null);
  assert.equal(verifySessionToken('not-a-token'), null);
  assert.equal(verifySessionToken(token + '.extra'), null);

  const expired = createSessionToken('owner-1', 1);
  const payload = tokenPayload(expired);
  const expiredPayload = Buffer.from(JSON.stringify({
    sub: 'owner-1',
    exp: Math.floor(Date.now() / 1000) - 1
  })).toString('base64url');
  const crypto = require('node:crypto');
  const signature = crypto.createHmac('sha256', TEST_SECRET).update(expiredPayload).digest('base64url');
  assert.equal(verifySessionToken(expiredPayload + '.' + signature), null);
  assert.ok(payload);
});

test('requires an explicitly configured strong secret', () => {
  const original = process.env.ADMIN_SESSION_SECRET;
  try {
    delete process.env.ADMIN_SESSION_SECRET;
    assert.throws(() => createSessionToken('owner-1'), /ADMIN_SESSION_SECRET/);
    assert.equal(verifySessionToken('eyJzdWIiOiJvd25lci0xIiwiZXhwIjo5OTk5OTk5OTk5fQ.fake'), null);
    process.env.ADMIN_SESSION_SECRET = 'too-short';
    assert.throws(() => createSessionToken('owner-1'), /at least 32 bytes/);
  } finally {
    process.env.ADMIN_SESSION_SECRET = original;
  }
});

test('rejects missing admin identity and invalid token lifetime', () => {
  assert.throws(() => createSessionToken(), /adminId/);
  assert.throws(() => createSessionToken('owner-1', 0), /ttlSeconds/);
  assert.throws(() => createSessionToken('owner-1', 28801), /ttlSeconds/);
});
 
function tokenPayload(token) {
  return token.split('.')[0];
}
