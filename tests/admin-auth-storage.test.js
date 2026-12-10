'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'routes', 'adminAuth.js'), 'utf8');

test('admin auth state normalization returns the persistent store', () => {
  const start = source.indexOf('function getAuthState() {');
  const end = source.indexOf('\nfunction hashSessionToken', start);
  assert.ok(start >= 0 && end > start);
  const fn = source.slice(start, end);
  assert.match(fn, /const st = getPersistentAdminState\(\)/);
  assert.match(fn, /return st;/);
  assert.doesNotMatch(fn, /adminAuthState/);
  assert.doesNotMatch(fn, /return \{\s*staff:/);
});

test('admin session storage keeps only a token hash, never the bearer token', () => {
  const start = source.indexOf("const token = crypto.randomBytes(24).toString('hex');");
  const end = source.indexOf('st.sessions.unshift(session);', start);
  assert.ok(start >= 0 && end > start);
  const block = source.slice(start, end);
  assert.match(block, /tokenHash: hashSessionToken\(token\)/);
  assert.doesNotMatch(block, /\n\s*token,/);
  assert.doesNotMatch(block, /session\.token\s*=/);
});

test('admin authentication endpoints remain fail-closed', () => {
  assert.match(source, /router\.use\(\(req, res\) => res\.status\(503\)/);
  assert.match(source, /ADMIN_AUTH_NOT_CONFIGURED/);
});
