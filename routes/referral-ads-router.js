const express = require('express');
const { ReferralPayPalService } = require('../modules/referral-paypal-service');
const { InFeedAdsService } = require('../modules/in-feed-ads-service');

function createReferralAdsRouter(stateStore) {
  const router = express.Router();

  // SECURITY HOLD: order confirmations supplied by clients are not proof of
  // payment. Keep balance, payout and ad-write operations closed until verified
  // provider webhooks, authenticated ownership and audit logging are connected.
  // Public ad listing remains available for the product feed.
  router.use((req, res, next) => {
    if (req.method === 'GET' && req.path === '/ads') return next();
    res.set('Cache-Control', 'no-store');
    return res.status(503).json({
      ok: false,
      code: 'MONETIZATION_VERIFICATION_NOT_READY',
      error: 'Referral balances, order confirmation, payouts and ad management are unavailable until secure verification and authentication are configured.'
    });
  });
  const refService = new ReferralPayPalService(stateStore, {
    commissionRate: 0.30,
    minPayoutUsd: 100
  });
  const adsService = new InFeedAdsService(stateStore, { inFeedInterval: 5 });

  router.post('/referrals/order', (req, res) => {
    try {
      const referral = refService.recordOrder(req.body || {});
      res.status(201).json({ ok: true, referral });
    } catch (err) {
      res.status(400).json({ ok: false, error: err.message });
    }
  });

  router.get('/referrals/:referrerId/balance', (req, res) => {
    const balance = refService.getBalance(req.params.referrerId);
    res.json({ ok: true, balance });
  });

  router.post('/payouts/paypal', (req, res) => {
    try {
      const payout = refService.requestPayout(req.body || {});
      res.status(201).json({ ok: true, payout });
    } catch (err) {
      res.status(400).json({ ok: false, error: err.message });
    }
  });

  router.get('/ads', (req, res) => {
    const activeOnly = req.query.active === 'true';
    const ads = adsService.listAds({ activeOnly });
    res.json({ ok: true, ads, interval: adsService.inFeedInterval });
  });

  router.post('/ads', (req, res) => {
    try {
      const ad = adsService.saveAd(req.body || {});
      res.status(201).json({ ok: true, ad });
    } catch (err) {
      res.status(400).json({ ok: false, error: err.message });
    }
  });

  router.post('/ads/:adId/event', (req, res) => {
    try {
      const ad = adsService.recordEvent(req.params.adId, (req.body || {}).type);
      res.json({ ok: true, ad });
    } catch (err) {
      res.status(400).json({ ok: false, error: err.message });
    }
  });

  return router;
}

module.exports = { createReferralAdsRouter };
