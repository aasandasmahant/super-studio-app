'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');

test('admin router retains its first-match fail-closed 503 hold', () => {
  const source = read('routes/adminAuth.js');
  const hold = source.indexOf("router.use((req, res) => res.status(503)");
  const firstRoute = source.search(/router\.(?:get|post|put|patch|delete)\(/);
  assert.ok(hold >= 0, 'global admin 503 hold must exist');
  assert.ok(firstRoute > hold, 'global hold must precede every route');
  assert.match(source, /ADMIN_AUTH_NOT_CONFIGURED/);
});

test('native HTTP entrypoint does not mount the Express admin router', () => {
  const server = read('server.js');
  assert.doesNotMatch(server, /require\(['"]\.\/routes\/adminAuth['"]\)/);
  assert.doesNotMatch(server, /\.use\(.*adminAuth/);
  assert.match(server, /native Node\.js HTTP server, not an Express app/);
});

test('request guard primitives remain explicitly unintegrated', () => {
  const route = read('routes/adminAuth.js');
  assert.doesNotMatch(route, /admin-request-guards/);
  assert.doesNotMatch(route, /createRateLimiter|validateObjectBody/);
  assert.match(read('security/admin-request-guards.js'), /function createRateLimiter/);
  assert.match(read('security/admin-request-guards.js'), /function validateObjectBody/);
});

test('OTP endpoint documents missing mail delivery and never returns the OTP value', () => {
  const route = read('routes/adminAuth.js');
  assert.match(route, /ownerMailDelivery:\s*'requires_smtp_config'/);
  assert.match(route, /connect real SMTP\/mail transport/);
  assert.doesNotMatch(route, /res\.json\([\s\S]{0,300}\botp\s*[,}]/i);
  const env = read('.env.example');
  assert.doesNotMatch(env, /^SMTP_HOST=/m);
  assert.doesNotMatch(env, /^SMTP_USER=/m);
  assert.doesNotMatch(env, /^SMTP_PASSWORD=/m);
});

test('offline owner bootstrap remains a CLI-only operation', () => {
  const server = read('server.js');
  const cli = read('scripts/bootstrap-owner.js');
  assert.doesNotMatch(server, /bootstrap-owner/);
  assert.match(cli, /ADMIN_BOOTSTRAP_CONFIRM/);
  assert.match(cli, /fs\.openSync\(lockPath, 'wx'/);
});

test('payout endpoint remains disabled until privileged authorization is integrated', () => {
  const server = read('server.js');
  assert.match(server, /cleanUrl === "\/api\/paypal\/payout"/);
  assert.match(server, /ADMIN_API_AUTH_NOT_READY/);
  assert.match(server, /res\.writeHead\(503/);
});

test('admin state store is file-backed and explicitly not a transactional database adapter', () => {
  const store = read('security/admin-state-store.js');
  assert.match(store, /admin-auth-state\.json/);
  assert.match(store, /ADMIN_STATE_CONCURRENT_MODIFICATION/);
  assert.doesNotMatch(store, /mongodb|mongoose|BEGIN TRANSACTION/i);
});

test('package scripts expose the standard Node.js test command', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.scripts && pkg.scripts.test, 'node --test tests/*.test.js');
});
