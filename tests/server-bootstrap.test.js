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

test('server has one native HTTP listener and starts through server.listen', () => {
  const source = fs.readFileSync(serverPath, 'utf8');
  const listeners = source.match(/http\.createServer\s*\(/g) || [];
  assert.equal(listeners.length, 1, 'server.js must create exactly one native HTTP server');
  assert.match(source, /server\.listen\(PORT,\s*"0\.0\.0\.0"/);
  assert.doesNotMatch(source, /\bapp\.listen\s*\(/);
});

test('server exposes the current public readiness and product endpoints', () => {
  const source = fs.readFileSync(serverPath, 'utf8');
  assert.match(source, /cleanUrl === "\/health" \|\| cleanUrl === "\/api\/health"/);
  assert.match(source, /cleanUrl === "\/api\/products"/);
  assert.match(source, /adInterval: 5/);
  assert.match(source, /ADMIN_API_AUTH_NOT_READY/);
  assert.doesNotMatch(source, /Stage 4 payment summary ok/);
});
