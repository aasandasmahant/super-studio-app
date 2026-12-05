'use strict';

const express = require('express');
const router = express.Router();
const { connectDatabase } = require('../config/db');
const AuthUser = require('../models/AuthUser');
const AuthSession = require('../models/AuthSession');
const auth = require('../security/auth-primitives');
const sessionTools = require('../security/session-middleware');

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const secureCookie = process.env.NODE_ENV === 'production';
const registerLimit = sessionTools.createRateLimiter({ windowMs: 15 * 60 * 1000, max: 5 });
const loginLimit = sessionTools.createRateLimiter({ windowMs: 15 * 60 * 1000, max: 10 });

async function ensureDatabase() {
  const result = await connectDatabase();
  if (!result || result.connected !== true) {
    const error = new Error('Authentication database is not configured.');
    error.status = 503;
    error.code = 'AUTH_DATABASE_NOT_CONFIGURED';
    throw error;
  }
}

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function requireCsrf(req, res, next) {
  return sessionTools.csrfProtection()(req, res, next);
}

function issueCsrf(req, res) {
  const secret = process.env.CSRF_SECRET || '';
  if (secret.length < 32) {
    return res.status(503).json({ ok: false, code: 'CSRF_NOT_CONFIGURED', error: 'CSRF_SECRET must be configured before authentication is enabled.' });
  }
  const token = sessionTools.createCsrfToken(secret);
  res.setHeader('Set-Cookie', sessionTools.createCsrfCookie(token, { secret, secure: secureCookie }));
  return res.json({ ok: true, csrfToken: token });
}

function publicUser(user) {
  return { id: String(user._id), name: user.name, email: user.email, role: user.role };
}

async function createLoginSession(req, res, user) {
  const rawToken = auth.createOpaqueToken(32);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await AuthSession.create({
    userId: user._id,
    tokenHash: auth.digestSecret(rawToken),
    expiresAt,
    userAgent: String(req.headers['user-agent'] || '').slice(0, 300)
  });
  res.append('Set-Cookie', sessionTools.createSessionCookie(rawToken, {
    secure: secureCookie, maxAgeSeconds: Math.floor(SESSION_TTL_MS / 1000)
  }));
  return res.json({ ok: true, user: publicUser(user), expiresAt: expiresAt.toISOString() });
}

// Obtain a signed double-submit CSRF token before any authentication mutation.
router.get('/csrf', issueCsrf);

router.post('/register', registerLimit, requireCsrf, asyncRoute(async (req, res) => {
  await ensureDatabase();
  const body = req.body || {};
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = auth.normalizeEmail(body.email);
  const password = typeof body.password === 'string' ? body.password : '';
  if (name.length < 2 || name.length > 80 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return res.status(400).json({ ok: false, code: 'INVALID_REGISTRATION', error: 'Enter a valid name and email address.' });
  }
  const passwordCheck = auth.validatePassword(password);
  if (!passwordCheck.ok) return res.status(400).json({ ok: false, code: 'WEAK_PASSWORD', error: passwordCheck.message });
  const passwordHash = await auth.hashPassword(password);
  try {
    const user = await AuthUser.create({ name, email, passwordHash, role: 'user', status: 'active' });
    return res.status(201).json({ ok: true, user: publicUser(user), message: 'Account created. Sign in to continue.' });
  } catch (error) {
    if (error && error.code === 11000) return res.status(409).json({ ok: false, code: 'EMAIL_ALREADY_REGISTERED', error: 'An account with this email already exists.' });
    throw error;
  }
}));

router.post('/login', loginLimit, requireCsrf, asyncRoute(async (req, res) => {
  await ensureDatabase();
  const body = req.body || {};
  const email = auth.normalizeEmail(body.email);
  const password = typeof body.password === 'string' ? body.password : '';
  if (!email || !password || email.length > 254) {
    return res.status(400).json({ ok: false, code: 'INVALID_CREDENTIALS', error: 'Email and password are required.' });
  }
  const user = await AuthUser.findOne({ email, status: 'active' }).select('+passwordHash');
  if (!user || !(await auth.verifyPassword(password, user.passwordHash))) {
    return res.status(401).json({ ok: false, code: 'INVALID_CREDENTIALS', error: 'Email or password is incorrect.' });
  }
  user.lastLoginAt = new Date();
  await user.save();
  return createLoginSession(req, res, user);
}));

router.get('/me', sessionTools.authenticateSession(), (req, res) => {
  return res.json({ ok: true, user: {
    id: req.auth.userId, name: req.auth.name, email: req.auth.email, role: req.auth.role
  }});
});

router.post('/logout', requireCsrf, sessionTools.authenticateSession(), asyncRoute(async (req, res) => {
  await ensureDatabase();
  await AuthSession.updateOne({ _id: req.auth.sessionId, revokedAt: null }, { $set: { revokedAt: new Date() } });
  res.append('Set-Cookie', sessionTools.clearSessionCookie({ secure: secureCookie }));
  return res.json({ ok: true, loggedOut: true });
}));

module.exports = router;
