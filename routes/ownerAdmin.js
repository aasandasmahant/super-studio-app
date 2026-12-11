const express = require('express');
const adminApiUnavailable = require('../security/admin-api-guard');
const router = express.Router();

// Owner dashboard, user lists, admin provisioning, settings, ad controls and
// backup metadata are privileged. Deny every route until RBAC and sessions
// are wired into the application bootstrap.
router.use(adminApiUnavailable);

module.exports = router;
