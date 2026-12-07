const crypto = require('crypto');

class ReferralPayPalService {
  constructor(stateStore, { commissionRate = 0.30, minPayoutUsd = 100 } = {}) {
    this.stateStore = stateStore;
    this.commissionRate = Number(commissionRate);
    this.minPayoutUsd = Number(minPayoutUsd);
  }

  recordOrder({ orderId, referrerId, buyerId, amountUsd, refunded = false }) {
    const amount = Number(amountUsd);
    if (!orderId || !referrerId || !Number.isFinite(amount) || amount <= 0) {
      throw new Error('orderId, referrerId, and positive amountUsd are required');
    }
    const state = this.stateStore.read();
    state.referrals = Array.isArray(state.referrals) ? state.referrals : [];

    const commissionUsd = refunded ? 0 : Number((amount * this.commissionRate).toFixed(2));
    const entry = {
      id: 'ref_' + crypto.randomBytes(5).toString('hex'),
      orderId: String(orderId),
      referrerId: String(referrerId),
      buyerId: buyerId ? String(buyerId) : 'guest',
      amountUsd: Number(amount.toFixed(2)),
      commissionRate: this.commissionRate,
      commissionUsd,
      status: refunded ? 'refunded' : 'confirmed',
      updatedAt: new Date().toISOString()
    };

    const idx = state.referrals.findIndex((r) => r.orderId === entry.orderId);
    if (idx >= 0) state.referrals[idx] = entry;
    else state.referrals.push(entry);

    this.stateStore.write(state);
    return entry;
  }

  getBalance(referrerId) {
    const id = String(referrerId);
    const state = this.stateStore.read();
    const referrals = Array.isArray(state.referrals) ? state.referrals : [];
    const payouts = Array.isArray(state.payouts) ? state.payouts : [];

    const confirmedEarnedUsd = referrals
      .filter((r) => r.referrerId === id && r.status === 'confirmed')
      .reduce((acc, r) => acc + Number(r.commissionUsd || 0), 0);

    const reservedOrPaidUsd = payouts
      .filter((p) => p.referrerId === id && ['pending', 'approved', 'paid'].includes(p.status))
      .reduce((acc, p) => acc + Number(p.amountUsd || 0), 0);

    const availableUsd = Number(Math.max(0, confirmedEarnedUsd - reservedOrPaidUsd).toFixed(2));
    return {
      referrerId: id,
      confirmedEarnedUsd: Number(confirmedEarnedUsd.toFixed(2)),
      reservedOrPaidUsd: Number(reservedOrPaidUsd.toFixed(2)),
      availableUsd,
      minPayoutUsd: this.minPayoutUsd,
      eligibleForPayout: availableUsd >= this.minPayoutUsd,
      payoutProvider: 'paypal'
    };
  }

  requestPayout({ referrerId, paypalEmail, requestedAmountUsd }) {
    const email = String(paypalEmail || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error('Valid PayPal email is required');
    }
    const bal = this.getBalance(referrerId);
    if (!bal.eligibleForPayout) {
      throw new Error(`Minimum PayPal payout is $${this.minPayoutUsd}. Available: $${bal.availableUsd}`);
    }
    const amount = requestedAmountUsd !== undefined ? Number(requestedAmountUsd) : bal.availableUsd;
    if (!Number.isFinite(amount) || amount < this.minPayoutUsd || amount > bal.availableUsd) {
      throw new Error(`Amount must be between $${this.minPayoutUsd} and $${bal.availableUsd}`);
    }

    const state = this.stateStore.read();
    state.payouts = Array.isArray(state.payouts) ? state.payouts : [];

    const payout = {
      id: 'po_' + crypto.randomBytes(5).toString('hex'),
      referrerId: String(referrerId),
      paypalEmail: email,
      provider: 'paypal',
      amountUsd: Number(amount.toFixed(2)),
      status: 'pending',
      createdAt: new Date().toISOString()
    };
    state.payouts.push(payout);
    this.stateStore.write(state);
    return payout;
  }
}

module.exports = { ReferralPayPalService };
