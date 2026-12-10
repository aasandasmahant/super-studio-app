'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ui = fs.readFileSync(path.join(__dirname, '..', 'yaschat-ui.js'), 'utf8');
const live = fs.readFileSync(path.join(__dirname, '..', 'yaschat-live.js'), 'utf8');

test('chat UI does not expose a delete action before authenticated ownership exists', () => {
  assert.doesNotMatch(ui, /del-btn/);
  assert.doesNotMatch(ui, /method:\s*["']DELETE["']/);
  assert.doesNotMatch(ui, /Delete failed/);
});

test('server continues to reject unauthenticated message deletion fail-closed', () => {
  assert.match(live, /MESSAGE_DELETE_AUTH_NOT_READY/);
  assert.match(live, /No authenticated message-owner identity exists/);
  assert.match(live, /sendJson\(res, 503/);
});

test('chat message rendering still uses textContent for user-controlled content', () => {
  assert.match(ui, /u\.textContent = m\.user/);
  assert.match(ui, /t\.textContent = m\.text/);
});
