const express = require('express');
const crypto = require('crypto');
const { loadAdminState } = require("../security/admin-state-store");
let __persistedAdminState = null;
function getPersistentAdminState() {
  if (!__persistedAdminState) __persistedAdminState = loadAdminState();
  return __persistedAdminState;
}

const router = express.Router();

// SECURITY HOLD: this Express router is not mounted by the native HTTP server,
// initial owner provisioning is not configured, and real OTP email delivery is absent.
// Keep every route disabled until deployment wiring and bootstrap are independently secured.
router.use((req, res) => res.status(503).json({
  ok: false,
  code: 'ADMIN_AUTH_NOT_CONFIGURED',
  message: 'Admin authentication is unavailable until persistent storage, owner authorization and real OTP delivery are configured.'
}));

const OTP_TTL_MS = 60 * 1000; // 1 minute expiry
const MAX_ATTEMPTS = 5;
const LOCK_MS = 10 * 60 * 1000;

function hashPassword(password, salt) {
  const s = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), s, 64).toString('hex');
  return `${s}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, originalHex] = storedHash.split(':');
  const derivedBuf = crypto.scryptSync(String(password), salt, 64);
  const originalBuf = Buffer.from(originalHex, 'hex');
  if (derivedBuf.length !== originalBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, originalBuf);
}

function getAuthState() {
  const st = getPersistentAdminState();
  if (!Array.isArray(st.staff)) st.staff = [];
  if (!Array.isArray(st.sessions)) st.sessions = [];
  if (!Array.isArray(st.loginLogs)) st.loginLogs = [];
  if (!st.pendingOtps || typeof st.pendingOtps !== 'object' || Array.isArray(st.pendingOtps)) {
    st.pendingOtps = {};
  }
  if (!st.attempts || typeof st.attempts !== 'object' || Array.isArray(st.attempts)) {
    st.attempts = {};
  }
  return st;
}

function hashSessionToken(token) {
  return crypto.createHash("sha256").update(String(token || "")).digest("hex");
}

function hashOtp(challengeId, otp) {
  return crypto.createHash("sha256").update(`${challengeId}:${otp}`).digest("hex");
}

function verifyOtp(challengeId, otp, storedHash) {
  if (!/^[a-f0-9]{64}$/i.test(storedHash || "")) return false;
  const expected = Buffer.from(storedHash, "hex");
  const supplied = Buffer.from(hashOtp(challengeId, otp), "hex");
  return expected.length === supplied.length && crypto.timingSafeEqual(expected, supplied);
}


function recordLog(st, entry) {
  st.loginLogs.unshift({
    id: 'log_' + Date.now() + '_' + crypto.randomBytes(3).toString('hex'),
    createdAt: new Date().toISOString(),
    ...entry
  });
}

function cleanText(val, maxLen = 120) {
  if (typeof val !== 'string') return '';
  return val.replace(/[<>]/g, '').trim().slice(0, maxLen);
}

const ALLOWED_ROLES = ['owner', 'chat', 'payment', 'support', 'product'];

// Register or set staff user with verified email, name, role, and password
router.post('/staff', requireOwner, (req, res) => {
  const body = req.body || {};
  const name = cleanText(body.name, 80);
  const email = cleanText(body.email, 120).toLowerCase();
  const role = cleanText(body.role, 20).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';
  const emailVerified = body.emailVerified === true;

  if (!name || !email || !email.includes('@')) {
    return res.status(400).json({ ok: false, error: 'valid name and email required' });
  }
  if (!emailVerified) {
    return res.status(400).json({ ok: false, error: 'email must be verified before assigning role/password' });
  }
  if (!ALLOWED_ROLES.includes(role)) {
    return res.status(400).json({ ok: false, error: 'invalid role' });
  }
  if (password.length < 8) {
    return res.status(400).json({ ok: false, error: 'password must be at least 8 characters' });
  }

  const st = getAuthState();
  const existing = st.staff.find((u) => u.email === email);
  if (existing) {
    existing.name = name;
    existing.role = role;
    existing.emailVerified = true;
    existing.active = body.active !== false;
    existing.passwordHash = hashPassword(password);
    existing.passwordUpdatedAt = new Date().toISOString();
    recordLog(st, { event: 'STAFF_UPDATED', email, role, by: 'owner_admin' });
    return res.json({ ok: true, staff: { id: existing.id, name: existing.name, email: existing.email, role: existing.role, active: existing.active } });
  }

  const user = {
    id: 'stf_' + Date.now() + '_' + crypto.randomBytes(3).toString('hex'),
    name,
    email,
    role,
    emailVerified: true,
    active: body.active !== false,
    passwordHash: hashPassword(password),
    createdAt: new Date().toISOString(),
    passwordUpdatedAt: new Date().toISOString()
  };
  st.staff.unshift(user);
  recordLog(st, { event: 'STAFF_CREATED', email, role, by: 'owner_admin' });
  res.status(201).json({ ok: true, staff: { id: user.id, name: user.name, email: user.email, role: user.role, active: user.active } });
});

// Step 1 of login: verify email, password, and role -> generate 1-minute OTP for owner mail
router.post('/login/request-otp', (req, res) => {
  const body = req.body || {};
  const email = cleanText(body.email, 120).toLowerCase();
  const role = cleanText(body.role, 20).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';
  const deviceInfo = cleanText(body.deviceInfo || req.headers['user-agent'] || 'unknown_device', 180);

  if (!email || !password || !ALLOWED_ROLES.includes(role)) {
    return res.status(400).json({ ok: false, error: 'email, password, and valid role required' });
  }

  const st = getAuthState();
  const now = Date.now();
  const att = st.attempts[email] || { count: 0, lockedUntil: 0 };
  if (att.lockedUntil > now) {
    recordLog(st, { event: 'LOGIN_LOCKED', email, role, deviceInfo });
    return res.status(429).json({ ok: false, error: 'too many failed attempts, try later' });
  }

  const user = st.staff.find((u) => u.email === email && u.active !== false);
  if (!user || user.role !== role || !verifyPassword(password, user.passwordHash)) {
    att.count += 1;
    if (att.count >= MAX_ATTEMPTS) {
      att.lockedUntil = now + LOCK_MS;
      att.count = 0;
    }
    st.attempts[email] = att;
    recordLog(st, { event: 'LOGIN_FAILED_MISMATCH', email, role, deviceInfo });
    return res.status(401).json({ ok: false, error: 'invalid credentials or role mismatch' });
  }

  st.attempts[email] = { count: 0, lockedUntil: 0 };
  const otp = String(crypto.randomInt(100000, 999999));
  const challengeId = 'otp_' + crypto.randomBytes(8).toString('hex');
  const expiresAt = now + OTP_TTL_MS;

  st.pendingOtps[challengeId] = {
    challengeId,
    userId: user.id,
    email: user.email,
    role: user.role,
    otpHash: hashOtp(challengeId, otp),
    attempts: 0,
    deviceInfo,
    expiresAt
  };

  recordLog(st, {
    event: 'ADMIN_OTP_ISSUED',
    email: user.email,
    role: user.role,
    deviceInfo,
    otpExpiresInSec: 60
  });

  // Note: connect real SMTP/mail transport in server env to deliver to owner email
  res.json({
    ok: true,
    challengeId,
    expiresInSeconds: 60,
    ownerMailDelivery: 'requires_smtp_config'
  });
});

// Step 2 of login: verify 1-minute OTP and issue session visible in owner dashboard
router.post('/login/verify-otp', (req, res) => {
  const body = req.body || {};
  const challengeId = cleanText(body.challengeId, 80);
  const otp = cleanText(body.otp, 10);

  if (!challengeId || !otp) {
    return res.status(400).json({ ok: false, error: 'challengeId and otp required' });
  }

  const st = getAuthState();
  const pending = st.pendingOtps[challengeId];
  if (!pending) {
    return res.status(404).json({ ok: false, error: 'otp challenge not found' });
  }

  const now = Date.now();
  if (!Number.isFinite(pending.expiresAt) || now >= pending.expiresAt) {
    delete st.pendingOtps[challengeId];
    recordLog(st, { event: 'ADMIN_OTP_EXPIRED', email: pending.email, role: pending.role });
    return res.status(400).json({ ok: false, error: 'otp expired (1 minute limit exceeded)' });
  }

  if (!verifyOtp(challengeId, otp, pending.otpHash)) {
    pending.attempts = (Number.isInteger(pending.attempts) && pending.attempts >= 0 ? pending.attempts : 0) + 1;
    const attemptsRemaining = Math.max(0, MAX_ATTEMPTS - pending.attempts);
    recordLog(st, { event: 'ADMIN_OTP_INVALID', email: pending.email, role: pending.role, attemptsRemaining });
    if (pending.attempts >= MAX_ATTEMPTS) {
      delete st.pendingOtps[challengeId];
      recordLog(st, { event: 'ADMIN_OTP_CHALLENGE_LOCKED', email: pending.email, role: pending.role });
      return res.status(429).json({ ok: false, code: 'OTP_ATTEMPTS_EXCEEDED', error: 'too many invalid otp attempts' });
    }
    return res.status(401).json({ ok: false, code: 'INVALID_OTP', attemptsRemaining, error: 'invalid otp' });
  }

  delete st.pendingOtps[challengeId];
  const token = crypto.randomBytes(24).toString('hex');
  const session = {
    sessionId: 'ses_' + crypto.randomBytes(6).toString('hex'),
    tokenHash: hashSessionToken(token),
    userId: pending.userId,
    email: pending.email,
    role: pending.role,
    deviceInfo: pending.deviceInfo,
    active: true,
    createdAt: new Date().toISOString(),
    loggedInAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString()
  };
  st.sessions.unshift(session);

  recordLog(st, {
    event: 'ADMIN_LOGIN_SUCCESS',
    email: pending.email,
    role: pending.role,
    deviceInfo: pending.deviceInfo,
    sessionId: session.sessionId
  });

  res.json({
    ok: true,
    sessionId: session.sessionId,
    token,
    role: session.role,
    email: session.email,
    loggedInAt: session.loggedInAt
  });
});

// Owner Admin visibility: active sessions and login/security logs
router.get('/monitor', requireOwner, (req, res) => {
  const st = getAuthState();
  res.json({
    ok: true,
    activeSessions: st.sessions.filter((s) => s.active).map((s) => ({
      sessionId: s.sessionId,
      email: s.email,
      role: s.role,
      deviceInfo: s.deviceInfo,
      loggedInAt: s.loggedInAt
    })),
    loginLogs: st.loginLogs
  });
});

// Owner Admin can revoke/logout any session immediately
router.post('/sessions/:sessionId/revoke', requireOwner, (req, res) => {
  const sessionId = cleanText(req.params.sessionId, 80);
  const st = getAuthState();
  const ses = st.sessions.find((s) => s.sessionId === sessionId);
  if (!ses) {
    return res.status(404).json({ ok: false, error: 'session not found' });
  }
  ses.active = false;
  ses.revokedAt = new Date().toISOString();
  recordLog(st, { event: 'SESSION_REVOKED_BY_OWNER', sessionId, email: ses.email, role: ses.role });
  res.json({ ok: true, sessionId, active: false });
});
function requireOwner(req, res, next) {
  const header = req.headers.authorization || "";
  const match = header.match(/^Bearer\s+([a-f0-9]{48})$/i);
  if (!match) {
    return res.status(401).json({ ok: false, error: "owner_authentication_required" });
  }
  const state = getAuthState();
  const incomingHash = hashSessionToken(match[1]);
  const now = Date.now();
  const session = (state.sessions || []).find((item) => {
    if (!item || item.active === false || item.revoked || item.role !== "owner") return false;
    if (!/^[a-f0-9]{64}$/i.test(item.tokenHash || "")) return false;
    const expiresAtMs = typeof item.expiresAt === "string" ? Date.parse(item.expiresAt) : NaN;
    if (!Number.isFinite(expiresAtMs) || expiresAtMs <= now) {
      item.active = false;
      item.revoked = true;
      return false;
    }
    const stored = Buffer.from(item.tokenHash, "hex");
    const incoming = Buffer.from(incomingHash, "hex");
    return stored.length === incoming.length && crypto.timingSafeEqual(stored, incoming);
  });
  if (!session) {
    return res.status(401).json({ ok: false, error: "owner_session_invalid_or_expired" });
  }
  req.ownerSession = session;
  next();
}

router.post("/logout", (req, res) => {
  const header = req.headers.authorization || "";
  const match = header.match(/^Bearer\s+([a-f0-9]{48})$/i);
  if (!match) {
    return res.status(401).json({ ok: false, error: "invalid_session_token" });
  }
  const state = getAuthState();
  const incomingHash = hashSessionToken(match[1]);
  const session = (state.sessions || []).find((item) => {
    if (!item || !/^[a-f0-9]{64}$/i.test(item.tokenHash || "")) return false;
    const stored = Buffer.from(item.tokenHash, "hex");
    const incoming = Buffer.from(incomingHash, "hex");
    return stored.length === incoming.length && crypto.timingSafeEqual(stored, incoming);
  });
  if (session) {
    session.active = false;
    session.revoked = true;
    session.revokedAt = new Date().toISOString();
  }
  return res.json({ ok: true, message: "Session logged out" });
});

router.requireOwner = requireOwner;


module.exports = router;
