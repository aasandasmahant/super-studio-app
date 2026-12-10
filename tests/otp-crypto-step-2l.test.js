'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { hashOtp, verifyOtp, isOtpPepperConfigured, MIN_PEPPER_BYTES } = require('../security/otp-crypto');

const pepper = 'test-only-pepper-with-at-least-32-bytes';

test('OTP HMAC requires a server-side pepper of at least 32 bytes', () => {
  assert.equal(isOtpPepperConfigured(pepper), true);
  assert.equal(isOtpPepperConfigured('too-short'), false);
  assert.throws(() => hashOtp('challenge-1', '123456', 'too-short'), /ADMIN_OTP_PEPPER_NOT_CONFIGURED/);
});

test('OTP digest is keyed, challenge-bound and verifies only the exact code', () => {
  const digest = hashOtp('challenge-1', '123456', pepper);
  assert.match(digest, /^[a-f0-9]{64}$/);
  assert.equal(verifyOtp('challenge-1', '123456', digest, pepper), true);
  assert.equal(verifyOtp('challenge-2', '123456', digest, pepper), false);
  assert.equal(verifyOtp('challenge-1', '123457', digest, pepper), false);
  assert.equal(verifyOtp('challenge-1', '123456', digest, 'different-pepper-that-is-also-32-bytes-long'), false);
});

test('OTP verifier fails closed for missing pepper and malformed inputs', () => {
  const digest = hashOtp('challenge-1', '123456', pepper);
  assert.equal(verifyOtp('challenge-1', '123456', digest, ''), false);
  assert.equal(verifyOtp('challenge-1', '12x456', digest, pepper), false);
  assert.equal(verifyOtp('challenge-1', '123456', 'not-a-digest', pepper), false);
});
