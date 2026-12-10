'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { validateHistoryQuery, paginateChatMessages } = require('../yaschat-routes');

test('history query accepts supported single-valued parameters', () => {
  const result = validateHistoryQuery(new URLSearchParams('room=general&limit=25&before=1234_abcdef'));
  assert.deepEqual(result, {
    ok: true,
    room: 'general',
    limit: 25,
    before: '1234_abcdef'
  });
});

test('history query rejects duplicate room, limit, and cursor parameters', () => {
  for (const query of [
    'room=general&room=support',
    'limit=10&limit=100',
    'before=1234_abcdef&before=1235_abcdef'
  ]) {
    assert.equal(validateHistoryQuery(new URLSearchParams(query)).error, 'DUPLICATE_CHAT_QUERY_PARAMETER');
  }
});

test('history query rejects unknown parameters instead of silently ignoring them', () => {
  assert.equal(
    validateHistoryQuery(new URLSearchParams('room=general&admin=true')).error,
    'UNKNOWN_CHAT_QUERY_PARAMETER'
  );
});

test('history query preserves defaults and enforces page-size bounds', () => {
  assert.deepEqual(validateHistoryQuery(new URLSearchParams('')), {
    ok: true,
    room: 'general',
    limit: 50,
    before: null
  });
  assert.equal(validateHistoryQuery(new URLSearchParams('limit=10000')).limit, 100);
});

test('history query rejects invalid room, limit, and cursor values', () => {
  assert.equal(validateHistoryQuery(new URLSearchParams('room=bad%20room')).error, 'INVALID_CHAT_ROOM');
  assert.equal(validateHistoryQuery(new URLSearchParams('limit=0')).error, 'INVALID_CHAT_LIMIT');
  assert.equal(validateHistoryQuery(new URLSearchParams('before=not-a-cursor')).error, 'INVALID_CHAT_CURSOR');
});


test('pagination preserves legacy messages without a room in the general room', () => {
  const messages = [
    { id: '2000_abcdef', text: 'legacy-default-room' },
    { id: '2001_abcdef', room: 'support', text: 'support-only' }
  ];
  const page = paginateChatMessages(messages, 'general', 10, null);
  assert.deepEqual(page.messages.map(message => message.text), ['legacy-default-room']);
});
