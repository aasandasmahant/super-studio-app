'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const store = fs.readFileSync(path.join(__dirname, '..', 'yaschat-store.js'), 'utf8');
const routes = fs.readFileSync(path.join(__dirname, '..', 'yaschat-routes.js'), 'utf8');

test('chat store creates private directories and files', () => {
  assert.match(store, /mode: 0o700/);
  assert.match(store, /fs\.openSync\(STORE_FILE, "wx", 0o600\)/);
});

test('chat message writes use unique temporary files and atomic rename', () => {
  assert.match(store, /\.yaschat-messages\.\$\{process\.pid\}/);
  assert.match(store, /fs\.writeFileSync\(fd, JSON\.stringify\(\{ messages: safeList \}/);
  assert.match(store, /fs\.fsyncSync\(fd\)/);
  assert.match(store, /fs\.renameSync\(tempFile, STORE_FILE\)/);
  assert.match(store, /fs\.unlinkSync\(tempFile\)/);
});

test('corrupt or invalid message store fails closed instead of returning an empty list', () => {
  assert.match(store, /catch \{\s*throw storeError\(\);\s*\}/);
  assert.match(store, /!isValidMessageList\(data\.messages\)/);
  assert.doesNotMatch(store, /catch \{\s*return \[\];\s*\}/);
});

test('message storage failures return HTTP 503 for chat reads and writes', () => {
  assert.match(routes, /catch \{\s*sendJson\(res, 503, \{ ok: false, error: "CHAT_STORE_UNAVAILABLE" \}\);/);
  assert.match(routes, /err && \(err\.code === "CHAT_STORE_UNAVAILABLE" \|\| err\.code === "CHAT_STORE_BUSY" \|\| err\.code === "CHAT_STORE_LOCK_LOST"\) \? 503/);
});

test('chat message retention remains capped at 1000 records', () => {
  assert.match(store, /messages\.slice\(-1000\)/);
});
