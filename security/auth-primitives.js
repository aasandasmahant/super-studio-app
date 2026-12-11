const crypto = require('crypto');
const { promisify } = require('util');

const scrypt = promisify(crypto.scrypt);
const KEY_LENGTH = 64;
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

function normalizeEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function validatePassword(value) {
  if (typeof value !== 'string' || value.length < 12 || value.length > 128) {
    return { ok: false, message: 'Password must be 12–128 characters long.' };
  }
  if (!/[a-z]/.test(value) || !/[A-Z]/.test(value) || !/[0-9]/.test(value)) {
    return { ok: false, message: 'Password must include upper-case, lower-case and numeric characters.' };
  }
  return { ok: true };
}

function isSupportedPasswordHash(encoded) {
  if (typeof encoded !== 'string' || encoded.length > 512) return false;
  const parts = encoded.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt' || parts[1] !== '16384' || parts[2] !== '8' || parts[3] !== '1') return false;
  if (!/^[A-Za-z0-9_-]{22}$/.test(parts[4]) || !/^[A-Za-z0-9_-]{86}$/.test(parts[5])) return false;
  try {
    const salt = Buffer.from(parts[4], 'base64url');
    const derived = Buffer.from(parts[5], 'base64url');
    return salt.length === 16 && derived.length === KEY_LENGTH &&
      salt.toString('base64url') === parts[4] && derived.toString('base64url') === parts[5];
  } catch (_) {
    return false;
  }
}

async function hashPassword(password) {
  const check = validatePassword(password);
  if (!check.ok) throw new Error(check.message);
  const salt = crypto.randomBytes(16);
  const derived = await scrypt(password, salt, KEY_LENGTH, SCRYPT_OPTIONS);
  return ['scrypt', '16384', '8', '1', salt.toString('base64url'), derived.toString('base64url')].join('$');
}

async function verifyPassword(password, encoded) {
  if (typeof password !== 'string' || !isSupportedPasswordHash(encoded)) return false;
  const parts = encoded.split('$');
  try {
    const salt = Buffer.from(parts[4], 'base64url');
    const expected = Buffer.from(parts[5], 'base64url');
    const actual = await scrypt(password, salt, KEY_LENGTH, SCRYPT_OPTIONS);
    return crypto.timingSafeEqual(actual, expected);
  } catch (_) {
    return false;
  }
}

function createOpaqueToken(bytes = 32) {
  if (!Number.isInteger(bytes) || bytes < 32 || bytes > 64) throw new Error('Token size must be 32–64 bytes.');
  return crypto.randomBytes(bytes).toString('base64url');
}

function digestSecret(secret) {
  if (typeof secret !== 'string' || secret.length < 20) throw new Error('Secret is invalid.');
  return crypto.createHash('sha256').update(secret, 'utf8').digest('hex');
}

function createNumericCode() {
  return String(crypto.randomInt(0, 1000000)).padStart(6, '0');
}

module.exports = { normalizeEmail, validatePassword, isSupportedPasswordHash, hashPassword, verifyPassword, createOpaqueToken, digestSecret, createNumericCode };
