const express = require('express');
const router = express.Router();

// SECURITY HOLD: privileged route remains unavailable until owner auth, role checks, CSRF and audit logging are verified.
router.use(require('../security/admin-api-guard'));

// SECURITY HOLD: privileged route remains unavailable until owner auth, role checks, CSRF and audit logging are verified.
router.use(require('../security/admin-api-guard'));

function getProductState() {
  if (typeof productState !== 'undefined' && productState && typeof productState === 'object') {
    if (!Array.isArray(productState.ads)) productState.ads = [];
    return productState;
  }
  return {
    products: [],
    reviews: [],
    reports: [],
    ads: []
  };
}

router.get('/summary', (req, res) => {
  const st = getProductState();
  const products = Array.isArray(st.products) ? st.products : [];
  const reviews = Array.isArray(st.reviews) ? st.reviews : [];
  const reports = Array.isArray(st.reports) ? st.reports : [];

  const activeCount = products.filter((p) => p && p.enabled !== false).length;
  const trendingCount = products.filter((p) => p && Boolean(p.trending)).length;

  res.json({
    ok: true,
    summary: {
      productsCount: products.length,
      activeCount,
      disabledCount: products.length - activeCount,
      trendingCount,
      reviewsCount: reviews.length,
      reportsCount: reports.length
    }
  });
});

router.get('/products', (req, res) => {
  const st = getProductState();
  const products = Array.isArray(st.products) ? st.products : [];
  const q = String(req.query.q || '').trim().toLowerCase();
  const category = String(req.query.category || '').trim().toLowerCase();
  const trendingOnly = String(req.query.trending || '').trim().toLowerCase() === 'true';

  const filtered = products.filter((p) => {
    if (!p) return false;
    if (trendingOnly && !p.trending) return false;
    if (category && String(p.category || '').toLowerCase() !== category) return false;
    if (q) {
      const title = String(p.title || p.name || '').toLowerCase();
      const desc = String(p.description || '').toLowerCase();
      if (!title.includes(q) && !desc.includes(q)) return false;
    }
    return true;
  });

  res.json({ ok: true, count: filtered.length, products: filtered });
});

router.post('/products', (req, res) => {
  const body = req.body || {};
  const title = String(body.title || body.name || '').trim();
  if (!title) {
    return res.status(400).json({ ok: false, error: 'product title is required' });
  }
  const st = getProductState();
  if (!Array.isArray(st.products)) {
    st.products = [];
  }
  const item = {
    id: 'prd_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
    title,
    category: String(body.category || 'general').trim(),
    affiliateUrl: body.affiliateUrl ? String(body.affiliateUrl).trim() : null,
    price: Number.isFinite(Number(body.price)) ? Number(body.price) : 0,
    rating: Number.isFinite(Number(body.rating)) ? Number(body.rating) : 0,
    trending: Boolean(body.trending),
    enabled: body.enabled !== false,
    createdAt: new Date().toISOString()
  };
  st.products.unshift(item);
  res.status(201).json({ ok: true, product: item, productsCount: st.products.length });
});

router.patch('/products/:id', (req, res) => {
  const id = String(req.params.id || '').trim();
  const body = req.body || {};
  const st = getProductState();
  if (!Array.isArray(st.products)) {
    return res.status(404).json({ ok: false, error: 'products list not initialized' });
  }
  const target = st.products.find((p) => p && String(p.id || '') === id);
  if (!target) {
    return res.status(404).json({ ok: false, error: 'product not found' });
  }
  if (typeof body.enabled === 'boolean') {
    target.enabled = body.enabled;
  }
  if (typeof body.trending === 'boolean') {
    target.trending = body.trending;
  }
  if (body.category) {
    target.category = String(body.category).trim();
  }
  if (body.affiliateUrl !== undefined) {
    target.affiliateUrl = body.affiliateUrl ? String(body.affiliateUrl).trim() : null;
  }
  if (Number.isFinite(Number(body.rating))) {
    target.rating = Number(body.rating);
  }
  target.updatedAt = new Date().toISOString();
  res.json({ ok: true, product: target });
});

router.get('/reports', (req, res) => {
  const st = getProductState();
  const reports = Array.isArray(st.reports) ? st.reports : [];
  const reviews = Array.isArray(st.reviews) ? st.reviews : [];
  res.json({
    ok: true,
    reportsCount: reports.length,
    reviewsCount: reviews.length,
    reports,
    reviews
  });
});

router.get('/ads', (req, res) => {
  const st = getProductState();
  const ads = Array.isArray(st.ads) ? st.ads : [];
  res.json({ ok: true, count: ads.length, ads });
});

router.post('/ads', (req, res) => {
  const body = req.body || {};
  const title = String(body.title || body.name || '').trim();
  if (!title) {
    return res.status(400).json({ ok: false, error: 'ad title is required' });
  }
  const st = getProductState();
  if (!Array.isArray(st.ads)) {
    st.ads = [];
  }
  const ad = {
    id: 'ad_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
    title,
    placement: String(body.placement || 'product_discovery').trim(),
    targetUrl: body.targetUrl ? String(body.targetUrl).trim() : null,
    enabled: body.enabled !== false,
    ownerControlled: true,
    createdAt: new Date().toISOString()
  };
  st.ads.unshift(ad);
  res.status(201).json({ ok: true, ad, adsCount: st.ads.length });
});

router.patch('/ads/:id', (req, res) => {
  const id = String(req.params.id || '').trim();
  const body = req.body || {};
  const st = getProductState();
  if (!Array.isArray(st.ads)) {
    return res.status(404).json({ ok: false, error: 'ads list not initialized' });
  }
  const target = st.ads.find((a) => a && String(a.id || '') === id);
  if (!target) {
    return res.status(404).json({ ok: false, error: 'ad not found' });
  }
  if (typeof body.enabled === 'boolean') {
    target.enabled = body.enabled;
  }
  if (body.placement) {
    target.placement = String(body.placement).trim();
  }
  if (body.targetUrl !== undefined) {
    target.targetUrl = body.targetUrl ? String(body.targetUrl).trim() : null;
  }
  target.updatedAt = new Date().toISOString();
  res.json({ ok: true, ad: target });
});

module.exports = router;
