'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const guardedRoutes = [
  'routes/admin.js',
  'routes/adAdmin.js',
  'routes/ads-admin.js',
  'routes/chat-admin.js',
  'routes/chatAdmin.js',
  'routes/owner-admin.js',
  'routes/ownerAdmin.js',
  'routes/payment-admin.js',
  'routes/paymentAdmin.js',
  'routes/productAdmin.js',
  'routes/supportAdmin.js',
  'routes/userSupport.js',
  'routes/user-support.js',
  'routes/testingSuite.js'
];

test('all listed privileged routers install the fail-closed guard before route handlers', () => {
  for (const relativePath of guardedRoutes) {
    const source = fs.readFileSync(path.join(root, relativePath), 'utf8');
    const guardIndex = source.indexOf("router.use(require('../security/admin-api-guard'))");
    assert.notEqual(guardIndex, -1, relativePath + ' must install admin API guard');
    const firstHandlerIndex = source.search(/router\.(?:get|post|put|patch|delete)\s*\(/);
    assert.ok(firstHandlerIndex === -1 || guardIndex < firstHandlerIndex, relativePath + ' guard must precede handlers');
  }
});

test('admin authentication router remains explicitly fail-closed', () => {
  const source = fs.readFileSync(path.join(root, 'routes/adminAuth.js'), 'utf8');
  assert.match(source, /router\.use\(\(req, res\) => res\.status\(503\)/);
  assert.match(source, /ADMIN_AUTH_NOT_CONFIGURED/);
});

test('native HTTP payout endpoint is disabled with a non-cacheable 503', () => {
  const source = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
  const routeIndex = source.indexOf('cleanUrl === "/api/paypal/payout"');
  assert.notEqual(routeIndex, -1);
  const responseIndex = source.indexOf('res.writeHead(503', routeIndex);
  assert.ok(responseIndex > routeIndex);
  assert.match(source.slice(routeIndex, routeIndex + 700), /Cache-Control/);
  assert.match(source.slice(routeIndex, routeIndex + 900), /ADMIN_API_AUTH_NOT_READY/);
  assert.doesNotMatch(source, /requestPayPalPayout\(body\)/);
});
