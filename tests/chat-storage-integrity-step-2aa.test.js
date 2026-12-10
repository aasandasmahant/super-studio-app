'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { isValidStoredMessage, isValidMessageList } = require('../yaschat-store');

function message(overrides = {}) {
  return {
    id: '1733836800000_a1b2c3',
    room: 'general',
    user: 'Guest',
    text: 'Hello',
    createdAt: '2024-12-10T00:00:00.000Z',
    ...overrides
  };
}

test('stored message accepts a canonical UTC timestamp', () => {
  assert.equal(isValidStoredMessage(message()), true);
});

test('stored message rejects parseable but non-canonical timestamps', () => {
  assert.equal(isValidStoredMessage(message({ createdAt: '2024-12-10T00:00:00Z' })), false);
  assert.equal(isValidStoredMessage(message({ createdAt: 'December 10, 2024' })), false);
});

test('message list accepts unique valid message IDs', () => {
  assert.equal(isValidMessageList([message(), message({
    id: '1733836800001_d4e5f6',
    createdAt: '2024-12-10T00:00:01.000Z'
  })]), true);
});

test('message list rejects duplicate IDs even when records otherwise differ', () => {
  assert.equal(isValidMessageList([message(), message({ text: 'Different body' })]), false);
});

test('message list rejects malformed records and oversized stores', () => {
  assert.equal(isValidMessageList([message({ room: 'bad room' })]), false);
  assert.equal(isValidMessageList(new Array(1001).fill(message())), false);
});


test('message list accepts legacy records without a room field', () => {
  const legacy = message();
  delete legacy.room;
  assert.equal(isValidStoredMessage(legacy), true);
  assert.equal(isValidMessageList([legacy]), true);
});
