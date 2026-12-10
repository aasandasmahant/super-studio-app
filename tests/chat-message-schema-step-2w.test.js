'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { validateAndBuildMessage } = require('../yaschat-store');

test('chat message schema accepts only a string message and a bounded safe room', () => {
  const built = validateAndBuildMessage({ text: '  hello  ', room: 'support_room-1' });
  assert.equal(built.ok, true);
  assert.equal(built.message.text, 'hello');
  assert.equal(built.message.room, 'support_room-1');
  assert.equal(built.message.user, 'Guest');
});

test('chat message schema rejects non-string text instead of coercing objects or numbers', () => {
  for (const text of [42, {}, [], true, null]) {
    const built = validateAndBuildMessage({ text });
    assert.equal(built.ok, false);
    assert.equal(built.error, 'INVALID_MESSAGE_TEXT');
  }
});

test('chat message schema rejects client-controlled identity and unknown fields', () => {
  for (const payload of [
    { text: 'hello', user: 'Admin' },
    { text: 'hello', sender: 'Admin' },
    { text: 'hello', userId: 'owner-1' },
    { text: 'hello', ownerId: 'owner-1' },
    { text: 'hello', role: 'admin' },
    { text: 'hello', unexpected: 'value' }
  ]) {
    const built = validateAndBuildMessage(payload);
    assert.equal(built.ok, false);
    assert.equal(built.error, 'UNSUPPORTED_MESSAGE_FIELD');
  }
});

test('chat message schema rejects ambiguous text aliases and unsafe room values', () => {
  assert.equal(
    validateAndBuildMessage({ text: 'one', message: 'two' }).error,
    'AMBIGUOUS_MESSAGE_TEXT'
  );
  for (const room of ['', 'two words', 'room/child', '<admin>', 'x'.repeat(33), 7, null]) {
    assert.equal(validateAndBuildMessage({ text: 'hello', room }).error, 'INVALID_CHAT_ROOM');
  }
});

test('chat message schema preserves the message length limit and default room', () => {
  const valid = validateAndBuildMessage({ text: 'hello' });
  assert.equal(valid.ok, true);
  assert.equal(valid.message.room, 'general');
  assert.equal(validateAndBuildMessage({ text: 'x'.repeat(501) }).error, 'MESSAGE_TOO_LONG');
  assert.equal(validateAndBuildMessage({ text: '   ' }).error, 'EMPTY_MESSAGE');
});
