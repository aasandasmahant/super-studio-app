'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const storeSource = fs.readFileSync(path.join(__dirname, '..', 'yaschat-store.js'), 'utf8');
const uiSource = fs.readFileSync(path.join(__dirname, '..', 'yaschat-ui.js'), 'utf8');

test('public chat never accepts a caller-controlled display name', () => {
  assert.match(storeSource, /const user = "Guest"/);
  assert.doesNotMatch(storeSource, /escapeSafeText\(payload\.user \|\| payload\.sender/);
});

test('chat UI does not ask users to impersonate another display name', () => {
  assert.doesNotMatch(uiSource, /id="userInput"/);
  assert.doesNotMatch(uiSource, /JSON\.stringify\(\{ user, text \}\)/);
  assert.match(uiSource, /JSON\.stringify\(\{ text \}\)/);
});

test('chat ownership operations remain disabled until authenticated identity is integrated', () => {
  const liveSource = fs.readFileSync(path.join(__dirname, '..', 'yaschat-live.js'), 'utf8');
  assert.match(liveSource, /MESSAGE_DELETE_AUTH_NOT_READY/);
  assert.match(liveSource, /No authenticated message-owner identity exists/);
});
