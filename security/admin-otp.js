'use strict';

const crypto = require('node:crypto');

const MIN_PEPPER_BYTES = 32;

function getOtpPepper() {
  const pepper = process.env.ADMIN_OTP_PEPPER;
  if (typeof pepper !== 'string' || Buffer.byteLength(pepper, 'utf8') < MIN_PEPPER_BYTES) {
    throw new Error('ADMIN_OTP_PEPPER must be configured with at least 32 bytes.');
  }
  return pepper;
}

function hashOtp(challengeId, otp) {
  if (typeof challengeId !== 'string' || !challengeId.trim()) {
    throw new TypeError('A challengeId is required.');
  }
  if (typeof otp !== 'string' || !/^\\d{6}$/.test(otp)) {
    throw new TypeError('OTP must be a six-digit string.');
  }
  return crypto.createHmac('sha256', getOtpPepper())
    .update(challengeId + ':' + otp, 'utf8')
    .digest('hex');
}

function verifyOtp(challengeId, otp, storedHash) {
  if (typeof storedHash !== 'string' || !/^[a-f0-9]{64}$/i.test(storedHash)) return false;
  let supplied;
  try {
    supplied = Buffer.from(hashOtp(challengeId, otp), 'hex');
  } catch {
    return false;
  }
  const expected = Buffer.from(storedHash, 'hex');
  return expected.length === supplied.length && crypto.timingSafeEqual(expected, supplied);
}

module.exports = { hashOtp, verifyOtp };
