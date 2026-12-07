const express = require('express');
const router = express.Router();
const db = require('../database/db');
router.get('/rooms', (req, res) => {
  const data = db.read();
  res.json({ rooms: data.chats, moderation: 'Ready' });
});
module.exports = router;
