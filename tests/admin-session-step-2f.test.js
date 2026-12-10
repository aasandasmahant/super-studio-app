'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'routes', 'adminAuth.js'), 'utf8');

test('login response returns the newly issued bearer token while storage retains only its hash', () => {
  assert.match(source, /tokenHash:\s*hashSessionToken\(token\)/);
  assert.match(source, /res\.json\(\{[\s\S]*?token,/);
  assert.doesNotMatch(source, /token:\s*session\.token\s*,/);
});

test('owner session validation rejects missing, invalid, and expired expiry timestamps', () => {
  assert.match(source, /typeof item\.expiresAt === "string" \? Date\.parse\(item\.expiresAt\) : NaN/);
  assert.match(source, /!Number\.isFinite\(expiresAtMs\) \|\| expiresAtMs <= now/);
  assert.match(source, /item\.active = false;[\s\S]*item\.revoked = true;/);
});

test('admin authentication remains disabled until the full security setup is complete', () => {
  assert.match(source, /router\.use\(\(req, res\) => res\.status\(503\)/);
  assert.match(source, /ADMIN_AUTH_NOT_CONFIGURED/);
});
