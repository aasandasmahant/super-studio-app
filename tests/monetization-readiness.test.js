'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'modules/monetization-engine.js'), 'utf8');

test('monetization summary never claims unverified 100 percent completion', () => {
  assert.doesNotMatch(source, /overallPercent\s*:\s*100/);
  assert.doesNotMatch(source, /serverAndModules\s*:\s*100/);
  assert.doesNotMatch(source, /referral30AndPayPalPayout\s*:\s*100/);
  assert.match(source, /readiness:\s*'prototype'/);
  assert.match(source, /productionVerified:\s*false/);
});
