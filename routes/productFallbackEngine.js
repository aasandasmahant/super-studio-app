const express = require('express');
const crypto = require('crypto');
const router = express.Router();

function cleanStr(v, max = 160) {
  if (typeof v !== 'string') return '';
  return v.replace(/[<>]/g, '').trim().slice(0, max);
}

function maskSecret(val) {
  const s = String(val || '');
  if (!s) return '';
  if (s.length <= 6) return '****';
  return `${s.slice(0, 3)}****${s.slice(-3)}`;
}

function getEngineState() {
  if (typeof productEngineState !== 'undefined' && productEngineState && typeof productEngineState === 'object') {
    if (!Array.isArray(productEngineState.affiliateApis)) productEngineState.affiliateApis = [];
    if (!Array.isArray(productEngineState.ratingChains)) productEngineState.ratingChains = [];
    if (!Array.isArray(productEngineState.adChains)) productEngineState.adChains = [];
    if (!Array.isArray(productEngineState.sponsoredAds)) productEngineState.sponsoredAds = [];
    if (!Array.isArray(productEngineState.logs)) productEngineState.logs = [];
    return productEngineState;
  }
  return {
    affiliateApis: [],
    ratingChains: [],
    adChains: [],
    sponsoredAds: [],
    logs: []
  };
}

function addEngineLog(st, event, detail = {}) {
  st.logs.unshift({
    id: 'eng_' + Date.now() + '_' + crypto.randomBytes(3).toString('hex'),
    at: new Date().toISOString(),
    event,
    ...detail
  });
}

// 1. Add / update Affiliate Product Network API (ShareASale, ClickBank, etc.) - works together in pool
router.post('/affiliate-apis', (req, res) => {
  const b = req.body || {};
  const network = cleanStr(b.network, 60);
  const label = cleanStr(b.label, 80) || network;
  const apiKey = cleanStr(b.apiKey, 200);
  const endpoint = cleanStr(b.endpoint, 240);
  const enabled = b.enabled !== false;

  if (!network || !apiKey) {
    return res.status(400).json({ ok: false, error: 'network and apiKey required' });
  }

  const st = getEngineState();
  const item = {
    id: 'aff_' + Date.now() + '_' + crypto.randomBytes(3).toString('hex'),
    network,
    label,
    endpoint,
    maskedKey: maskSecret(apiKey),
    enabled,
    health: enabled ? 'green' : 'paused',
    updatedAt: new Date().toISOString()
  };
  st.affiliateApis.unshift(item);
  addEngineLog(st, 'AFFILIATE_API_ADDED', { id: item.id, network, health: item.health });
  res.status(201).json({ ok: true, item });
});

router.get('/affiliate-apis', (req, res) => {
  const st = getEngineState();
  res.json({
    ok: true,
    total: st.affiliateApis.length,
    activeGreenCount: st.affiliateApis.filter((x) => x.health === 'green').length,
    items: st.affiliateApis
  });
});

// 2. Configure step-by-step fallback chain for Rating/Source APIs (YouTube, Reddit, Quora, etc.)
router.post('/rating-chain', (req, res) => {
  const b = req.body || {};
  const steps = Array.isArray(b.steps) ? b.steps : [];
  if (!steps.length) {
    return res.status(400).json({ ok: false, error: 'at least one chain step required' });
  }

  const st = getEngineState();
  const normalized = steps.map((s, idx) => ({
    order: idx + 1,
    provider: cleanStr(s.provider || `provider_${idx + 1}`, 60),
    apiKeyMasked: maskSecret(s.apiKey || ''),
    healthy: s.healthy !== false,
    statusColor: s.healthy !== false ? 'green' : 'red'
  }));

  st.ratingChains = normalized;
  addEngineLog(st, 'RATING_CHAIN_UPDATED', { steps: normalized.length });
  res.json({ ok: true, chain: st.ratingChains });
});

// Resolve rating & accuracy % by stepping 1 -> 2 -> 3... until a healthy step succeeds
router.post('/rating-chain/resolve', (req, res) => {
  const b = req.body || {};
  const productName = cleanStr(b.productName || 'Sample Product', 120);
  const simulatedDownProviders = Array.isArray(b.downProviders)
    ? b.downProviders.map((x) => cleanStr(x, 60).toLowerCase())
    : [];

  const st = getEngineState();
  const chain = st.ratingChains.length
    ? st.ratingChains
    : [
        { order: 1, provider: 'YouTube', statusColor: 'green', healthy: true },
        { order: 2, provider: 'Reddit', statusColor: 'green', healthy: true },
        { order: 3, provider: 'Quora', statusColor: 'green', healthy: true }
      ];

  const tried = [];
  let winner = null;

  for (const step of chain) {
    const provLower = String(step.provider).toLowerCase();
    const isDown = step.healthy === false || simulatedDownProviders.includes(provLower);
    if (isDown) {
      step.statusColor = 'red';
      tried.push({ order: step.order, provider: step.provider, status: 'red_failed_fallback_next' });
      continue;
    }
    step.statusColor = 'green';
    tried.push({ order: step.order, provider: step.provider, status: 'green_active' });
    winner = step;
    break;
  }

  if (!winner) {
    addEngineLog(st, 'RATING_CHAIN_ALL_FAILED', { productName, tried });
    return res.status(503).json({ ok: false, error: 'all rating chain providers failed', tried });
  }

  const estimatedTruePercent = Number.isFinite(Number(b.truePercent))
    ? Math.max(0, Math.min(100, Number(b.truePercent)))
    : 78;
  const estimatedFalsePercent = Math.max(0, 100 - estimatedTruePercent);

  const result = {
    ok: true,
    productName,
    activeProvider: winner.provider,
    activeStep: winner.order,
    statusColor: 'green',
    ratingOutOf5: Number(((estimatedTruePercent / 100) * 5).toFixed(1)),
    truePercent: estimatedTruePercent,
    falsePercent: estimatedFalsePercent,
    tried
  };

  addEngineLog(st, 'RATING_RESOLVED', { productName, activeProvider: winner.provider, step: winner.order });
  res.json(result);
});

