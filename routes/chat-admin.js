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
router.get('/rooms', (req, res) => {
  const data = db.read();
  res.json({ rooms: data.chats, moderation: 'Ready' });
});
module.exports = router;
