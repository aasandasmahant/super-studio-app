const express = require('express');
const mongoose = require('mongoose');
const adminApiUnavailable = require('../security/admin-api-guard');
const router = express.Router();

router.get('/status', adminApiUnavailable);

router.get('/', (req, res) => {
  res.type('html').send(`<!doctype html>
<html lang="hi">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Admin Panel</title>
<style>
  body{margin:0;font-family:system-ui,sans-serif;background:#0b1117;color:#e6edf3;padding:16px}
  .card{max-width:640px;margin:0 auto;background:#131c26;border:1px solid #263445;border-radius:10px;padding:16px}
  h1{margin:0 0 12px;font-size:20px}
  pre{background:#090d12;padding:12px;border-radius:8px;overflow:auto;font-size:13px;border:1px solid #1e2a38}
</style>
</head>
<body>
  <div class="card">
    <h1>Admin Panel</h1>
    <pre>Admin status is disabled until secure owner authentication and role checks are configured.</pre>
  </div>
</body>
</html>`);
});

module.exports = router;
