const express = require('express');
const { chatState, createRoom, addMessage, setUserAction } = require('../models/ChatAdmin');

const router = express.Router();

// SECURITY HOLD: deny privileged access until persistent Owner authentication,
// role-based authorization, CSRF protection and audit logging are mounted.
const adminApiUnavailable = require('../security/admin-api-guard');
router.use(adminApiUnavailable);

// SECURITY HOLD: deny privileged access until persistent Owner authentication,
// role-based authorization, CSRF protection and audit logging are mounted.
const adminApiUnavailable = require('../security/admin-api-guard');
router.use(adminApiUnavailable);
const crypto = require('crypto');
function requireAdminAccess(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  const expected = (process.env.ADMIN_KEY || 'ChangeMe123').trim();
  const hKey = String(req.headers['x-admin-key'] || '').trim();
  const auth = String(req.headers.authorization || '').trim();
  const bKey = auth.toLowerCase().startsWith('bearer ') ? auth.slice(7).trim() : '';
  const provided = hKey || bKey;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length === 0 || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ ok: false, error: 'Unauthorized: admin access denied' });
  }
  return next();
}

router.use(requireAdminAccess);

router.get('/analytics', (req, res) => {
  res.json({
    ok: true,
    stage: 6,
    analytics: {
      roomsCount: chatState.rooms.length,
      messagesCount: chatState.messages.length,
      mutedOrBannedCount: chatState.mutedOrBannedUsers.length,
      reportsCount: chatState.reportedMessages.length
    }
  });
});

router.post('/rooms', (req, res) => {
  const { name } = req.body || {};
  if (!name || !String(name).trim()) {
    return res.status(400).json({ ok: false, error: 'Room name is required' });
  }
  const room = createRoom({ name });
  res.status(201).json({ ok: true, room });
});

router.post('/messages', (req, res) => {
  const { roomId, userId, text } = req.body || {};
  if (!text || !String(text).trim()) {
    return res.status(400).json({ ok: false, error: 'Message text is required' });
  }
  const message = addMessage({ roomId, userId, text });
  res.status(201).json({ ok: true, message });
});

router.post('/moderate', (req, res) => {
  const { userId, action, reason } = req.body || {};
  if (!userId || !String(userId).trim()) {
    return res.status(400).json({ ok: false, error: 'userId is required' });
  }
  const entry = setUserAction({ userId, action, reason });
  res.status(201).json({ ok: true, moderation: entry });
});

router.get('/insights', (req, res) => {
  const state = typeof chatState !== 'undefined' && chatState ? chatState : { rooms: [], messages: [], mutedOrBannedUsers: [], reportedMessages: [] };
  const msgs = Array.isArray(state.messages) ? state.messages : [];
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;

  function buildPeriod(daysCount, label) {
    const startTs = now - daysCount * dayMs;
    const buckets = [];
    for (let i = daysCount - 1; i >= 0; i--) {
      const bStart = now - (i + 1) * dayMs;
      const bEnd = now - i * dayMs;
      const dayKey = new Date(bEnd).toISOString().slice(0, 10);
      const matching = msgs.filter((m) => {
        const ts = m && m.createdAt ? new Date(m.createdAt).getTime() : now;
        return ts >= bStart && ts < bEnd;
      });
      const activeUsers = new Set(matching.map((m) => m && m.userId).filter(Boolean));
      buckets.push({
        date: dayKey,
        messages: matching.length,
        activeUsers: activeUsers.size
      });
    }
    const periodMsgs = msgs.filter((m) => {
      const ts = m && m.createdAt ? new Date(m.createdAt).getTime() : now;
      return ts >= startTs;
    });
    const periodUsers = new Set(periodMsgs.map((m) => m && m.userId).filter(Boolean));
    return {
      range: label,
      totalMessages: periodMsgs.length,
      activeUsers: periodUsers.size,
      series: buckets
    };
  }

  const countryMap = {};
  const countryUsersMap = {};
  for (const m of msgs) {
    const c = (m && (m.country || m.countryCode) ? String(m.country || m.countryCode).trim() : 'Unknown') || 'Unknown';
    countryMap[c] = (countryMap[c] || 0) + 1;
    if (!countryUsersMap[c]) countryUsersMap[c] = new Set();
    if (m && m.userId) countryUsersMap[c].add(m.userId);
  }

  const topCountries = Object.keys(countryMap)
    .map((country) => ({
      country,
      messages: countryMap[country],
      activeUsers: countryUsersMap[country] ? countryUsersMap[country].size : 0
    }))
    .sort((a, b) => b.activeUsers - a.activeUsers || b.messages - a.messages);

  res.json({
    ok: true,
    generatedAt: new Date(now).toISOString(),
    graphs: {
      daily: buildPeriod(1, 'daily'),
      sevenDay: buildPeriod(7, '7d'),
      fifteenDay: buildPeriod(15, '15d'),
      monthly: buildPeriod(30, '30d')
    },
    topCountries
  });
});

