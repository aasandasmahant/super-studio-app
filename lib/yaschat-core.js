const PAYOUT_THRESHOLD_USD = 100;
const REFERRAL_COMMISSION_RATE = 0.30;

function calculateReferralCommission(saleAmountUsd, rate = REFERRAL_COMMISSION_RATE) {
  const amount = Number(saleAmountUsd);
  const commissionRate = Number(rate);
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  if (!Number.isFinite(commissionRate) || commissionRate < 0) return 0;
  return Number((amount * commissionRate).toFixed(2));
}

function canRequestPaypalPayout(balanceUsd, thresholdUsd = PAYOUT_THRESHOLD_USD) {
  const balance = Number(balanceUsd);
  const threshold = Number(thresholdUsd);
  const safeBalance = Number.isFinite(balance) ? Number(balance.toFixed(2)) : 0;
  const remainingUsd = Number(Math.max(0, threshold - safeBalance).toFixed(2));
  return {
    eligible: safeBalance >= threshold,
    method: 'paypal',
    balanceUsd: safeBalance,
    thresholdUsd: threshold,
    remainingUsd
  };
}

function getPriceTier(priceUsd) {
  const price = Number(priceUsd);
  if (!Number.isFinite(price) || price < 0) return 'unknown';
  if (price < 25) return 'low';
  if (price <= 100) return 'medium';
  return 'high';
}

function filterProductsByTier(products, tier) {
  const list = Array.isArray(products) ? products : [];
  if (!tier || tier === 'all') return list;
  const normalized = String(tier).toLowerCase();
  return list.filter((item) => getPriceTier(item && item.price) === normalized);
}

module.exports = {
  PAYOUT_THRESHOLD_USD,
  REFERRAL_COMMISSION_RATE,
  calculateReferralCommission,
  canRequestPaypalPayout,
  getPriceTier,
  filterProductsByTier
};
