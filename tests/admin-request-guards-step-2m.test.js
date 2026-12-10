'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createRateLimiter, validateObjectBody } = require('../security/admin-request-guards');
function harness(req) {
  const result = { status: 200, headers: {}, body: null, next: false };
  const res = { set(k,v) { result.headers[k]=v; return this; }, status(c) { result.status=c; return this; }, json(b) { result.body=b; return this; } };
  return { result, res, next() { result.next=true; }, req };
}
test('rate limiter blocks excess requests and ignores forwarded spoofing', () => {
  const limit=createRateLimiter({windowMs:60000,max:1,maxKeys:5});
  const req={socket:{remoteAddress:'192.0.2.10'},headers:{'x-forwarded-for':'198.51.100.99'}};
  const a=harness(req); limit(req,a.res,a.next); assert.equal(a.result.next,true);
  const b=harness(req); limit(req,b.res,b.next); assert.equal(b.result.status,429);
  assert.equal(b.result.body.code,'RATE_LIMITED'); assert.ok(Number(b.result.headers['Retry-After'])>=1);
});
test('rate limiter fails closed when bounded key store is full', () => {
  const limit=createRateLimiter({max:1,maxKeys:1});
  const aReq={socket:{remoteAddress:'192.0.2.1'},headers:{}}; const a=harness(aReq); limit(aReq,a.res,a.next);
  const bReq={socket:{remoteAddress:'192.0.2.2'},headers:{}}; const b=harness(bReq); limit(bReq,b.res,b.next);
  assert.equal(b.result.status,503); assert.equal(b.result.body.code,'RATE_LIMIT_CAPACITY');
});
test('body validator rejects wrong content type, unknown and oversized fields', () => {
  const v=validateObjectBody({allowedFields:['email'],requiredFields:['email'],maxFieldLengths:{email:12}});
  const a=harness({method:'POST',headers:{'content-type':'text/plain'},body:{email:'a@b.test'}}); v(a.req,a.res,a.next); assert.equal(a.result.status,415);
  const b=harness({method:'POST',headers:{'content-type':'application/json'},body:{email:'a@b.test',admin:true}}); v(b.req,b.res,b.next); assert.equal(b.result.body.code,'UNKNOWN_FIELD');
  const c=harness({method:'POST',headers:{'content-type':'application/json'},body:{email:'a'.repeat(13)}}); v(c.req,c.res,c.next); assert.equal(c.result.body.code,'FIELD_TOO_LONG');
});
test('body validator rejects arrays and missing fields, accepts valid object', () => {
  const v=validateObjectBody({allowedFields:['email'],requiredFields:['email']});
  const a=harness({method:'POST',headers:{'content-type':'application/json'},body:[]}); v(a.req,a.res,a.next); assert.equal(a.result.body.code,'INVALID_BODY');
  const b=harness({method:'POST',headers:{'content-type':'application/json'},body:{}}); v(b.req,b.res,b.next); assert.equal(b.result.body.code,'REQUIRED_FIELD_MISSING');
  const c=harness({method:'POST',headers:{'content-type':'application/json'},body:{email:'owner@example.test'}}); v(c.req,c.res,c.next); assert.equal(c.result.next,true);
});
