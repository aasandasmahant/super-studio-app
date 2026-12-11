const test = require('node:test');
const assert = require('node:assert/strict');
const auth = require('../security/auth-primitives');

test('normalizes email without accepting non-string values', () => {
  assert.equal(auth.normalizeEmail('  TEST@Example.COM '), 'test@example.com');
  assert.equal(auth.normalizeEmail(null), '');
});

test('enforces password policy', () => {
  assert.equal(auth.validatePassword('Short1!').ok, false);
  assert.equal(auth.validatePassword('StrongPassword123').ok, true);
});

test('hashes passwords and verifies only the matching password', async () => {
  const encoded = await auth.hashPassword('StrongPassword123');
  assert.equal(encoded.startsWith('scrypt$16384$8$1$'), true);
  assert.equal(auth.isSupportedPasswordHash(encoded), true);
  assert.equal(await auth.verifyPassword('StrongPassword123', encoded), true);
  assert.equal(await auth.verifyPassword('WrongPassword123', encoded), false);
});

test('rejects malformed, truncated, and non-canonical scrypt hashes', () => {
  assert.equal(auth.isSupportedPasswordHash('scrypt$hash'), false);
  assert.equal(auth.isSupportedPasswordHash('scrypt$16384$8$1$short$short'), false);
  assert.equal(auth.isSupportedPasswordHash('scrypt$32768$8$1$AAAAAAAAAAAAAAAAAAAAAA$' + 'A'.repeat(86)), false);
  assert.equal(auth.isSupportedPasswordHash(null), false);
});

test('creates opaque tokens and one-way digests', () => {
  const token = auth.createOpaqueToken();
  assert.equal(token.length >= 40, true);
  assert.notEqual(auth.digestSecret(token), token);
  assert.equal(auth.createNumericCode().length, 6);
});
