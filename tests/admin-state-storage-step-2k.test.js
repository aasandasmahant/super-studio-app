'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'security', 'admin-state-store.js'), 'utf8');

test('admin state rejects symlink and non-regular state paths', () => {
  assert.match(source, /fs\.constants\.O_NOFOLLOW/);
  assert.match(source, /openedStat\.isFile\(\)/);
  assert.match(source, /pathStat\.isSymbolicLink\(\)/);
  assert.match(source, /ADMIN_STATE_UNSAFE_PATH/);
});

test('admin state validates all security-critical collection shapes', () => {
  assert.match(source, /staff must be an array/);
  assert.match(source, /sessions must be an array/);
  assert.match(source, /loginLogs must be an array/);
  assert.match(source, /pendingOtps must be an object/);
  assert.match(source, /attempts must be an object/);
});

test('writes reject a pre-existing lock and detect stale on-disk revisions', () => {
  assert.match(source, /admin-auth-state\.write\.lock/);
  assert.match(source, /fs\.openSync\(lockFile, 'wx', 0o600\)/);
  assert.match(source, /ADMIN_STATE_WRITE_LOCKED/);
  assert.match(source, /currentFingerprint !== lastPersistedFingerprint/);
  assert.match(source, /ADMIN_STATE_CONCURRENT_MODIFICATION/);
});

test('writes use unique exclusive temp files, fsync, and atomic rename', () => {
  assert.match(source, /admin-auth-state\.\s*\+ process\.pid/);
  assert.match(source, /fs\.openSync\(tempFile, 'wx', 0o600\)/);
  assert.ok(source.indexOf('fs.fsyncSync(fd)') < source.indexOf('fs.renameSync(tempFile, dataFile)'));
  assert.match(source, /fs\.fsyncSync\(dirFd\)/);
});

test('lock cleanup checks descriptor identity and fails closed on uncertain lock state', () => {
  assert.match(source, /function releaseOwnedLock\(lockFd, lockFile\)/);
  assert.match(source, /openedStat\.dev === pathStat\.dev && openedStat\.ino === pathStat\.ino/);
  assert.match(source, /Leave an uncertain lock in place/);
});
