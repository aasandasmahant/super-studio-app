'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const serverPath = path.join(root, 'server.js');

test('native server.js passes the Node.js syntax check', () => {
  const result = spawnSync(process.execPath, ['--check', serverPath], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.stdout || 'node --check failed');
});

test('active server uses one native HTTP server listener', () => {
  const source = fs.readFileSync(serverPath, 'utf8');
  assert.equal((source.match(/http\.createServer\s*\(/g) || []).length, 1);
  assert.equal((source.match(/server\.listen\s*\(/g) || []).length, 1);
  assert.doesNotMatch(source, /\bapp\.listen\s*\(/);
  assert.match(source, /server\.listen\(PORT,\s*["']0\.0\.0\.0["']/);
});

test('native server exposes real public and protected readiness routes', () => {
  const source = fs.readFileSync(serverPath, 'utf8');
  assert.match(source, /cleanUrl === ["']\/health["']/);
  assert.match(source, /cleanUrl === ["']\/api\/health["']/);
  assert.match(source, /cleanUrl === ["']\/api\/products["']/);
  assert.match(source, /cleanUrl === ["']\/api\/state["']/);
  assert.match(source, /cleanUrl === ["']\/api\/paypal\/payout["']/);
  assert.match(source, /PAYOUT_NOT_CONFIGURED/);
  assert.match(source, /cleanUrl === ["']\/api\/monetization\/status["']/);
});
