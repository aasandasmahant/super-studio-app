const express = require('express');
const router = express.Router();

// SECURITY HOLD: privileged route remains unavailable until owner auth, role checks, CSRF and audit logging are verified.
router.use(require('../security/admin-api-guard'));

// SECURITY HOLD: privileged route remains unavailable until owner auth, role checks, CSRF and audit logging are verified.
router.use(require('../security/admin-api-guard'));
const db = require('../database/db');
router.get('/rooms', (req, res) => {
  const data = db.read();
  res.json({ rooms: data.chats, moderation: 'Ready' });
});
module.exports = router;
