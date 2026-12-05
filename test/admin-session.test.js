const test = require('node:test');
const assert = require('node:assert/strict');
const { createSessionToken, verifySessionToken } = require('../security/admin-session.js');

test('creates and verifies a valid HMAC admin session token', () => {
  const token = createSessionToken('owner-1', 120);
  const decoded = verifySessionToken(token);
  assert.ok(decoded);
  assert.equal(decoded.sub, 'owner-1');
});

test('rejects tampered token and expired token', () => {
  const token = createSessionToken('owner-1', 120);
  const tampered = `${token}tampered`;
  assert.equal(verifySessionToken(tampered), null);

  const expired = createSessionToken('owner-1', -10);
  assert.equal(verifySessionToken(expired), null);
});
