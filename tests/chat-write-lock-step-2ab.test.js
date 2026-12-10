'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { isStaleStoreLock } = require('../yaschat-store');

test('store lock is not stale within the recovery window', () => {
  const now = 100000;
  assert.equal(isStaleStoreLock(now - 29999, now), false);
  assert.equal(isStaleStoreLock(now - 30000, now), false);
});

test('stale lock age is classified for diagnostics, not automatic deletion', () => {
  const now = 100000;
  assert.equal(isStaleStoreLock(now - 30001, now), true);
});

test('invalid lock timestamps are never treated as stale', () => {
  assert.equal(isStaleStoreLock(Number.NaN, 100000), false);
  assert.equal(isStaleStoreLock(Infinity, 100000), false);
});
