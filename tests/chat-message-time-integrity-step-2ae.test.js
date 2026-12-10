'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { validateAndBuildMessage, isValidStoredMessage } = require('../yaschat-store');

test('generated message ID and createdAt share the exact same millisecond', () => {
  const result = validateAndBuildMessage({ text: 'Clock consistency check' });
  assert.equal(result.ok, true);
  const idTimestamp = Number(result.message.id.split('_')[0]);
  assert.equal(idTimestamp, Date.parse(result.message.createdAt));
  assert.equal(isValidStoredMessage(result.message), true);
});

test('caller cannot supply message ID or timestamp fields', () => {
  assert.equal(
    validateAndBuildMessage({
      text: 'Do not trust client metadata',
      id: '1733836800000_a1b2c3',
      createdAt: '2024-12-10T00:00:00.000Z'
    }).error,
    'UNSUPPORTED_MESSAGE_FIELD'
  );
});

test('generated timestamps remain canonical UTC strings', () => {
  const result = validateAndBuildMessage({ text: 'Canonical time' });
  assert.equal(new Date(result.message.createdAt).toISOString(), result.message.createdAt);
});
