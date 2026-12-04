const express = require('express');
const router = express.Router();
const { mongoose } = require('../config/db');
const DB_NAME = () => process.env.MONGO_DB_NAME || 'MangoTV';
const COLLECTION = () => process.env.MONGO_PRODUCTS_COLLECTION || 'products';
const clean = (v, max = 500) => typeof v === 'string' ? v.trim().slice(0, max) : '';
const first = (...values) => values.find(v => (typeof v === 'string' && v.trim()) || (typeof v === 'number' && Number.isFinite(v)) || (Array.isArray(v) && v.length)) ?? '';
const escapeRegex = value => value.replace(/[.*+?^$()|[\]\\{}]/g, ch => '\\' + ch);

function normalize(doc) {
  const price = Number(first(doc.price, doc.salePrice, doc.offerPrice, doc.amount, 0)) || 0;
  const rawImages = first(doc.images, doc.imageUrls, doc.image, doc.imageUrl, doc.thumbnail);
  const images = (Array.isArray(rawImages) ? rawImages : [rawImages]).filter(x => typeof x === 'string' && /^https?:\/\//i.test(x)).slice(0, 8);
  const title = clean(first(doc.title, doc.name, doc.productName, doc.product_title), 240);
  return {
    id: String(doc.id || doc._id || ''), title,
    category: clean(first(doc.category, doc.categoryName, doc.department), 100) || 'Other',
    price, currency: clean(first(doc.currency, doc.currencyCode), 8) || 'INR',
    priceTier: clean(doc.priceTier, 20) || (price <= 1000 ? 'low' : price <= 10000 ? 'medium' : 'high'),
    timeframe: clean(doc.timeframe, 20) || 'all', trendingScore: Number(doc.trendingScore || doc.trending || 0) || 0,
    company: clean(first(doc.brand, doc.company, doc.merchant, doc.seller), 120) || 'Not specified',
    programUrl: clean(first(doc.programUrl, doc.networkUrl), 1200), buyUrl: clean(first(doc.buyUrl, doc.affiliateUrl, doc.productUrl, doc.url), 1200),
    images, shortDesc: clean(first(doc.shortDesc, doc.description, doc.summary), 700),
    fullDesc: clean(first(doc.fullDesc, doc.description, doc.summary), 3000),
    pros: clean(doc.pros, 500), cons: clean(doc.cons, 500), source: clean(first(doc.source, doc.network, doc.provider), 80) || 'database'
  };
}
function getCollection() {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) return null;
  return mongoose.connection.db.collection(COLLECTION());
}
router.get('/status', async (_req, res) => {
  const col = getCollection();
  if (!col) return res.status(503).json({ ok: false, connected: false, readOnly: true, database: DB_NAME(), collection: COLLECTION(), message: 'MongoDB connection is not configured or is not connected.' });
  try {
    const count = await col.countDocuments({ isActive: { $ne: false } });
    return res.json({ ok: true, connected: true, readOnly: true, database: mongoose.connection.name || DB_NAME(), collection: COLLECTION(), productsCount: count, videoCollectionsTouched: false });
  } catch (_error) {
    return res.status(503).json({ ok: false, connected: false, readOnly: true, message: 'Product collection could not be read.' });
  }
});
router.get('/', async (req, res) => {
  const col = getCollection();
  if (!col) return res.status(503).json({ ok: false, connected: false, products: [], message: 'Product database is not connected. Configure MONGO_URI and MONGO_DB_NAME.' });
  try {
    const filter = { isActive: { $ne: false } };
    const category = clean(req.query.category, 100);
    const q = clean(req.query.q, 100);
    const clauses = [];
    if (category && !['all', 'trending'].includes(category.toLowerCase())) {
      const categoryRx = new RegExp('^' + escapeRegex(category) + String.fromCharCode(36), 'i');
      clauses.push({ $or: [{ category: categoryRx }, { categoryName: categoryRx }, { department: categoryRx }] });
    }
    if (q) {
      const safe = escapeRegex(q);
      clauses.push({ $or: [{ title: new RegExp(safe, 'i') }, { name: new RegExp(safe, 'i') }, { productName: new RegExp(safe, 'i') }, { description: new RegExp(safe, 'i') }, { brand: new RegExp(safe, 'i') }, { category: new RegExp(safe, 'i') }, { categoryName: new RegExp(safe, 'i') }] });
    }
    if (clauses.length) filter.$and = clauses;
    const docs = await col.find(filter, { projection: {
      title: 1, name: 1, productName: 1, product_title: 1, category: 1, categoryName: 1, department: 1,
      price: 1, salePrice: 1, offerPrice: 1, amount: 1, currency: 1, currencyCode: 1, priceTier: 1,
      timeframe: 1, trendingScore: 1, trending: 1, brand: 1, company: 1, merchant: 1, seller: 1,
      programUrl: 1, networkUrl: 1, buyUrl: 1, affiliateUrl: 1, productUrl: 1, url: 1, images: 1,
      imageUrls: 1, image: 1, imageUrl: 1, thumbnail: 1, shortDesc: 1, fullDesc: 1, description: 1,
      summary: 1, pros: 1, cons: 1, source: 1, network: 1, provider: 1, isActive: 1
    }}).sort({ trendingScore: -1, updatedAt: -1, createdAt: -1 }).limit(100).toArray();
    let products = docs.map(normalize).filter(p => p.title);
    const tier = clean(req.query.priceTier, 20).toLowerCase();
    if (tier && tier !== 'all') products = products.filter(p => p.priceTier.toLowerCase() === tier);
    if (String(req.query.trending || '').toLowerCase() === 'true') products = products.filter(p => p.trendingScore > 0).sort((a, b) => b.trendingScore - a.trendingScore);
    return res.json({ ok: true, connected: true, readOnly: true, count: products.length, products });
  } catch (error) {
    console.error('Product catalog read failed:', error.message);
    return res.status(503).json({ ok: false, connected: false, products: [], message: 'Could not read product catalog.' });
  }
});
module.exports = router;
, 'i'); filter.$or = [{ category: categoryRx }, { categoryName: categoryRx }, { department: categoryRx }]; }
    if (q) {
      const safe = escapeRegex(q);
      filter.$or = [{ title: new RegExp(safe, 'i') }, { name: new RegExp(safe, 'i') }, { description: new RegExp(safe, 'i') }, { brand: new RegExp(safe, 'i') }, { category: new RegExp(safe, 'i') }];
    }
    const docs = await col.find(filter, { projection: {
      title: 1, name: 1, productName: 1, product_title: 1, category: 1, categoryName: 1, department: 1,
      price: 1, salePrice: 1, offerPrice: 1, amount: 1, currency: 1, currencyCode: 1, priceTier: 1,
      timeframe: 1, trendingScore: 1, trending: 1, brand: 1, company: 1, merchant: 1, seller: 1,
      programUrl: 1, networkUrl: 1, buyUrl: 1, affiliateUrl: 1, productUrl: 1, url: 1, images: 1,
      imageUrls: 1, image: 1, imageUrl: 1, thumbnail: 1, shortDesc: 1, fullDesc: 1, description: 1,
      summary: 1, pros: 1, cons: 1, source: 1, network: 1, provider: 1, isActive: 1
    }}).sort({ trendingScore: -1, updatedAt: -1, createdAt: -1 }).limit(100).toArray();
    let products = docs.map(normalize).filter(p => p.title);
    const tier = clean(req.query.priceTier, 20).toLowerCase();
    if (tier && tier !== 'all') products = products.filter(p => p.priceTier.toLowerCase() === tier);
    if (String(req.query.trending || '').toLowerCase() === 'true') products = products.filter(p => p.trendingScore > 0).sort((a, b) => b.trendingScore - a.trendingScore);
    return res.json({ ok: true, connected: true, readOnly: true, count: products.length, products });
  } catch (error) {
    console.error('Product catalog read failed:', error.message);
    return res.status(503).json({ ok: false, connected: false, products: [], message: 'Could not read product catalog.' });
  }
});
module.exports = router;
