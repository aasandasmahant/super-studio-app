const express = require('express');
const router = express.Router();
const db = require('../database/db');
router.get('/users', (req, res) => {
  const data = db.read();
  res.json({ users: data.users, support: 'Online' });
});
module.exports = router;