// 3. Configure step-by-step fallback chain for Ad Networks + External Sponsored Product Ads
router.post('/ad-chain', (req, res) => {
  const b = req.body || {};
  const steps = Array.isArray(b.steps) ? b.steps : [];
  if (!steps.length) {
    return res.status(400).json({ ok: false, error: 'at least one ad step required' });
  }

  const st = getEngineState();
  st.adChains = steps.map((s, idx) => ({
    order: idx + 1,
    provider: cleanStr(s.provider || `ad_network_${idx + 1}`, 80),
    slotCode: cleanStr(s.slotCode || '', 240),
    healthy: s.healthy !== false,
    statusColor: s.healthy !== false ? 'green' : 'red'
  }));
  addEngineLog(st, 'AD_CHAIN_UPDATED', { steps: st.adChains.length });
  res.json({ ok: true, chain: st.adChains });
});

router.post('/sponsored-ads', (req, res) => {
  const b = req.body || {};
  const companyName = cleanStr(b.companyName, 100);
  const productTitle = cleanStr(b.productTitle, 120);
  const targetUrl = cleanStr(b.targetUrl, 240);
  const active = b.active !== false;

  if (!companyName || !productTitle || !targetUrl) {
    return res.status(400).json({ ok: false, error: 'companyName, productTitle, and targetUrl required' });
  }

  const st = getEngineState();
  const ad = {
    id: 'spad_' + Date.now() + '_' + crypto.randomBytes(3).toString('hex'),
    companyName,
    productTitle,
    targetUrl,
    active,
    statusColor: active ? 'green' : 'paused',
    createdAt: new Date().toISOString()
  };
  st.sponsoredAds.unshift(ad);
  addEngineLog(st, 'SPONSORED_AD_ADDED', { id: ad.id, companyName, statusColor: ad.statusColor });
  res.status(201).json({ ok: true, ad });
});

router.post('/ad-chain/resolve', (req, res) => {
  const b = req.body || {};
  const downProviders = Array.isArray(b.downProviders)
    ? b.downProviders.map((x) => cleanStr(x, 80).toLowerCase())
    : [];

  const st = getEngineState();
  const chain = st.adChains.length
    ? st.adChains
    : [
        { order: 1, provider: 'PrimaryAdNetwork', statusColor: 'green', healthy: true },
        { order: 2, provider: 'SecondaryAdNetwork', statusColor: 'green', healthy: true },
        { order: 3, provider: 'DirectSponsoredAds', statusColor: 'green', healthy: true }
      ];

  const tried = [];
  let activeStep = null;

  for (const step of chain) {
    const provLower = String(step.provider).toLowerCase();
    const isDown = step.healthy === false || downProviders.includes(provLower);
    if (isDown) {
      step.statusColor = 'red';
      tried.push({ order: step.order, provider: step.provider, status: 'red_failed_fallback_next' });
      continue;
    }
    step.statusColor = 'green';
    tried.push({ order: step.order, provider: step.provider, status: 'green_active' });
    activeStep = step;
    break;
  }

  if (!activeStep) {
    addEngineLog(st, 'AD_CHAIN_ALL_FAILED', { tried });
    return res.status(503).json({ ok: false, error: 'all ad steps failed', tried });
  }

  const activeSponsored = st.sponsoredAds.filter((a) => a.active);
  addEngineLog(st, 'AD_RESOLVED', { provider: activeStep.provider, step: activeStep.order });
  res.json({
    ok: true,
    activeProvider: activeStep.provider,
    activeStep: activeStep.order,
    statusColor: 'green',
    sponsoredAdsCount: activeSponsored.length,
    sponsoredAds: activeSponsored,
    tried
  });
});

router.get('/status', (req, res) => {
  const st = getEngineState();
  res.json({
    ok: true,
    affiliateApis: st.affiliateApis,
    ratingChains: st.ratingChains,
    adChains: st.adChains,
    sponsoredAds: st.sponsoredAds,
    recentLogs: st.logs.slice(0, 30)
  });
});

module.exports = router;
