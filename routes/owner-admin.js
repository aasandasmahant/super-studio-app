const express = require('express');
const crypto = require('crypto');
const router = express.Router();

// SECURITY HOLD: deny privileged access until persistent Owner authentication,
// role-based authorization, CSRF protection and audit logging are mounted.
const adminApiUnavailable = require('../security/admin-api-guard');
router.use(adminApiUnavailable);

// SECURITY HOLD: deny privileged access until persistent Owner authentication,
// role-based authorization, CSRF protection and audit logging are mounted.
const adminApiUnavailable = require('../security/admin-api-guard');
router.use(adminApiUnavailable);
let failedAttempts = 0;
router.post('/login', (req, res) => {
  if (failedAttempts >= 5) return res.status(429).json({ error: 'Account Locked' });
  const { password } = req.body || {};
  const hash = crypto.createHash('sha256').update(password || '').digest('hex');
  res.json({ status: 'Auth Checked', hashPrefix: hash.slice(0, 8) });
});
module.exports = router;
