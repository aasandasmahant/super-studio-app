'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const SECRET = 'test-admin-session-secret-which-is-long-enough';
process.env.ADMIN_SESSION_SECRET = SECRET;
const { createSessionToken, verifySessionToken } = require('../security/admin-session.js');

test('creates and verifies a valid HMAC admin session token', () => {
  const token = createSessionToken('owner-1', 120);
  const decoded = verifySessionToken(token);
  assert.ok(decoded);
  assert.equal(decoded.sub, 'owner-1');
});

test('rejects tampered, malformed and extra-segment tokens', () => {
  const token = createSessionToken('owner-1', 120);
  assert.equal(verifySessionToken(token + 'tampered'), null);
  assert.equal(verifySessionToken('not-a-token'), null);
  assert.equal(verifySessionToken(token + '.extra'), null);
});

test('rejects expired tokens', () => {
  const payload = Buffer.from(JSON.stringify({
    sub: 'owner-1',
    exp: Math.floor(Date.now() / 1000) - 10
  })).toString('base64url');
  const signature = crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
  assert.equal(verifySessionToken(payload + '.' + signature), null);
});

test('requires a configured strong secret and bounded token lifetime', () => {
  const previous = process.env.ADMIN_SESSION_SECRET;
  delete process.env.ADMIN_SESSION_SECRET;
  assert.throws(() => createSessionToken('owner-1', 120), /ADMIN_SESSION_SECRET/);
  assert.equal(verifySessionToken('x.y'), null);
  process.env.ADMIN_SESSION_SECRET = previous;
  assert.throws(() => createSessionToken('owner-1', 30), /lifetime/);
  assert.throws(() => createSessionToken('owner-1', 90000), /lifetime/);
});
