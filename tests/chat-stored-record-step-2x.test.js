'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { isValidStoredMessage } = require('../yaschat-store');

const valid = {
  id: '1796723276830_feff8d',
  room: 'general',
  user: 'AasanDas',
  text: 'Step 3B live check',
  createdAt: '2026-12-08T09:47:56.848Z'
};

test('stored-message validator accepts current legacy and new Guest records', () => {
  assert.equal(isValidStoredMessage(valid), true);
  assert.equal(isValidStoredMessage({ ...valid, user: 'Guest' }), true);
});

test('stored-message validator rejects malformed identity, room, text, and timestamps', () => {
  const invalid = [
    null,
    [],
    { ...valid, id: '../bad' },
    { ...valid, room: 'room/name' },
    { ...valid, user: '' },
    { ...valid, text: '' },
    { ...valid, text: 'x'.repeat(3001) },
    { ...valid, createdAt: 'not-a-date' }
  ];
  for (const message of invalid) assert.equal(isValidStoredMessage(message), false);
});

test('stored-message validator rejects unexpected fields and oversized IDs', () => {
  assert.equal(isValidStoredMessage({ ...valid, role: 'admin' }), false);
  assert.equal(isValidStoredMessage({ ...valid, id: '1'.repeat(65) }), false);
});
