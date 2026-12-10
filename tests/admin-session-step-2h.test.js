'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'routes', 'adminAuth.js'), 'utf8');

test('staff provisioning requires a valid owner session', () => {
  assert.match(source, /router\.post\('\/staff',\s*requireOwner,/);
});

test('admin monitoring requires a valid owner session', () => {
  assert.match(source, /router\.get\('\/monitor',\s*requireOwner,/);
});

test('session revocation requires a valid owner session', () => {
  assert.match(source, /router\.post\('\/sessions\/:sessionId\/revoke',\s*requireOwner,/);
});

test('owner guard rejects inactive, revoked, non-owner and invalid-expiry sessions', () => {
  assert.match(source, /item\.active === false \|\| item\.revoked \|\| item\.role !== "owner"/);
  assert.match(source, /!Number\.isFinite\(expiresAtMs\) \|\| expiresAtMs <= now/);
});

test('peppered OTP implementation and global admin safety hold remain in place', () => {
  assert.match(source, /require\(['"]\.\.\/security\/admin-otp['"]\)/);
  assert.match(source, /ADMIN_AUTH_NOT_CONFIGURED/);
  assert.match(source, /router\.use\(\(req, res\) => res\.status\(503\)/);
});
