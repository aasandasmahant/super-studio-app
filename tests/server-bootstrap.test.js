'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const serverPath = path.join(root, 'server.js');

test('server.js passes the Node.js syntax check', () => {
  const result = spawnSync(process.execPath, ['--check', serverPath], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.stdout || 'node --check failed');
});

test('server has one listener and only starts when executed directly', () => {
  const source = fs.readFileSync(serverPath, 'utf8');
  const listeners = source.match(/\\bapp\\.listen\\s*\\(/g) || [];
  assert.equal(listeners.length, 1, 'server.js must declare exactly one app.listen()');
  assert.match(source, /if\\s*\\(require\\.main\\s*===\\s*module\\)/);
  assert.match(source, /module\\.exports\\s*=\\s*\\{\\s*app\\s*,\\s*startServer\\s*\\}/);
});

test('server self-test checks real public readiness endpoints', () => {
  const source = fs.readFileSync(serverPath, 'utf8');
  assert.match(source, /\\/health/);
  assert.match(source, /\\/api\\/status/);
  assert.match(source, /\\/api\\/public-config/);
  assert.doesNotMatch(source, /Stage 4 payment summary ok/);
});
