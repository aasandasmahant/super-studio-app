const test = require('node:test');
const assert = require('node:assert/strict');
const {
  calculateReferralCommission,
  canRequestPaypalPayout,
  getPriceTier,
  filterProductsByTier
} = require('../lib/yaschat-core.js');

test('calculates 30% referral commission accurately', () => {
  assert.equal(calculateReferralCommission(200), 60);
  assert.equal(calculateReferralCommission(49.99), 15);
  assert.equal(calculateReferralCommission(-10), 0);
});

test('enforces $100 minimum PayPal payout threshold', () => {
  const below = canRequestPaypalPayout(85.5);
  assert.equal(below.eligible, false);
  assert.equal(below.method, 'paypal');
  assert.equal(below.remainingUsd, 14.5);

  const exact = canRequestPaypalPayout(100);
  assert.equal(exact.eligible, true);
  assert.equal(exact.remainingUsd, 0);
});

test('classifies and filters low, medium, and high price tiers', () => {
  assert.equal(getPriceTier(12), 'low');
  assert.equal(getPriceTier(50), 'medium');
  assert.equal(getPriceTier(199), 'high');

  const items = [
    { id: '1', price: 10 },
    { id: '2', price: 65 },
    { id: '3', price: 250 }
  ];
  assert.deepEqual(filterProductsByTier(items, 'low').map((x) => x.id), ['1']);
  assert.deepEqual(filterProductsByTier(items, 'medium').map((x) => x.id), ['2']);
  assert.deepEqual(filterProductsByTier(items, 'high').map((x) => x.id), ['3']);
});
