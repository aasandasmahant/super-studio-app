'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  parseCookies, createSessionCookie, clearSessionCookie,
  createCsrfToken, verifyCsrfToken, createRateLimiter
} = require('../security/session-middleware');

test('cookie parser handles encoded values and ignores duplicate names', () => {
  assert.deepEqual({ ...parseCookies('a=one; ss_session=abc%2Fdef; ss_session=second') }, { a: 'one', ss_session: 'abc/def' });
});

test('session cookie is HttpOnly and clears with zero max age', () => {
  const cookie = createSessionCookie('x'.repeat(32), { secure: true, maxAgeSeconds: 3600 });
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Secure/);
  assert.match(cookie, /SameSite=Lax/);
  assert.match(clearSessionCookie({ secure: true }), /Max-Age=0/);
});

test('CSRF tokens are signed and reject tampering', () => {
  const secret = 's'.repeat(40);
  const token = createCsrfToken(secret, 'nonce-value');
  assert.equal(verifyCsrfToken(token, secret), true);
  assert.equal(verifyCsrfToken(token + 'x', secret), false);
  assert.equal(verifyCsrfToken(token, 'short'), false);
});

test('rate limiter allows configured requests and blocks excess requests', () => {
  const limiter = createRateLimiter({ windowMs: 60_000, max: 1, keyGenerator: () => 'test-client' });
  const makeResponse = () => ({
    headers: {}, statusCode: 200,
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  });
  let nextCalls = 0;
  const req = { socket: { remoteAddress: '127.0.0.1' } };
  const first = makeResponse();
  limiter(req, first, () => { nextCalls += 1; });
  const second = makeResponse();
  limiter(req, second, () => { nextCalls += 1; });
  assert.equal(nextCalls, 1);
  assert.equal(second.statusCode, 429);
  assert.equal(second.body.code, 'RATE_LIMITED');
});
