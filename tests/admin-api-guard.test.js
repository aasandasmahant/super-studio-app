'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const adminApiUnavailable = require('../security/admin-api-guard');

function responseRecorder() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    set(name, value) { this.headers[name] = value; return this; },
    status(code) { this.statusCode = code; return this; },
    json(value) { this.body = value; return this; }
  };
}

test('privileged API guard denies access with a non-cacheable 503 response', () => {
  const res = responseRecorder();
  let nextCalled = false;
  const returned = adminApiUnavailable({ method: 'GET', path: '/api/owner/users' }, res, () => {
    nextCalled = true;
  });

  assert.equal(returned, res);
  assert.equal(res.statusCode, 503);
  assert.equal(res.headers['Cache-Control'], 'no-store');
  assert.equal(res.body.ok, false);
  assert.equal(res.body.code, 'ADMIN_API_AUTH_NOT_READY');
  assert.equal(nextCalled, false);
});

test('privileged API guard blocks mutation requests too', () => {
  const res = responseRecorder();
  adminApiUnavailable({ method: 'POST', path: '/api/payments/payouts' }, res, () => {
    assert.fail('privileged request must not continue');
  });
  assert.equal(res.statusCode, 503);
});
