'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');

test('the declared npm entrypoint remains the native HTTP server', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.main, 'server.js');
  assert.equal(pkg.scripts && pkg.scripts.start, 'node server.js');
  const source = read('server.js');
  assert.match(source, /http\.createServer\s*\(/);
  assert.doesNotMatch(source, /express\s*\(/);
  assert.match(source, /Express routers in \.\/routes are intentionally not mounted here/);
});

test('privileged Express routers are not silently assumed to be mounted in server.js', () => {
  const source = read('server.js');
  const privilegedModules = [
    './routes/admin',
    './routes/adminAuth',
    './routes/adAdmin',
    './routes/ads-admin',
    './routes/chat-admin',
    './routes/chatAdmin',
    './routes/owner-admin',
    './routes/ownerAdmin',
    './routes/payment-admin',
    './routes/paymentAdmin',
    './routes/productAdmin',
    './routes/supportAdmin',
    './routes/userSupport',
    './routes/user-support'
  ];
  for (const modulePath of privilegedModules) {
    assert.equal(source.includes(modulePath), false, modulePath + ' must not be considered mounted by this entrypoint');
  }
});

test('the old undefined Express app registration has been removed', () => {
  const source = read('server.js');
  assert.doesNotMatch(source, /registerChatRoutes\s*\(\s*app\s*\)/);
  assert.doesNotMatch(source, /const\s+app\s*=\s*express\s*\(/);
});
