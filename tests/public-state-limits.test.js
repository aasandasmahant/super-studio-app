'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  ALLOWED_ROOMS, MAX_MESSAGE_CHARS, MAX_MESSAGES_PER_ROOM, MAX_BOOKMARKS,
  normalizeRoom, normalizeMessage, sanitizePublicState, appendBoundedMessage,
  toClientState
} = require('../security/public-state-limits');

const defaults = {
  bookmarks: [],
  room: 'General Community',
  messages: {
    'General Community': ['YAS Bot: Welcome'],
    'Deals & Referrals': [],
    'Creator Support': []
  }
};
const productIds = ['p1', 'p2', 'p3'];

test('only the three supported chat rooms are accepted', () => {
  assert.equal(normalizeRoom('General Community'), 'General Community');
  assert.equal(normalizeRoom('admin'), null);
  assert.equal(ALLOWED_ROOMS.length, 3);
});

test('chat messages reject empty and oversized content and remove control characters', () => {
  assert.equal(normalizeMessage('   '), null);
  assert.equal(normalizeMessage('x'.repeat(MAX_MESSAGE_CHARS + 1)), null);
  assert.equal(normalizeMessage('hello' + String.fromCharCode(0) + 'world'), 'helloworld');
});

test('stored state allowlists bookmarks, rooms and bounds message history', () => {
  const input = {
    bookmarks: ['p1', 'bad', 'p1', 'p2', ...Array.from({ length: 150 }, (_, i) => 'unknown-' + i)],
    room: 'attacker-room',
    messages: {
      'General Community': Array.from({ length: 150 }, (_, i) => '<img src=x onerror=alert(1)> message-' + i),
      'attacker-room': ['should not be included']
    }
  };
  const state = sanitizePublicState(input, defaults, productIds);
  assert.deepEqual(state.bookmarks, ['p1', 'p2']);
  assert.equal(state.room, 'General Community');
  assert.equal(state.messages['General Community'].length, MAX_MESSAGES_PER_ROOM);
  assert.equal(state.messages['General Community'][0], ' message-50');
  assert.equal(state.messages['attacker-room'], undefined);
});

test('bookmark list is capped at the configured maximum', () => {
  const ids = Array.from({ length: MAX_BOOKMARKS + 20 }, (_, i) => 'p' + i);
  const state = sanitizePublicState({ bookmarks: ids }, defaults, ids);
  assert.equal(state.bookmarks.length, MAX_BOOKMARKS);
});

test('new chat messages remain bounded and client output HTML-escapes stored text', () => {
  const state = sanitizePublicState(defaults, defaults, productIds);
  for (let i = 0; i < MAX_MESSAGES_PER_ROOM + 10; i++) {
    appendBoundedMessage(state, 'General Community', '<script>alert(' + i + ')</script>');
  }
  assert.equal(state.messages['General Community'].length, MAX_MESSAGES_PER_ROOM);
  const client = toClientState(state);
  assert.equal(client.messages['General Community'].length, MAX_MESSAGES_PER_ROOM);
  assert.equal(client.messages['General Community'].some(message => message.includes('<script>')), false);
  assert.equal(client.messages['General Community'].at(-1), '&lt;script&gt;alert(109)&lt;/script&gt;');
});

test('native server applies public-state validation and escapes API output', () => {
  const server = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
  assert.match(server, /normalizeRoom\(body\.room\)/);
  assert.match(server, /normalizeMessage\(body\.text\)/);
  assert.match(server, /appendBoundedMessage\(st, room, text\)/);
  assert.match(server, /toClientState\(readStore\(\)\)/);
  assert.match(server, /messages: st\.messages\[room\]\.map\(escapeHtml\)/);
  assert.match(server, /MAX_BOOKMARKS/);
});
