'use strict';

const express = require('express');
const adminApiUnavailable = require('../security/admin-api-guard');
const router = express.Router();

// This legacy router contains privileged operational data or mutations.
// Keep every endpoint unavailable until verified sessions, role checks,
// CSRF protection and audit logging are integrated into the active server.
router.use(adminApiUnavailable);

module.exports = router;
