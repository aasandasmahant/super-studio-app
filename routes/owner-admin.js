const express = require('express');
const adminApiUnavailable = require('../security/admin-api-guard');
const router = express.Router();

// Do not expose a password-hash oracle or imply authentication succeeded.
// Keep every owner login action closed until a real verified session flow exists.
router.use(adminApiUnavailable);

module.exports = router;
