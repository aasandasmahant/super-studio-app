const express = require('express');
const router = express.Router();

// SECURITY HOLD: deny privileged access until persistent Owner authentication,
// role-based authorization, CSRF protection and audit logging are mounted.
const adminApiUnavailable = require('../security/admin-api-guard');
router.use(adminApiUnavailable);

function getSupportState() {
  if (typeof supportState !== 'undefined' && supportState && typeof supportState === 'object') {
    return supportState;
  }
  return {
    tickets: [],
    complaints: [],
    contactRequests: [],
    feedbacks: []
  };
}

router.get('/summary', (req, res) => {
  const st = getSupportState();
  const tickets = Array.isArray(st.tickets) ? st.tickets : [];
  const complaints = Array.isArray(st.complaints) ? st.complaints : [];
  const contactRequests = Array.isArray(st.contactRequests) ? st.contactRequests : [];
  const feedbacks = Array.isArray(st.feedbacks) ? st.feedbacks : [];

  const openTickets = tickets.filter((t) => {
    const s = String((t && t.status) || 'open').toLowerCase();
    return s !== 'resolved' && s !== 'closed';
  }).length;

  res.json({
    ok: true,
    summary: {
      ticketsCount: tickets.length,
      openTickets,
      complaintsCount: complaints.length,
      contactRequestsCount: contactRequests.length,
      feedbacksCount: feedbacks.length
    }
  });
});

router.get('/tickets', (req, res) => {
  const st = getSupportState();
  const tickets = Array.isArray(st.tickets) ? st.tickets : [];
  const statusFilter = String(req.query.status || '').trim().toLowerCase();
  const priorityFilter = String(req.query.priority || '').trim().toLowerCase();
  const filtered = tickets.filter((t) => {
    if (!t) return false;
    if (statusFilter && String(t.status || '').toLowerCase() !== statusFilter) return false;
    if (priorityFilter && String(t.priority || '').toLowerCase() !== priorityFilter) return false;
    return true;
  });
  res.json({ ok: true, count: filtered.length, tickets: filtered });
});

router.post('/tickets', (req, res) => {
  const body = req.body || {};
  const subject = String(body.subject || body.title || '').trim();
  const message = String(body.message || body.description || '').trim();
  if (!subject || !message) {
    return res.status(400).json({ ok: false, error: 'subject and message are required' });
  }
  const st = getSupportState();
  if (!Array.isArray(st.tickets)) {
    st.tickets = [];
  }
  const ticket = {
    id: 'tkt_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
    userId: String(body.userId || 'guest').trim(),
    subject,
    message,
    priority: String(body.priority || 'normal').trim().toLowerCase(),
    status: 'open',
    reply: null,
    createdAt: new Date().toISOString()
  };
  st.tickets.unshift(ticket);
  res.status(201).json({ ok: true, ticket, ticketsCount: st.tickets.length });
});

router.patch('/tickets/:id', (req, res) => {
  const ticketId = String(req.params.id || '').trim();
  const body = req.body || {};
  const st = getSupportState();
  if (!Array.isArray(st.tickets)) {
    return res.status(404).json({ ok: false, error: 'tickets list not initialized' });
  }
  const target = st.tickets.find((t) => t && String(t.id || '') === ticketId);
  if (!target) {
    return res.status(404).json({ ok: false, error: 'ticket not found' });
  }
  if (body.status) {
    target.status = String(body.status).trim().toLowerCase();
  }
  if (body.priority) {
    target.priority = String(body.priority).trim().toLowerCase();
  }
  if (typeof body.reply === 'string' && body.reply.trim()) {
    target.reply = body.reply.trim();
  }
  target.updatedAt = new Date().toISOString();
  res.json({ ok: true, ticket: target });
});

router.get('/feedback', (req, res) => {
  const st = getSupportState();
  const feedbacks = Array.isArray(st.feedbacks) ? st.feedbacks : [];
  res.json({ ok: true, count: feedbacks.length, feedbacks });
});

router.post('/feedback', (req, res) => {
  const body = req.body || {};
  const rating = Number(body.rating);
  const comment = String(body.comment || body.message || '').trim();
  if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ ok: false, error: 'rating must be between 1 and 5' });
  }
  const st = getSupportState();
  if (!Array.isArray(st.feedbacks)) {
    st.feedbacks = [];
  }
  const entry = {
    id: 'fb_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
    userId: String(body.userId || 'guest').trim(),
    rating,
    comment,
    createdAt: new Date().toISOString()
  };
  st.feedbacks.unshift(entry);
  res.status(201).json({ ok: true, feedback: entry, feedbacksCount: st.feedbacks.length });
});

router.get('/reports', (req, res) => {
  const st = getSupportState();
  const tickets = Array.isArray(st.tickets) ? st.tickets : [];
  const complaints = Array.isArray(st.complaints) ? st.complaints : [];
  const contactRequests = Array.isArray(st.contactRequests) ? st.contactRequests : [];
  const feedbacks = Array.isArray(st.feedbacks) ? st.feedbacks : [];

  const avgRating = feedbacks.length
    ? Number((feedbacks.reduce((s, f) => s + (Number(f && f.rating) || 0), 0) / feedbacks.length).toFixed(2))
    : 0;

  res.json({
    ok: true,
    report: {
      ticketsCount: tickets.length,
      complaintsCount: complaints.length,
      contactRequestsCount: contactRequests.length,
      feedbacksCount: feedbacks.length,
      avgRating,
      generatedAt: new Date().toISOString()
    }
  });
});

module.exports = router;
