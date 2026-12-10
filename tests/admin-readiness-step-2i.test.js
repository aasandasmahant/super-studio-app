'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
const admin = fs.readFileSync(path.join(root, 'routes', 'adminAuth.js'), 'utf8');

test('native HTTP entrypoint does not accidentally expose the unready Express admin router', () => {
  assert.doesNotMatch(server, /require\(['"]\.\/routes\/adminAuth['"]\)/);
  assert.match(server, /Express routers in \.\/routes are intentionally not mounted here/);
});

test('admin router remains globally disabled until deployment readiness is met', () => {
  assert.match(admin, /router\.use\(\(req, res\) => res\.status\(503\)/);
  assert.match(admin, /ADMIN_AUTH_NOT_CONFIGURED/);
});

test('privileged admin routes retain owner authorization guards and peppered OTP', () => {
  assert.match(admin, /router\.post\('\/staff',\s*requireOwner,/);
  assert.match(admin, /router\.get\('\/monitor',\s*requireOwner,/);
  assert.match(admin, /router\.post\('\/sessions\/:sessionId\/revoke',\s*requireOwner,/);
  assert.match(admin, /require\(['"]\.\.\/security\/admin-otp['"]\)/);
});

test('payment payout endpoint remains unavailable until authorization is implemented', () => {
  assert.match(server, /cleanUrl === "\/api\/paypal\/payout"/);
  assert.match(server, /ADMIN_API_AUTH_NOT_READY/);
  assert.match(server, /res\.writeHead\(503/);
});
