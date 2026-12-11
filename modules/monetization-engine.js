const fs = require('fs');
const crypto = require('crypto');

const DEFAULT_STATE = {
  config: {
    referralCommissionRate: 0.30,
    minPayoutUsd: 100,
    payoutProvider: 'paypal',
    adsEnabled: true,
    inFeedAdInterval: 5
  },
  referrals: [],
  payouts: [],
  ads: [
    {
      id: 'ad_default_1',
      title: 'Featured Partner Deal',
      slot: 'in_feed',
      targetUrl: 'https://example.com/deal',
      active: true,
      impressions: 0,
      clicks: 0
    }
  ],
  auditLog: []
};

class MonetizationEngine {
  constructor(dataFilePath) {
    this.dataFilePath = dataFilePath;
    this.state = this.load();
  }

  load() {
    if (!fs.existsSync(this.dataFilePath)) {
      this.save(DEFAULT_STATE);
      return JSON.parse(JSON.stringify(DEFAULT_STATE));
    }
    try {
      const raw = JSON.parse(fs.readFileSync(this.dataFilePath, 'utf8'));
      return {
        config: { ...DEFAULT_STATE.config, ...(raw.config || {}) },
        referrals: Array.isArray(raw.referrals) ? raw.referrals : [],
        payouts: Array.isArray(raw.payouts) ? raw.payouts : [],
        ads: Array.isArray(raw.ads) && raw.ads.length ? raw.ads : JSON.parse(JSON.stringify(DEFAULT_STATE.ads)),
        auditLog: Array.isArray(raw.auditLog) ? raw.auditLog : []
      };
    } catch (_) {
      this.save(DEFAULT_STATE);
      return JSON.parse(JSON.stringify(DEFAULT_STATE));
    }
  }

  save(nextState = this.state) {
    fs.writeFileSync(this.dataFilePath, JSON.stringify(nextState, null, 2));
  }

  log(action, details) {
    this.state.auditLog.unshift({
      id: 'aud_' + crypto.randomBytes(4).toString('hex'),
      action,
      details,
      at: new Date().toISOString()
    });
    if (this.state.auditLog.length > 200) this.state.auditLog.length = 200;
    this.save();
  }

  recordConfirmedOrder({ orderId, referrerId, buyerId, amountUsd, refunded = false }) {
    const numAmount = Number(amountUsd);
    if (!orderId || !referrerId || !Number.isFinite(numAmount) || numAmount <= 0) {
      throw new Error('Invalid orderId, referrerId, or amountUsd');
    }
    const rate = Number(this.state.config.referralCommissionRate || 0.30);
    const commissionUsd = refunded ? 0 : Number((numAmount * rate).toFixed(2));
    const status = refunded ? 'refunded' : 'confirmed';
    const existing = this.state.referrals.find((r) => r.orderId === String(orderId));

    const record = {
      id: existing ? existing.id : 'ref_' + crypto.randomBytes(5).toString('hex'),
      orderId: String(orderId),
      referrerId: String(referrerId),
      buyerId: buyerId ? String(buyerId) : 'guest',
      amountUsd: Number(numAmount.toFixed(2)),
      rate,
      commissionUsd,
      status,
      updatedAt: new Date().toISOString()
    };

    if (existing) Object.assign(existing, record);
    else this.state.referrals.push(record);

    this.log('ORDER_RECORDED', record);
    return record;
  }

  getReferrerBalance(referrerId) {
    const id = String(referrerId);
    const confirmedEarned = this.state.referrals
      .filter((r) => r.referrerId === id && r.status === 'confirmed')
      .reduce((sum, r) => sum + Number(r.commissionUsd || 0), 0);

    const reservedOrPaid = this.state.payouts
      .filter((p) => p.referrerId === id && ['pending', 'approved', 'paid'].includes(p.status))
      .reduce((sum, p) => sum + Number(p.amountUsd || 0), 0);

    const availableUsd = Number(Math.max(0, confirmedEarned - reservedOrPaid).toFixed(2));
    const minPayoutUsd = Number(this.state.config.minPayoutUsd || 100);

    return {
      referrerId: id,
      confirmedEarnedUsd: Number(confirmedEarned.toFixed(2)),
      reservedOrPaidUsd: Number(reservedOrPaid.toFixed(2)),
      availableUsd,
      minPayoutUsd,
      eligibleForPayout: availableUsd >= minPayoutUsd
    };
  }

  requestPayPalPayout({ referrerId, paypalEmail, requestedAmountUsd }) {
    const email = String(paypalEmail || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error('Valid PayPal email is required');
    }
    const bal = this.getReferrerBalance(referrerId);
    if (!bal.eligibleForPayout) {
      throw new Error('Minimum PayPal payout threshold is $' + bal.minPayoutUsd);
    }
    const amount = requestedAmountUsd !== undefined ? Number(requestedAmountUsd) : bal.availableUsd;
    if (!Number.isFinite(amount) || amount < bal.minPayoutUsd || amount > bal.availableUsd) {
      throw new Error('Invalid requested amount');
    }
    const payout = {
      id: 'po_' + crypto.randomBytes(5).toString('hex'),
      referrerId: String(referrerId),
      paypalEmail: email,
      provider: 'paypal',
      amountUsd: Number(amount.toFixed(2)),
      status: 'pending',
      createdAt: new Date().toISOString()
    };
    this.state.payouts.push(payout);
    this.log('PAYOUT_REQUESTED', payout);
    return payout;
  }

  upsertAd(payload) {
    const title = String(payload.title || '').trim();
    const targetUrl = String(payload.targetUrl || '').trim();
    if (!title || !/^https?:\/\//i.test(targetUrl)) {
      throw new Error('Ad title and valid http(s) targetUrl are required');
    }
    const ad = {
      id: 'ad_' + crypto.randomBytes(4).toString('hex'),
      title,
      slot: payload.slot || 'in_feed',
      targetUrl,
      active: payload.active !== undefined ? Boolean(payload.active) : true,
      impressions: 0,
      clicks: 0,
      createdAt: new Date().toISOString()
    };
    this.state.ads.unshift(ad);
    this.log('AD_CREATED', ad);
    return ad;
  }

  trackAdEvent(adId, eventType) {
    const ad = this.state.ads.find((a) => a.id === adId);
    if (!ad) throw new Error('Ad not found');
    if (eventType === 'impression') ad.impressions += 1;
    else if (eventType === 'click') ad.clicks += 1;
    else throw new Error('Event must be impression or click');
    this.save();
    return ad;
  }

  getSummary() {
    // Stored records and callable methods do not prove production readiness,
    // verified purchases, real ad delivery, or completed PayPal transfers.
    return {
      readiness: 'prototype',
      productionVerified: false,
      steps: {
        serverAndModules: 'present_not_production_verified',
        referralAndPayPalPayout: 'disabled_pending_verified_payment_integration',
        inFeedAdsAdmin: 'prototype_pending_authenticated_management',
        liveDashboardOutput: 'not_production_verified'
      },
      adsCount: this.state.ads.length,
      referralsCount: this.state.referrals.length,
      payoutsCount: this.state.payouts.length
    };
  }
}

module.exports = { MonetizationEngine, DEFAULT_STATE };
