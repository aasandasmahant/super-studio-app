'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const { parseJsonBody, getRateLimitKey } = require('../yaschat-routes');
const { allowMessageBurst } = require('../yaschat-live');

function fakeRequest() {
  const req = new EventEmitter();
  req.destroyCalled = false;
  req.destroy = () => { req.destroyCalled = true; };
  return req;
}

async function parseChunks(chunks) {
  const req = fakeRequest();
  const result = parseJsonBody(req);
  for (const chunk of chunks) req.emit('data', Buffer.from(chunk));
  req.emit('end');
  return { result, req };
}

test('chat request parser accepts only JSON objects', async () => {
  const valid = await parseChunks(['{"text":"hello"}']);
  assert.deepEqual(await valid.result, { text: 'hello' });

  const array = await parseChunks(['["not","an","object"]']);
  await assert.rejects(array.result, /INVALID_JSON_OBJECT/);

  const malformed = await parseChunks(['{"text":']);
  await assert.rejects(malformed.result, /INVALID_JSON/);
});

test('oversized chat body is rejected after draining without destroying the socket', async () => {
  const req = fakeRequest();
  const result = parseJsonBody(req);
  req.emit('data', Buffer.alloc(16 * 1024 + 1, 97));
  req.emit('end');
  await assert.rejects(result, /PAYLOAD_TOO_LARGE/);
  assert.equal(req.destroyCalled, false);
});

test('rate-limit key ignores spoofable X-Forwarded-For header', () => {
  const req = {
    headers: { 'x-forwarded-for': '203.0.113.99' },
    socket: { remoteAddress: '192.0.2.10' }
  };
  assert.equal(getRateLimitKey(req), '192.0.2.10');
  assert.equal(getRateLimitKey({ headers: { 'x-forwarded-for': '203.0.113.99' } }), 'unknown');
});

test('chat burst limiter blocks excess messages and bounds key storage', () => {
  const key = 'security-test-' + process.pid;
  const results = Array.from({ length: 6 }, () => allowMessageBurst(key));
  assert.deepEqual(results, [true, true, true, true, true, false]);

  const source = fs.readFileSync(path.join(__dirname, '..', 'yaschat-live.js'), 'utf8');
  assert.match(source, /buckets\.size > 10000/);
  assert.match(source, /while \(buckets\.size > 10000\)/);
});

test('root server no longer applies a duplicate, spoofable forwarded-IP limiter', () => {
  const server = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
  assert.equal(server.includes('YAS_ENFORCE_429_START'), false);
  assert.equal(server.includes('x-forwarded-for'), false);
});
