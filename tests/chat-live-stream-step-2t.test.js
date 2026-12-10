'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'yaschat-live.js'), 'utf8');

test('public live chat stream has a fixed concurrent-client cap', () => {
  assert.match(source, /const MAX_LIVE_CLIENTS = 100/);
  assert.match(source, /clients\.size >= MAX_LIVE_CLIENTS/);
  assert.match(source, /CHAT_STREAM_CAPACITY/);
  assert.match(source, /retryAfterSeconds: 20/);
});

test('live stream disconnect and response errors release client resources', () => {
  assert.match(source, /res\.on\("close", \(\) => removeLiveClient\(res\)\)/);
  assert.match(source, /res\.on\("error", \(\) => removeLiveClient\(res\)\)/);
  assert.match(source, /clientPings\.delete\(res\)/);
  assert.match(source, /clearInterval\(ping\)/);
});

test('slow live clients are removed when response backpressure occurs', () => {
  assert.match(source, /if \(!res\.write\(frame\)\)/);
  assert.match(source, /if \(!res\.write\(": keepalive/);
  assert.match(source, /removeLiveClient\(res\);\s*res\.end\(\)/);
});

test('existing chat deletion remains disabled until authenticated ownership exists', () => {
  assert.match(source, /MESSAGE_DELETE_AUTH_NOT_READY/);
});
