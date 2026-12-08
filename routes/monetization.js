const express = require('express');

function createMonetizationRouter(engine) {
  const router = express.Router();
  router.get('/status', (req, res) => res.json({ ok: true, ...engine.getSummary() }));
  router.post('/referrals/confirm', (req, res) => {
    try { res.status(201).json({ ok: true, referral: engine.recordConfirmedOrder(req.body || {}) }); }
    catch (err) { res.status(400).json({ ok: false, error: err.message }); }
  });
  router.post('/payouts/paypal', (req, res) => {
    try { res.status(201).json({ ok: true, payout: engine.requestPayPalPayout(req.body || {}) }); }
    catch (err) { res.status(400).json({ ok: false, error: err.message }); }
  });
  router.get('/ads', (req, res) => res.json({ ok: true, ads: engine.state.ads }));
  router.post('/ads', (req, res) => {
    try { res.status(201).json({ ok: true, ad: engine.upsertAd(req.body || {}) }); }
    catch (err) { res.status(400).json({ ok: false, error: err.message }); }
  });
  return router;
}

module.exports = { createMonetizationRouter };
