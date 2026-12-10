'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { isValidLockRecord } = require('../yaschat-store');

const token = '0123456789abcdef0123456789abcdef';
const valid = { pid: 123, createdAt: 1733836800000, token };

test('lock metadata accepts a valid owner token, process ID and timestamp', () => {
  assert.equal(isValidLockRecord(valid, token), true);
});

test('lock metadata rejects a token belonging to another writer', () => {
  assert.equal(isValidLockRecord(valid, 'ffffffffffffffffffffffffffffffff'), false);
});

test('lock metadata rejects malformed records and unsafe process IDs', () => {
  assert.equal(isValidLockRecord(null, token), false);
  assert.equal(isValidLockRecord({ ...valid, pid: 0 }, token), false);
  assert.equal(isValidLockRecord({ ...valid, pid: 1.5 }, token), false);
  assert.equal(isValidLockRecord({ ...valid, createdAt: -1 }, token), false);
  assert.equal(isValidLockRecord({ ...valid, token: 'short' }, token), false);
});
