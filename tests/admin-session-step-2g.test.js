'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'routes', 'adminAuth.js'), 'utf8');
const otpCrypto = fs.readFileSync(path.join(__dirname, '..', 'security', 'otp-crypto.js'), 'utf8');

test('OTP persistence stores a challenge-bound HMAC rather than the plaintext code', () => {
  assert.match(source, /const \{ hashOtp, verifyOtp, isOtpPepperConfigured \} = require\('\.\.\/security\/otp-crypto'\)/);
  assert.match(source, /otpHash:\s*hashOtp\(challengeId, otp\)/);
  assert.doesNotMatch(source, /\n\s+otp,\s*\n\s+deviceInfo/);
  assert.match(otpCrypto, /createHmac\('sha256', key\)/);
  assert.match(otpCrypto, /timingSafeEqual\(expected, supplied\)/);
});

test('OTP verification enforces a finite expiry and rejects at the expiry boundary', () => {
  assert.match(source, /!Number\.isFinite\(pending\.expiresAt\) \|\| now >= pending\.expiresAt/);
  assert.match(source, /delete st\.pendingOtps\[challengeId\]/);
});

test('OTP failures are counted and the challenge is destroyed at the attempt limit', () => {
  assert.match(source, /pending\.attempts = .*\+ 1/);
  assert.match(source, /pending\.attempts >= MAX_ATTEMPTS/);
  assert.match(source, /OTP_ATTEMPTS_EXCEEDED/);
});

test('successful OTP verification consumes the challenge before issuing a session', () => {
  assert.match(source, /delete st\.pendingOtps\[challengeId\];\s+const token = crypto\.randomBytes/);
});

test('the admin authentication 503 hold remains active', () => {
  assert.match(source, /router\.use\(\(req, res\) => res\.status\(503\)/);
  assert.match(source, /ADMIN_AUTH_NOT_CONFIGURED/);
});
