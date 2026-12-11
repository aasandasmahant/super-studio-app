'use strict';

const crypto = require('node:crypto');

function getSecret() {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (typeof secret !== 'string' || Buffer.byteLength(secret, 'utf8') < 32) {
    throw new Error('ADMIN_SESSION_SECRET must be configured with at least 32 characters.');
  }
  return secret;
}

function createSessionToken(adminId = 'admin', ttlSeconds = 3600) {
  const subject = String(adminId || '').trim();
  if (!subject || subject.length > 128) throw new Error('A valid admin identity is required.');
  if (!Number.isInteger(ttlSeconds) || ttlSeconds < 60 || ttlSeconds > 86400) {
    throw new Error('Session lifetime must be between 60 and 86400 seconds.');
  }
  const payload = Buffer.from(JSON.stringify({
    sub: subject,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds
  })).toString('base64url');
  const signature = crypto.createHmac('sha256', getSecret()).update(payload).digest('base64url');
  return payload + '.' + signature;
}

function verifySessionToken(token) {
  if (typeof token !== 'string' || token.length > 2048) return null;
  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;

  let expected;
  try {
    expected = crypto.createHmac('sha256', getSecret()).update(parts[0]).digest();
  } catch (_) {
    return null;
  }

  let supplied;
  try {
    supplied = Buffer.from(parts[1], 'base64url');
  } catch (_) {
    return null;
  }
  if (supplied.length !== expected.length || !crypto.timingSafeEqual(supplied, expected)) return null;

  try {
    const data = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    const now = Math.floor(Date.now() / 1000);
    if (!data || typeof data.sub !== 'string' || !data.sub || data.sub.length > 128 ||
        !Number.isInteger(data.exp) || data.exp <= now) return null;
    return data;
  } catch (_) {
    return null;
  }
}

module.exports = { createSessionToken, verifySessionToken };
