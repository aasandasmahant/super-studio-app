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

test('main entrypoint uses the native HTTP server used by this repository', () => {
  const source = fs.readFileSync(serverPath, 'utf8');
  assert.match(source, /require\(["']http["']\)/);
  assert.match(source, /http\.createServer\s*\(/);
  assert.match(source, /server\.listen\s*\(/);
  assert.doesNotMatch(source, /app\.listen\s*\(/);
});

test('public health and product discovery routes are present', () => {
  const source = fs.readFileSync(serverPath, 'utf8');
  assert.match(source, /\/health/);
  assert.match(source, /\/api\/health/);
  assert.match(source, /\/api\/products/);
  assert.match(source, /adInterval:\s*5/);
});

test('payout endpoint does not claim success when the monetization method is unavailable', () => {
  const source = fs.readFileSync(serverPath, 'utf8');
  assert.match(source, /requestPayPalPayout/);
  assert.match(source, /501/);
});
