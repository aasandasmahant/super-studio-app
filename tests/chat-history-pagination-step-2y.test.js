'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { paginateChatMessages, DEFAULT_HISTORY_LIMIT, MAX_HISTORY_LIMIT } = require('../yaschat-routes');

const messages = Array.from({ length: 8 }, (_, i) => ({
  id: `${1000 + i}_abcdef`,
  room: i === 7 ? 'support' : 'general',
  user: 'Guest',
  text: `message-${i}`,
  createdAt: new Date(1700000000000 + i * 1000).toISOString()
}));

test('chat history pagination returns the newest bounded page in chronological order', () => {
  const page = paginateChatMessages(messages, 'general', 3, null);
  assert.equal(page.ok, true);
  assert.deepEqual(page.messages.map(x => x.text), ['message-4', 'message-5', 'message-6']);
  assert.equal(page.hasMore, true);
  assert.equal(page.nextCursor, messages[4].id);
});

test('chat history cursor returns the immediately preceding page without duplicates', () => {
  const first = paginateChatMessages(messages, 'general', 3, null);
  const previous = paginateChatMessages(messages, 'general', 3, first.nextCursor);
  assert.deepEqual(previous.messages.map(x => x.text), ['message-1', 'message-2', 'message-3']);
  assert.equal(previous.hasMore, true);
  assert.equal(new Set([...previous.messages, ...first.messages].map(x => x.id)).size, 6);
});

test('chat history pagination isolates rooms and rejects unknown cursors', () => {
  const support = paginateChatMessages(messages, 'support', 50, null);
  assert.deepEqual(support.messages.map(x => x.text), ['message-7']);
  assert.equal(paginateChatMessages(messages, 'general', 5, '9999_deadbeef').error, 'INVALID_CHAT_CURSOR');
});

test('chat history page-size defaults and maximum remain bounded', () => {
  assert.equal(DEFAULT_HISTORY_LIMIT, 50);
  assert.equal(MAX_HISTORY_LIMIT, 100);
  assert.equal(paginateChatMessages(messages, 'general', MAX_HISTORY_LIMIT, null).count, 7);
});


test('chat history keeps legacy messages without a room in the general room', () => {
  const legacyMessages = [
    { id: '2000_abcdef', text: 'legacy-default-room' },
    { id: '2001_abcdef', room: 'support', text: 'support-only' }
  ];
  const page = paginateChatMessages(legacyMessages, 'general', 10, null);
  assert.deepEqual(page.messages.map(x => x.text), ['legacy-default-room']);
});
