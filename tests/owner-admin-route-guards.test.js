'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const guardedRouters = [
  'routes/admin.js',
  'routes/owner-admin.js',
  'routes/ownerAdmin.js',
  'routes/payment-admin.js',
  'routes/paymentAdmin.js',
  'routes/ads-admin.js',
  'routes/adAdmin.js',
  'routes/chat-admin.js',
  'routes/chatAdmin.js',
  'routes/supportAdmin.js',
  'routes/productAdmin.js'
];

for (const file of guardedRouters) {
  test(file + ' fails closed before privileged handlers', () => {
    const source = fs.readFileSync(path.join(root, file), 'utf8');
    assert.match(source, /require\(['"]\.\.\/security\/admin-api-guard['"]\)/);
    if (file === 'routes/admin.js') {
      assert.match(source, /router\.get\(['"]\/status['"],\s*adminApiUnavailable\)/);
      assert.doesNotMatch(source, /ChangeMe123/);
    } else {
      assert.match(source, /router\.use\(adminApiUnavailable\)/);
    }
    if (file === 'routes/owner-admin.js') {
      assert.doesNotMatch(source, /hashPrefix/);
    }
  });
}
