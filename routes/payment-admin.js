const express = require('express');
const router = express.Router();
const db = require('../database/db');
router.get('/summary', (req, res) => {
  const data = db.read();
  res.json({ commissionRate: '30%', payoutMethod: 'PayPal', minThresholdUSD: 100, records: data.payments.length });
});
module.exports = router;
