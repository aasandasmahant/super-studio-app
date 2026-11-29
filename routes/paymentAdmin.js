const express = require('express');
const router = express.Router();

function getPaymentState() {
  if (typeof paymentState !== 'undefined' && paymentState && typeof paymentState === 'object') {
    return paymentState;
  }
  return {
    transactions: [],
    commissions: [],
    referrals: [],
    payouts: [],
    refunds: [],
    auditLogs: []
  };
}

function logPaymentAudit(st, action, details = {}) {
  if (!st) return;
  if (!Array.isArray(st.auditLogs)) {
    st.auditLogs = [];
  }
  st.auditLogs.unshift({
    id: 'pay_log_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
    action,
    details,
    createdAt: new Date().toISOString()
  });
}

router.get('/summary', (req, res) => {
  const st = getPaymentState();
  const transactions = Array.isArray(st.transactions) ? st.transactions : [];
  const commissions = Array.isArray(st.commissions) ? st.commissions : [];
  const referrals = Array.isArray(st.referrals) ? st.referrals : [];
  const payouts = Array.isArray(st.payouts) ? st.payouts : [];
  const refunds = Array.isArray(st.refunds) ? st.refunds : [];

  const totalVolume = transactions.reduce((sum, t) => sum + (Number(t && t.amount) || 0), 0);
  const totalCommission = commissions.reduce((sum, c) => sum + (Number(c && c.amount) || 0), 0);
  const totalPayouts = payouts.reduce((sum, p) => sum + (Number(p && p.amount) || 0), 0);
  const totalRefunds = refunds.reduce((sum, r) => sum + (Number(r && r.amount) || 0), 0);

  res.json({
    ok: true,
    summary: {
      transactionsCount: transactions.length,
      commissionsCount: commissions.length,
      referralsCount: referrals.length,
      payoutsCount: payouts.length,
      refundsCount: refunds.length,
      totalVolume,
      totalCommission,
      totalPayouts,
      totalRefunds
    }
  });
});

router.get('/transactions', (req, res) => {
  const st = getPaymentState();
  const transactions = Array.isArray(st.transactions) ? st.transactions : [];
  const statusFilter = String(req.query.status || '').trim().toLowerCase();
  const list = statusFilter
    ? transactions.filter((t) => String((t && t.status) || '').toLowerCase() === statusFilter)
    : transactions;
  res.json({ ok: true, count: list.length, transactions: list });
});

router.get('/commissions', (req, res) => {
  const st = getPaymentState();
  const commissions = Array.isArray(st.commissions) ? st.commissions : [];
  const referrals = Array.isArray(st.referrals) ? st.referrals : [];
  res.json({
    ok: true,
    commissionsCount: commissions.length,
    referralsCount: referrals.length,
    commissions,
    referrals
  });
});

router.get('/payouts', (req, res) => {
  const st = getPaymentState();
  const payouts = Array.isArray(st.payouts) ? st.payouts : [];
  res.json({ ok: true, count: payouts.length, payouts });
});

router.post('/payouts', (req, res) => {
  const body = req.body || {};
  const userId = String(body.userId || '').trim();
  const amount = Number(body.amount);
  if (!userId || !Number.isFinite(amount) || amount <= 0) {
    return res.status(400).json({ ok: false, error: 'valid userId and positive amount are required' });
  }
  const st = getPaymentState();
  if (!Array.isArray(st.payouts)) {
    st.payouts = [];
  }
  const payout = {
    id: 'po_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
    userId,
    amount,
    method: String(body.method || 'manual').trim(),
    status: String(body.status || 'pending').trim(),
    createdAt: new Date().toISOString()
  };
  st.payouts.unshift(payout);
  logPaymentAudit(st, 'CREATE_PAYOUT', { payoutId: payout.id, userId, amount });
  res.status(201).json({ ok: true, payout, payoutsCount: st.payouts.length });
});

router.get('/refunds', (req, res) => {
  const st = getPaymentState();
  const refunds = Array.isArray(st.refunds) ? st.refunds : [];
  res.json({ ok: true, count: refunds.length, refunds });
});

router.get('/audit-logs', (req, res) => {
  const st = getPaymentState();
  const auditLogs = Array.isArray(st.auditLogs) ? st.auditLogs : [];
  res.json({ ok: true, count: auditLogs.length, auditLogs });
});

router.post('/commissions', (req, res) => {
  const body = req.body || {};
  const userId = String(body.userId || '').trim();
  const amount = Number(body.amount);
  if (!userId || !Number.isFinite(amount) || amount <= 0) {
    return res.status(400).json({ ok: false, error: 'valid userId and positive amount are required' });
  }
  const st = getPaymentState();
  if (!Array.isArray(st.commissions)) {
    st.commissions = [];
  }
  const entry = {
    id: 'com_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
    userId,
    amount,
    source: String(body.source || 'affiliate').trim(),
    referralCode: body.referralCode ? String(body.referralCode).trim() : null,
    status: String(body.status || 'approved').trim(),
    createdAt: new Date().toISOString()
  };
  st.commissions.unshift(entry);
  logPaymentAudit(st, 'ADD_COMMISSION', { commissionId: entry.id, userId, amount });
  res.status(201).json({ ok: true, commission: entry, commissionsCount: st.commissions.length });
});

router.post('/refunds', (req, res) => {
  const body = req.body || {};
  const transactionId = String(body.transactionId || body.userId || '').trim();
  const amount = Number(body.amount);
  if (!transactionId || !Number.isFinite(amount) || amount <= 0) {
    return res.status(400).json({ ok: false, error: 'valid transactionId/userId and positive amount are required' });
  }
  const st = getPaymentState();
  if (!Array.isArray(st.refunds)) {
    st.refunds = [];
  }
  const refund = {
    id: 'ref_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
    transactionId,
    amount,
    reason: String(body.reason || 'admin_refund').trim(),
    status: String(body.status || 'processed').trim(),
    createdAt: new Date().toISOString()
  };
  st.refunds.unshift(refund);
  logPaymentAudit(st, 'ISSUE_REFUND', { refundId: refund.id, transactionId, amount });
  res.status(201).json({ ok: true, refund, refundsCount: st.refunds.length });
});

module.exports = router;
