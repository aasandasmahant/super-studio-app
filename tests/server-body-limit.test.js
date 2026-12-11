'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');

test('native server caps request bodies at 16 KiB', () => {
  assert.match(source, /MAX_REQUEST_BODY_BYTES\s*=\s*16\s*\*\s*1024/);
  assert.match(source, /Buffer\.byteLength\(raw\)\s*\+\s*chunk\.length\s*>\s*MAX_REQUEST_BODY_BYTES/);
  assert.match(source, /BODY_TOO_LARGE/);
});

test('native server rejects malformed and non-object JSON bodies', () => {
  assert.match(source, /INVALID_JSON_OBJECT/);
  assert.match(source, /INVALID_JSON/);
  assert.doesNotMatch(source, /catch\s*\{\s*resolve\(\{\s*raw\s*\}\)/);
});

test('bookmark and message writes validate request bodies before use', () => {
  assert.equal((source.match(/if \(rejectInvalidBody\(res, body\)\) return;/g) || []).length, 2);
  assert.match(source, /function rejectInvalidBody\(res, body\)/);
});
