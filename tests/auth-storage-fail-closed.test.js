'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { authenticateSession } = require('../security/session-middleware');

function responseRecorder() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; }
  };
}

test('session middleware rejects requests without a session cookie', async () => {
  let modelLoadCalled = false;
  const middleware = authenticateSession({
    loadModels: async () => { modelLoadCalled = true; throw new Error('should not load'); }
  });
  const res = responseRecorder();
  let nextCalled = false;
  await middleware({ headers: {} }, res, () => { nextCalled = true; });
  assert.equal(res.statusCode, 401);
  assert.equal(res.body.code, 'AUTH_REQUIRED');
  assert.equal(modelLoadCalled, false);
  assert.equal(nextCalled, false);
});

test('session middleware fails closed with a generic 503 when auth storage is unavailable', async () => {
  const middleware = authenticateSession({
    loadModels: async () => { throw new Error('private database connection details'); }
  });
  const res = responseRecorder();
  let nextCalled = false;
  await middleware({
    headers: { cookie: 'ss_session=' + 'x'.repeat(48) }
  }, res, () => { nextCalled = true; });

  assert.equal(res.statusCode, 503);
  assert.equal(res.headers['Cache-Control'], 'no-store');
  assert.equal(res.body.ok, false);
  assert.equal(res.body.code, 'AUTH_STORAGE_UNAVAILABLE');
  assert.equal(JSON.stringify(res.body).includes('private database'), false);
  assert.equal(nextCalled, false);
});
