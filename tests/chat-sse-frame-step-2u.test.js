'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const live = require('../yaschat-live');

test('SSE event frame accepts a safe event name and emits valid framing', () => {
  const frame = live.buildLiveEventFrame('message', { text: 'hello' });
  assert.equal(frame, 'event: message\\ndata: {"text":"hello"}\\n\\n');
});

test('SSE event names cannot inject additional protocol fields', () => {
  assert.equal(live.buildLiveEventFrame('message\\ndata: injected', {}), null);
  assert.equal(live.buildLiveEventFrame('', {}), null);
  assert.equal(live.buildLiveEventFrame('x'.repeat(65), {}), null);
});

test('SSE payloads are bounded and serialization failures are rejected', () => {
  assert.equal(live.buildLiveEventFrame('message', { text: 'x'.repeat(17000) }), null);
  const circular = {};
  circular.self = circular;
  assert.equal(live.buildLiveEventFrame('message', circular), null);
});

test('pushLiveEvent refuses invalid frames without broadcasting', () => {
  assert.equal(live.pushLiveEvent('message\\ndata: injected', {}), false);
});
