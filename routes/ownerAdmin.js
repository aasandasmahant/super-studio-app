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

function getOwnerState() {
  if (typeof ownerState !== 'undefined' && ownerState && typeof ownerState === 'object') {
    if (!Array.isArray(ownerState.admins)) ownerState.admins = [];
    if (!Array.isArray(ownerState.users)) ownerState.users = [];
    if (!ownerState.settings || typeof ownerState.settings !== 'object') {
      ownerState.settings = {
        language: 'hi',
        maintenanceMode: false,
        twoFactorRequired: false,
        adsGlobalEnabled: true
      };
    }
    return ownerState;
  }
  return {
    admins: [],
    users: [],
    settings: {
      language: 'hi',
      maintenanceMode: false,
      twoFactorRequired: false,
      adsGlobalEnabled: true
    }
  };
}

function getLinkedAdsList() {
  if (typeof productState !== 'undefined' && productState && Array.isArray(productState.ads)) {
    return productState.ads;
  }
  return [];
}

router.get('/dashboard', (req, res) => {
  const st = getOwnerState();
  const ads = getLinkedAdsList();
  const productsCount = (typeof productState !== 'undefined' && productState && Array.isArray(productState.products)) ? productState.products.length : 0;
  const ticketsCount = (typeof supportState !== 'undefined' && supportState && Array.isArray(supportState.tickets)) ? supportState.tickets.length : 0;
  const transactionsCount = (typeof paymentState !== 'undefined' && paymentState && Array.isArray(paymentState.transactions)) ? paymentState.transactions.length : 0;

  res.json({
    ok: true,
    dashboard: {
      usersCount: st.users.length,
      adminsCount: st.admins.length,
      productsCount,
      adsCount: ads.length,
      ticketsCount,
      transactionsCount,
      settings: st.settings
    }
  });
});

router.get('/users', (req, res) => {
  const st = getOwnerState();
  res.json({
    ok: true,
    usersCount: st.users.length,
    adminsCount: st.admins.length,
    users: st.users,
    admins: st.admins
  });
});

router.post('/admins', (req, res) => {
  const body = req.body || {};
  const name = String(body.name || '').trim();
  const role = String(body.role || 'moderator').trim().toLowerCase();
  if (!name) {
    return res.status(400).json({ ok: false, error: 'admin name is required' });
  }
  const st = getOwnerState();
  const entry = {
    id: 'adm_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
    name,
    role,
    active: body.active !== false,
    createdAt: new Date().toISOString()
  };
  st.admins.unshift(entry);
  res.status(201).json({ ok: true, admin: entry, adminsCount: st.admins.length });
});

router.get('/settings', (req, res) => {
  const st = getOwnerState();
  res.json({ ok: true, settings: st.settings });
});

router.patch('/settings', (req, res) => {
  const body = req.body || {};
  const st = getOwnerState();
  if (typeof body.language === 'string' && body.language.trim()) {
    st.settings.language = body.language.trim();
  }
  if (typeof body.maintenanceMode === 'boolean') {
    st.settings.maintenanceMode = body.maintenanceMode;
  }
  if (typeof body.twoFactorRequired === 'boolean') {
    st.settings.twoFactorRequired = body.twoFactorRequired;
  }
  if (typeof body.adsGlobalEnabled === 'boolean') {
    st.settings.adsGlobalEnabled = body.adsGlobalEnabled;
  }
  st.settings.updatedAt = new Date().toISOString();
  res.json({ ok: true, settings: st.settings });
});

router.get('/ads-control', (req, res) => {
  const st = getOwnerState();
  const ads = getLinkedAdsList();
  res.json({
    ok: true,
    adsGlobalEnabled: st.settings.adsGlobalEnabled !== false,
    count: ads.length,
    ads
  });
});

router.patch('/ads-control/:id', (req, res) => {
  const id = String(req.params.id || '').trim();
  const body = req.body || {};
  const ads = getLinkedAdsList();
  const target = ads.find((a) => a && String(a.id || '') === id);
  if (!target) {
    return res.status(404).json({ ok: false, error: 'ad not found' });
  }
  if (typeof body.enabled === 'boolean') {
    target.enabled = body.enabled;
  }
  if (body.placement) {
    target.placement = String(body.placement).trim();
  }
  target.controlledBy = 'owner_admin';
  target.updatedAt = new Date().toISOString();
  res.json({ ok: true, ad: target });
});

router.get('/backup', (req, res) => {
  const st = getOwnerState();
  res.json({
    ok: true,
    backup: {
      exportedAt: new Date().toISOString(),
      settings: st.settings,
      adminsCount: st.admins.length,
      usersCount: st.users.length,
      adsCount: getLinkedAdsList().length
    }
  });
});

module.exports = router;
