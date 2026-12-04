'use strict';

/**
 * Fail-closed boundary for privileged APIs.
 *
 * Do not enable these routes until persistent session authentication,
 * role-based authorisation, CSRF protection and audit logging are mounted.
 * This intentionally blocks reads as well as writes because admin reads can
 * expose private user, payment and operational data.
 */
function adminApiUnavailable(req, res) {
  res.set('Cache-Control', 'no-store');
  return res.status(503).json({
    ok: false,
    code: 'ADMIN_API_AUTH_NOT_READY',
    error: 'Privileged API access is temporarily unavailable until secure owner authentication and role checks are enabled.'
  });
}

module.exports = adminApiUnavailable;
