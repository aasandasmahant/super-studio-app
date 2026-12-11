'use strict';

const express = require('express');
const router = express.Router();

// SECURITY HOLD: the legacy ADMIN_KEY flow used a hard-coded fallback and
// accepted credentials through a query parameter. Keep this router closed
// until persistent Owner authentication, RBAC, CSRF and audit logging exist.
const adminApiUnavailable = require('../security/admin-api-guard');
router.use(adminApiUnavailable);

module.exports = router;
