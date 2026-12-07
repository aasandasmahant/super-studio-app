const express = require('express');
const router = express.Router();
const db = require('../database/db');
router.get('/slots', (req, res) => {
  const data = db.read();
  res.json({ ads: data.ads, status: 'Active' });
});
module.exports = router;
