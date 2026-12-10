'use strict';

const crypto = require('node:crypto');

const MIN_PEPPER_BYTES = 32;

function getPepper(value = process.env.ADMIN_OTP_PEPPER) {
  if (typeof value !== 'string' || Buffer.byteLength(value, 'utf8') < MIN_PEPPER_BYTES) {
    throw new Error('ADMIN_OTP_PEPPER_NOT_CONFIGURED');
  }
  return value;
}

function isOtpPepperConfigured(value = process.env.ADMIN_OTP_PEPPER) {
  return typeof value === 'string' && Buffer.byteLength(value, 'utf8') >= MIN_PEPPER_BYTES;
}

function hashOtp(challengeId, otp, pepper) {
  const key = getPepper(pepper);
  if (typeof challengeId !== 'string' || !challengeId || typeof otp !== 'string' || !/^\\d{6}$/.test(otp)) {
    throw new Error('INVALID_OTP_INPUT');
  }
  return crypto.createHmac('sha256', key)
    .update(challengeId, 'utf8')
    .update(':', 'utf8')
    .update(otp, 'utf8')
    .digest('hex');
}

function verifyOtp(challengeId, otp, storedHash, pepper) {
  if (!/^[a-f0-9]{64}$/i.test(storedHash || '') || typeof otp !== 'string' || !/^\\d{6}$/.test(otp)) {
    return false;
  }
  let supplied;
  try {
    supplied = Buffer.from(hashOtp(challengeId, otp, pepper), 'hex');
  } catch (_) {
    return false;
  }
  const expected = Buffer.from(storedHash, 'hex');
  return expected.length === supplied.length && crypto.timingSafeEqual(expected, supplied);
}

module.exports = { hashOtp, verifyOtp, isOtpPepperConfigured, MIN_PEPPER_BYTES };
