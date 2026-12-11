'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { registerChatRoutes } = require('../chat-module');

test('legacy PayPal payout-request route fails closed without reading client payout data', () => {
  const routes = new Map();
  const app = {
    use() {},
    get(route, handler) { routes.set('GET ' + route, handler); },
    post(route, handler) { routes.set('POST ' + route, handler); }
  };
  registerChatRoutes(app);

  const handler = routes.get('POST /api/paypal/payout-request');
  assert.equal(typeof handler, 'function');

  const response = {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(name, value) { this.headers[name] = value; return this; },
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; }
  };

  handler({
    body: {
      userName: 'forged-user',
      paypalEmail: 'attacker@example.com',
      amount: 999999
    }
  }, response);

  assert.equal(response.statusCode, 503);
  assert.equal(response.headers['Cache-Control'], 'no-store');
  assert.equal(response.body.ok, false);
  assert.equal(response.body.code, 'PAYOUT_REQUEST_NOT_CONFIGURED');
});
