const crypto = require('node:crypto');

const MAX_TTL_SECONDS = 8 * 60 * 60;
const MIN_SECRET_BYTES = 32;

function getSessionSecret() {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (typeof secret !== 'string' || Buffer.byteLength(secret, 'utf8') < MIN_SECRET_BYTES) {
    throw new Error('ADMIN_SESSION_SECRET must be configured with at least 32 bytes.');
  }
  return secret;
}

function createSessionToken(adminId, ttlSeconds = 3600) {
  if (typeof adminId !== 'string' || !adminId.trim()) {
    throw new TypeError('A non-empty adminId is required.');
  }
  if (!Number.isSafeInteger(ttlSeconds) || ttlSeconds < 1 || ttlSeconds > MAX_TTL_SECONDS) {
    throw new RangeError('ttlSeconds must be an integer between 1 and 28800.');
  }

  const secret = getSessionSecret();
  const payload = Buffer.from(JSON.stringify({
    sub: adminId.trim(),
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  })).toString('base64url');
  const signature = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return payload + '.' + signature;
}

function verifySessionToken(token) {
  if (typeof token !== 'string' || token.length > 4096) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, signature] = parts;
  if (!/^[A-Za-z0-9_-]+$/.test(payload) || !/^[A-Za-z0-9_-]{43}$/.test(signature)) return null;

  let secret;
  try {
    secret = getSessionSecret();
  } catch {
    return null;
  }

  const expected = crypto.createHmac('sha256', secret).update(payload).digest();
  let supplied;
  try {
    supplied = Buffer.from(signature, 'base64url');
  } catch {
    return null;
  }
  if (supplied.length !== expected.length || !crypto.timingSafeEqual(supplied, expected)) return null;

  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    const now = Math.floor(Date.now() / 1000);
    if (!data || typeof data.sub !== 'string' || !data.sub.trim()) return null;
    if (!Number.isSafeInteger(data.exp) || data.exp <= now) return null;
    return data;
  } catch {
    return null;
  }
}

module.exports = { createSessionToken, verifySessionToken };
