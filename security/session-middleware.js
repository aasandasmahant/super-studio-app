'use strict';

const crypto = require('crypto');
const { digestSecret } = require('./auth-primitives');

const SESSION_COOKIE = 'ss_session';
const CSRF_COOKIE = 'ss_csrf';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function parseCookies(header) {
  const result = Object.create(null);
  for (const part of String(header || '').split(';')) {
    const index = part.indexOf('=');
    if (index < 1) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (!key || Object.prototype.hasOwnProperty.call(result, key)) continue;
    try { result[key] = decodeURIComponent(value); } catch (_) { result[key] = ''; }
  }
  return result;
}

function cookieOptions({ secure = process.env.NODE_ENV === 'production', sameSite = 'Lax', maxAgeSeconds } = {}) {
  const parts = ['Path=/', 'HttpOnly', 'SameSite=' + sameSite];
  if (secure) parts.push('Secure');
  if (Number.isInteger(maxAgeSeconds)) parts.push('Max-Age=' + Math.max(0, maxAgeSeconds));
  return parts.join('; ');
}

function createSessionCookie(token, options = {}) {
  if (typeof token !== 'string' || token.length < 20) throw new Error('A valid opaque session token is required.');
  return SESSION_COOKIE + '=' + encodeURIComponent(token) + '; ' + cookieOptions(options);
}

function clearSessionCookie(options = {}) {
  return SESSION_COOKIE + '=; ' + cookieOptions({ ...options, maxAgeSeconds: 0 });
}

function createCsrfCookie(token, { secret = process.env.CSRF_SECRET, secure = process.env.NODE_ENV === 'production' } = {}) {
  if (typeof token !== 'string' || !verifyCsrfToken(token, secret || '')) throw new Error('A valid signed CSRF token is required.');
  return CSRF_COOKIE + '=' + encodeURIComponent(token) + '; Path=/; SameSite=Strict' + (secure ? '; Secure' : '');
}

function createCsrfToken(secret, nonce = crypto.randomBytes(32).toString('base64url')) {
  if (typeof secret !== 'string' || secret.length < 32) throw new Error('CSRF_SECRET must contain at least 32 characters.');
  const signature = crypto.createHmac('sha256', secret).update(nonce).digest('base64url');
  return nonce + '.' + signature;
}

function verifyCsrfToken(token, secret) {
  if (typeof token !== 'string' || typeof secret !== 'string' || secret.length < 32) return false;
  const splitAt = token.lastIndexOf('.');
  if (splitAt < 1) return false;
  const nonce = token.slice(0, splitAt);
  const supplied = Buffer.from(token.slice(splitAt + 1));
  const expected = Buffer.from(crypto.createHmac('sha256', secret).update(nonce).digest('base64url'));
  return supplied.length === expected.length && crypto.timingSafeEqual(supplied, expected);
}

function csrfProtection({ secret = process.env.CSRF_SECRET } = {}) {
  return function csrfMiddleware(req, res, next) {
    if (SAFE_METHODS.has(String(req.method || 'GET').toUpperCase())) return next();
    if (!secret || secret.length < 32) {
      return res.status(503).json({ ok: false, code: 'CSRF_NOT_CONFIGURED', error: 'Request protection is not configured.' });
    }
    const cookies = parseCookies(req.headers && req.headers.cookie);
    const cookieToken = cookies[CSRF_COOKIE] || '';
    const headerToken = String((req.headers && (req.headers['x-csrf-token'] || req.headers['X-CSRF-Token'])) || '');
    if (!cookieToken || !headerToken ||
        cookieToken.length !== headerToken.length ||
        !crypto.timingSafeEqual(Buffer.from(cookieToken), Buffer.from(headerToken)) ||
        !verifyCsrfToken(cookieToken, secret)) {
      return res.status(403).json({ ok: false, code: 'CSRF_INVALID', error: 'Request verification failed.' });
    }
    return next();
  };
}

function createRateLimiter({ windowMs = 60_000, max = 10, keyGenerator } = {}) {
  if (!Number.isInteger(windowMs) || windowMs < 1000 || !Number.isInteger(max) || max < 1) {
    throw new Error('Invalid rate limit configuration.');
  }
  const buckets = new Map();
  return function rateLimit(req, res, next) {
    const key = String(keyGenerator ? keyGenerator(req) : (req.socket && req.socket.remoteAddress) || 'unknown').slice(0, 160);
    const now = Date.now();
    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) bucket = { count: 0, resetAt: now + windowMs };
    bucket.count += 1;
    buckets.set(key, bucket);
    if (buckets.size > 10_000) {
      for (const [entryKey, entry] of buckets) if (entry.resetAt <= now) buckets.delete(entryKey);
      if (buckets.size > 10_000) buckets.delete(buckets.keys().next().value);
    }
    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(Math.max(0, max - bucket.count)));
    res.setHeader('RateLimit-Reset', String(Math.ceil(bucket.resetAt / 1000)));
    if (bucket.count > max) {
      res.setHeader('Retry-After', String(Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))));
      return res.status(429).json({ ok: false, code: 'RATE_LIMITED', error: 'Too many requests. Try again later.' });
    }
    return next();
  };
}

function authenticateSession({ cookieName = SESSION_COOKIE, loadModels } = {}) {
  return async function sessionAuthentication(req, res, next) {
    try {
      const token = parseCookies(req.headers && req.headers.cookie)[cookieName];
      if (!token) return res.status(401).json({ ok: false, code: 'AUTH_REQUIRED', error: 'Sign-in is required.' });
      const models = typeof loadModels === 'function'
        ? await loadModels()
        : {
            AuthSession: require('../models/AuthSession'),
            AuthUser: require('../models/AuthUser')
          };
      const { AuthSession, AuthUser } = models;
      const session = await AuthSession.findOne({
        tokenHash: digestSecret(token),
        revokedAt: null,
        expiresAt: { $gt: new Date() }
      }).select('+tokenHash').lean();
      if (!session) return res.status(401).json({ ok: false, code: 'SESSION_INVALID', error: 'Session is invalid or expired.' });
      const user = await AuthUser.findOne({ _id: session.userId, status: 'active' }).select('_id name email role').lean();
      if (!user) return res.status(401).json({ ok: false, code: 'ACCOUNT_INACTIVE', error: 'Account is unavailable.' });
      req.auth = { userId: String(user._id), name: user.name, email: user.email, role: user.role, sessionId: String(session._id) };
      return next();
    } catch (_) {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(503).json({
        ok: false,
        code: 'AUTH_STORAGE_UNAVAILABLE',
        error: 'Secure account storage is unavailable. Authentication is temporarily disabled.'
      });
    }
  };
}

module.exports = {
  SESSION_COOKIE, CSRF_COOKIE, parseCookies, cookieOptions,
  createSessionCookie, clearSessionCookie, createCsrfCookie, createCsrfToken,
  verifyCsrfToken, csrfProtection, createRateLimiter, authenticateSession
};
