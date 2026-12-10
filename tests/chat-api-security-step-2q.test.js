'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const routes = fs.readFileSync(path.join(__dirname, '..', 'yaschat-routes.js'), 'utf8');
const live = fs.readFileSync(path.join(__dirname, '..', 'yaschat-live.js'), 'utf8');
const server = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');

test('chat JSON parser enforces a byte limit and drains rejected requests', () => {
  assert.match(routes, /const MAX_CHAT_BODY_BYTES = 16 \* 1024/);
  assert.match(routes, /size \+= chunk\.length/);
  assert.match(routes, /size > MAX_CHAT_BODY_BYTES/);
  assert.match(routes, /req\.resume\(\)/);
  assert.match(routes, /Buffer\.concat\(chunks, size\)\.toString\("utf8"\)/);
});

test('chat JSON parser requires JSON object payloads and JSON content type', () => {
  assert.match(routes, /contentType\.startsWith\("application\/json"\)/);
  assert.match(routes, /!parsed \|\| typeof parsed !== "object" \|\| Array\.isArray\(parsed\)/);
  assert.match(routes, /UNSUPPORTED_MEDIA_TYPE/);
});

test('unauthenticated message deletion is disabled fail-closed', () => {
  assert.match(live, /MESSAGE_DELETE_AUTH_NOT_READY/);
  assert.match(live, /No authenticated message-owner identity exists/);
});

test('chat rate limiter bounds tracked client keys', () => {
  assert.match(live, /MAX_TRACKED_CLIENTS = 10000/);
  assert.match(live, /buckets\.delete\(clientKey\)/);
  assert.match(live, /buckets\.size >= MAX_TRACKED_CLIENTS/);
});

test('chat rate limiting does not trust caller-controlled forwarded IP headers', () => {
  assert.match(server, /req\.socket && req\.socket\.remoteAddress/);
  assert.doesNotMatch(server, /req\.headers\["x-forwarded-for"\]/);
});
