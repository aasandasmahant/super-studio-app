const express = require('express');
const router = express.Router();

// SECURITY HOLD: deny privileged access until persistent Owner authentication,
// role-based authorization, CSRF protection and audit logging are mounted.
const adminApiUnavailable = require('../security/admin-api-guard');
router.use(adminApiUnavailable);

// SECURITY HOLD: deny privileged access until persistent Owner authentication,
// role-based authorization, CSRF protection and audit logging are mounted.
const adminApiUnavailable = require('../security/admin-api-guard');
router.use(adminApiUnavailable);
const db = require('../database/db');
router.get('/summary', (req, res) => {
  const data = db.read();
  res.json({ commissionRate: '30%', payoutMethod: 'PayPal', minThresholdUSD: 100, records: data.payments.length });
});
module.exports = router;
