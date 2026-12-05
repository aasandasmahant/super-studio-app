'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const auth = require('../security/auth-primitives');

test('registration policy never accepts a client-selected privileged role', () => {
  // The route intentionally writes role=user and never reads body.role.
  const source = require('fs').readFileSync(require.resolve('../routes/auth'), 'utf8');
  assert.match(source, /role:\s*'user'/);
  assert.doesNotMatch(source, /role:\s*body\.role/);
});

test('auth primitives produce non-reversible password hashes and opaque session tokens', async () => {
  const hash = await auth.hashPassword('StrongPassword123');
  assert.notEqual(hash, 'StrongPassword123');
  assert.equal(await auth.verifyPassword('StrongPassword123', hash), true);
  assert.equal(await auth.verifyPassword('WrongPassword123', hash), false);
  const token = auth.createOpaqueToken(32);
  assert.equal(token.length >= 40, true);
  assert.notEqual(auth.digestSecret(token), token);
});
