'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const { hashOtp, verifyOtp } = require('../security/admin-otp');
const routeSource = fs.readFileSync(path.join(__dirname, '..', 'routes', 'adminAuth.js'), 'utf8');
const TEST_PEPPER = 'test-only-admin-otp-pepper-32-bytes-minimum';

test('OTP hashes are HMAC-peppered, challenge-bound and timing-safe verified', () => {
  const original = process.env.ADMIN_OTP_PEPPER;
  try {
    process.env.ADMIN_OTP_PEPPER = TEST_PEPPER;
    const hash = hashOtp('challenge-1', '123456');
    assert.match(hash, /^[a-f0-9]{64}$/);
    assert.equal(verifyOtp('challenge-1', '123456', hash), true);
    assert.equal(verifyOtp('challenge-2', '123456', hash), false);
    assert.equal(verifyOtp('challenge-1', '654321', hash), false);
    assert.equal(verifyOtp('challenge-1', '123456', 'invalid'), false);
    assert.notEqual(hash, crypto.createHash('sha256').update('challenge-1:123456').digest('hex'));
  } finally {
    if (original === undefined) delete process.env.ADMIN_OTP_PEPPER;
    else process.env.ADMIN_OTP_PEPPER = original;
  }
});

test('OTP hashing fails closed when the server-side pepper is absent or weak', () => {
  const original = process.env.ADMIN_OTP_PEPPER;
  try {
    delete process.env.ADMIN_OTP_PEPPER;
    assert.throws(() => hashOtp('challenge-1', '123456'), /ADMIN_OTP_PEPPER/);
    process.env.ADMIN_OTP_PEPPER = 'too-short';
    assert.throws(() => hashOtp('challenge-1', '123456'), /at least 32 bytes/);
  } finally {
    if (original === undefined) delete process.env.ADMIN_OTP_PEPPER;
    else process.env.ADMIN_OTP_PEPPER = original;
  }
});

test('OTP helper rejects malformed challenge IDs and non-six-digit codes', () => {
  const original = process.env.ADMIN_OTP_PEPPER;
  try {
    process.env.ADMIN_OTP_PEPPER = TEST_PEPPER;
    assert.throws(() => hashOtp('', '123456'), /challengeId/);
    assert.throws(() => hashOtp('challenge-1', '12345'), /six-digit/);
    assert.throws(() => hashOtp('challenge-1', '12345x'), /six-digit/);
  } finally {
    if (original === undefined) delete process.env.ADMIN_OTP_PEPPER;
    else process.env.ADMIN_OTP_PEPPER = original;
  }
});

test('admin auth route uses the hardened helper and never stores plaintext OTP', () => {
  assert.match(routeSource, /require\(['"]\.\.\/security\/admin-otp['"]\)/);
  assert.match(routeSource, /otpHash:\s*hashOtp\(challengeId, otp\)/);
  assert.doesNotMatch(routeSource, /\n\s+otp,\s*\n\s+deviceInfo/);
  assert.match(routeSource, /pending\.attempts >= MAX_ATTEMPTS/);
});

test('OTP expiry, one-time challenge consumption and the admin 503 hold remain enforced', () => {
  assert.match(routeSource, /!Number\.isFinite\(pending\.expiresAt\) \|\| now >= pending\.expiresAt/);
  assert.match(routeSource, /delete st\.pendingOtps\[challengeId\];\s+const token = crypto\.randomBytes/);
  assert.match(routeSource, /ADMIN_AUTH_NOT_CONFIGURED/);
  assert.match(routeSource, /router\.use\(\(req, res\) => res\.status\(503\)/);
});
