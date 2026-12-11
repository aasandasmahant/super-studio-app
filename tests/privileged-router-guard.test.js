'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const protectedRouters = [
  'routes/admin.js',
  'routes/ownerAdmin.js',
  'routes/owner-admin.js',
  'routes/paymentAdmin.js',
  'routes/payment-admin.js',
  'routes/ads-admin.js',
  'routes/adAdmin.js',
  'routes/chat-admin.js',
  'routes/chatAdmin.js',
  'routes/productAdmin.js',
  'routes/supportAdmin.js'
];

for (const relativePath of protectedRouters) {
  test(relativePath + ' installs the fail-closed guard before route handlers', () => {
    const source = fs.readFileSync(path.join(root, relativePath), 'utf8');
    const importAt = source.indexOf("require('../security/admin-api-guard')");
    const guardAt = source.indexOf('router.use(adminApiUnavailable)');
    const firstRouteAt = source.search(/router\.(get|post|patch|put|delete)\s*\(/);

    assert.notEqual(importAt, -1, 'shared security guard must be imported');
    assert.notEqual(guardAt, -1, 'shared security guard must be mounted');
    assert.equal((source.match(/router\.use\(adminApiUnavailable\)/g) || []).length, 1, 'guard must be mounted exactly once');
    assert.ok(importAt < guardAt, 'guard must be imported before it is mounted');
    assert.ok(firstRouteAt === -1 || guardAt < firstRouteAt, 'if route handlers exist, guard must run before them');
  });
}

test('legacy admin router no longer contains a hard-coded default key', () => {
  const source = fs.readFileSync(path.join(root, 'routes/admin.js'), 'utf8');
  assert.equal(source.includes('ChangeMe123'), false);
  assert.equal(source.includes('req.query.key'), false);
});
