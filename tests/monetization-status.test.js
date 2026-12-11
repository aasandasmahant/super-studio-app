'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const server = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');

test('monetization status identifies a module without claiming an active engine', () => {
  assert.match(server, /cleanUrl === ["']\/api\/monetization\/status["'] && req\.method === ["']GET["']/);
  assert.match(server, /moduleAvailable/);
  assert.match(server, /engineInstantiated: false/);
  assert.match(server, /readiness: ["']prototype["']/);
  assert.match(server, /productionVerified: false/);
  assert.match(server, /payoutsEnabled: false/);
  assert.match(server, /adsAdminEnabled: false/);
  assert.doesNotMatch(server, /loaded: Boolean\(monetizationEngine\)/);
});