router.get('/summary', (req, res) => {
  const state = typeof chatState !== 'undefined' && chatState ? chatState : { rooms: [], messages: [], mutedOrBannedUsers: [], reportedMessages: [] };
  const rooms = Array.isArray(state.rooms) ? state.rooms : [];
  const moderated = Array.isArray(state.mutedOrBannedUsers) ? state.mutedOrBannedUsers : [];
  const reports = Array.isArray(state.reportedMessages) ? state.reportedMessages : [];
  res.json({
    ok: true,
    roomsCount: rooms.length,
    rooms,
    mutedOrBannedCount: moderated.length,
    mutedOrBannedUsers: moderated,
    reportsCount: reports.length
  });
});

router.get('/reports', (req, res) => {
  const state = typeof chatState !== 'undefined' && chatState ? chatState : { rooms: [], messages: [], mutedOrBannedUsers: [], reportedMessages: [] };
  const reports = Array.isArray(state.reportedMessages) ? state.reportedMessages : [];
  res.json({
    ok: true,
    reportsCount: reports.length,
    reports
  });
});

router.delete('/moderate/:userId', (req, res) => {
  const targetId = String(req.params.userId || '').trim();
  if (!targetId) {
    return res.status(400).json({ ok: false, error: 'userId is required' });
  }
  const state = typeof chatState !== 'undefined' && chatState ? chatState : null;
  if (!state || !Array.isArray(state.mutedOrBannedUsers)) {
    return res.json({ ok: true, removed: false, userId: targetId });
  }
  const before = state.mutedOrBannedUsers.length;
  state.mutedOrBannedUsers = state.mutedOrBannedUsers.filter((u) => {
    if (!u) return false;
    if (typeof u === 'string') return u !== targetId;
    return String(u.userId || u.id || '') !== targetId;
  });
  const removed = state.mutedOrBannedUsers.length < before;
  res.json({ ok: true, removed, userId: targetId, mutedOrBannedCount: state.mutedOrBannedUsers.length });
});

router.post('/reports', (req, res) => {
  const body = req.body || {};
  const reason = String(body.reason || body.details || '').trim();
  const targetUserId = String(body.targetUserId || body.userId || '').trim();
  const messageId = String(body.messageId || '').trim();
  if (!reason && !targetUserId && !messageId) {
    return res.status(400).json({ ok: false, error: 'reason, targetUserId, or messageId is required' });
  }
  const state = typeof chatState !== 'undefined' && chatState ? chatState : null;
  if (!state) {
    return res.status(500).json({ ok: false, error: 'chatState not available' });
  }
  if (!Array.isArray(state.reportedMessages)) {
    state.reportedMessages = [];
  }
  const report = {
    id: 'rep_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
    reportedByUserId: String(body.reportedByUserId || body.reporterId || 'anonymous').trim(),
    targetUserId: targetUserId || null,
    messageId: messageId || null,
    roomId: body.roomId ? String(body.roomId).trim() : null,
    category: String(body.category || 'misconduct').trim(),
    reason: reason || 'Inappropriate chat behavior reported',
    messageText: body.messageText ? String(body.messageText).slice(0, 500) : null,
    status: 'open',
    createdAt: new Date().toISOString()
  };
  state.reportedMessages.unshift(report);
  res.status(201).json({ ok: true, report, reportsCount: state.reportedMessages.length });
});

router.delete('/reports/:reportId', (req, res) => {
  const rid = String(req.params.reportId || '').trim();
  if (!rid) return res.status(400).json({ ok: false, error: 'reportId is required' });
  const state = typeof chatState !== 'undefined' && chatState ? chatState : null;
  if (!state || !Array.isArray(state.reportedMessages)) {
    return res.json({ ok: true, removed: false, reportId: rid });
  }
  const before = state.reportedMessages.length;
  state.reportedMessages = state.reportedMessages.filter((r) => String((r && (r.id || r.reportId)) || '') !== rid);
  res.json({ ok: true, removed: state.reportedMessages.length < before, reportId: rid, reportsCount: state.reportedMessages.length });
});

router.delete('/messages/:messageId', (req, res) => {
  const mid = String(req.params.messageId || '').trim();
  if (!mid) return res.status(400).json({ ok: false, error: 'messageId is required' });
  const state = typeof chatState !== 'undefined' && chatState ? chatState : null;
  if (!state || !Array.isArray(state.messages)) {
    return res.json({ ok: true, removed: false, messageId: mid });
  }
  const before = state.messages.length;
  state.messages = state.messages.filter((m) => String((m && (m.id || m.messageId)) || '') !== mid);
  res.json({ ok: true, removed: state.messages.length < before, messageId: mid, messagesCount: state.messages.length });
});

module.exports = router;
