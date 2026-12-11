'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const routerSource = fs.readFileSync(path.join(root, 'routes/referral-ads-router.js'), 'utf8');
const serverSource = fs.readFileSync(path.join(root, 'monetization_server.js'), 'utf8');

test('monetization router blocks unverified routes before registering handlers', () => {
  const guardAt = routerSource.indexOf("router.use((req, res, next) =>");
  const firstRouteAt = routerSource.search(/router\.(get|post|patch|put|delete)\s*\(/);
  assert.notEqual(guardAt, -1);
  assert.notEqual(firstRouteAt, -1);
  assert.ok(guardAt < firstRouteAt);
  assert.match(routerSource, /req\.method === 'GET' && req\.path === '\/ads'/);
  assert.match(routerSource, /MONETIZATION_VERIFICATION_NOT_READY/);
});

test('monetization server does not advertise 100 percent completion', () => {
  assert.doesNotMatch(serverSource, /completionPercent\s*:\s*100/);
  assert.match(serverSource, /readiness\s*:\s*'prototype'/);
});

test('monetization server uses a separate configurable port', () => {
  assert.match(serverSource, /MONETIZATION_PORT\s*\|\|\s*3001/);
});
