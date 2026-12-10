const express = require('express');
const router = express.Router();

// SECURITY HOLD: privileged route remains unavailable until owner auth, role checks, CSRF and audit logging are verified.
router.use(require('../security/admin-api-guard'));

// SECURITY HOLD: privileged route remains unavailable until owner auth, role checks, CSRF and audit logging are verified.
router.use(require('../security/admin-api-guard'));
const db = require('../database/db');
router.get('/summary', (req, res) => {
  const data = db.read();
  res.json({ commissionRate: '30%', payoutMethod: 'PayPal', minThresholdUSD: 100, records: data.payments.length });
});
module.exports = router;
