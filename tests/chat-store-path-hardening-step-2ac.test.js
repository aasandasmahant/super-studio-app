'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { isSafeDirectoryStat, isSafeRegularFileStat } = require('../yaschat-store');
const fs = require('node:fs');

test('directory validation accepts a real directory only', () => {
  assert.equal(isSafeDirectoryStat(fs.lstatSync(__dirname)), true);
  assert.equal(isSafeDirectoryStat(fs.lstatSync(__filename)), false);
});

test('regular-file validation accepts a file and rejects a directory', () => {
  assert.equal(isSafeRegularFileStat(fs.lstatSync(__filename)), true);
  assert.equal(isSafeRegularFileStat(fs.lstatSync(__dirname)), false);
});

test('filesystem validators fail closed on missing stat data', () => {
  assert.equal(isSafeDirectoryStat(null), false);
  assert.equal(isSafeRegularFileStat(undefined), false);
});

test('stale-looking lock files are never unlinked automatically', () => {
  const source = fs.readFileSync(require.resolve('../yaschat-store'), 'utf8');
  assert.doesNotMatch(
    source,
    /isStaleStoreLock\(lockStat\.mtimeMs\)[\s\S]{0,300}unlinkSync\(STORE_LOCK_FILE\)/
  );
});
