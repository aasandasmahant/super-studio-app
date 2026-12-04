const { registerCategoryRoutes } = require("./categories");
const { registerChatRoutes } = require("./chat-module");

// Load local .env if present without external dependency
(function loadLocalEnv() {
  const fsMod = require('fs');
  const pathMod = require('path');
  const envPath = pathMod.join(__dirname, '.env');
  if (fsMod.existsSync(envPath)) {
    const lines = fsMod.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx === -1) continue;
      const k = trimmed.slice(0, eqIdx).trim();
      let v = trimmed.slice(eqIdx + 1).trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
        v = v.slice(1, -1);
      }
      if (!(k in process.env)) {
        process.env[k] = v;
      }
    }
  }
})();

require('dotenv').config();
const express = require('express');
const crypto = require('crypto');
const { URL } = require('url');

const app = express();
const path = require('path');
const { connectDatabase } = require('./config/db');
app.use(express.static(path.join(__dirname, 'public')));
const PORT = Number(process.env.PORT) || 3000;

let parsedBaseUrl;
try {
  parsedBaseUrl = new URL(process.env.APP_BASE_URL || `http://127.0.0.1:${PORT}`);
} catch (err) {
  console.error('Invalid APP_BASE_URL, falling back to localhost:', err.message);
  parsedBaseUrl = new URL(`http://127.0.0.1:${PORT}`);
}

const rawAdminHash = (process.env.ADMIN_PASSWORD_HASH || '').trim();
const defaultDevHash = crypto.createHash('sha256').update('ChangeMe@123456789').digest('hex');
const adminPasswordHash = rawAdminHash || defaultDevHash;

app.use(express.json({ limit: '1mb' }));
const ownerAdminRoutes = require('./routes/ownerAdmin');
app.use('/api/owner', ownerAdminRoutes);
const paymentAdminRoutes = require('./routes/paymentAdmin');
app.use('/api/payments', paymentAdminRoutes);
const adAdminRoutes = require('./routes/adAdmin');
app.use('/api/ads', adAdminRoutes);
const chatAdminRoutes = require('./routes/chatAdmin');
app.use('/api/chat', chatAdminRoutes);
const userSupportRoutes = require('./routes/userSupport');
app.use('/api/users', userSupportRoutes);
const adminFrontendRoutes = require('./routes/adminFrontend');
app.use('/admin', adminFrontendRoutes);
app.use('/admin-panel', require('./routes/admin'));
const testingSuiteRoutes = require('./routes/testingSuite');
app.use('/api/testing', testingSuiteRoutes);
const localhostFinalRoutes = require('./routes/localhostFinal');
app.use('/api/final', localhostFinalRoutes);

app.get('/health', (req, res) => {
  res.status(200).json({
    ok: true,
    stage: 1,
    service: 'super-studio-app',
    baseUrl: parsedBaseUrl.origin,
    cryptoReady: typeof crypto.randomBytes === 'function',
    timestamp: new Date().toISOString()
  });
});

app.get('/api/status', (req, res) => {
  res.json({
    ok: true,
    stage: 1,
    status: 'server-stable',
    urlOrigin: parsedBaseUrl.origin
  });
});

app.post('/api/admin/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ ok: false, error: 'Email and password are required' });
  }
  const incomingHash = crypto.createHash('sha256').update(String(password)).digest('hex');
  const expectedEmail = (process.env.ADMIN_EMAIL || 'admin@example.com').trim().toLowerCase();
  const emailMatch = String(email).trim().toLowerCase() === expectedEmail;
  const passMatch = crypto.timingSafeEqual(Buffer.from(incomingHash), Buffer.from(adminPasswordHash));

  if (!emailMatch || !passMatch) {
    return res.status(401).json({ ok: false, error: 'Invalid credentials' });
  }

  const token = crypto.randomBytes(24).toString('hex');
  return res.json({ ok: true, token });
});

app.post('/api/webhook', (req, res) => {
  const secret = process.env.WEBHOOK_SECRET || '';
  const signature = String(req.headers['x-webhook-signature'] || '');
  const payload = JSON.stringify(req.body || {});
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('hex');

  if (!secret || !signature || signature.length !== expected.length ||
      !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
    return res.status(401).json({ ok: false, error: 'Invalid webhook signature' });
  }

  return res.json({ ok: true, received: true });
});

app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err.message);
  res.status(500).json({ ok: false, error: 'Internal server error' });
});

// Mounted admin, auth, and product fallback routes
app.use('/api/auth', require('./routes/adminAuth'));
app.use('/api/support', require('./routes/supportAdmin'));
app.use('/api/products', require('./routes/productAdmin'));
app.use('/api/catalog', require('./routes/catalog'));
app.use('/api/research', require('./routes/researchSources'));
app.use('/api/product-engine', require('./routes/productFallbackEngine'));
// Masked environment secret status check (never exposes raw secrets)
app.get('/api/product-engine/secrets-status', (req, res) => {
  const { getMaskedSecretStatus } = require('./utils/secretsStore');
  const status = getMaskedSecretStatus([
    'SHAREASALE_API_KEY',
    'CLICKBANK_API_KEY',
    'YOUTUBE_API_KEY',
    'REDDIT_CLIENT_ID',
    'REDDIT_CLIENT_SECRET',
    'QUORA_API_KEY',
    'AD_NETWORK_KEY_1',
    'AD_NETWORK_KEY_2'
  ]);
  res.json({ ok: true, secrets: status });
});


app.get('/api/bridge-status', (req, res) => res.json({ ok: true, frontend: 'public/index.html', admin: '/admin', mounted: true }));


const fsStore = require("fs");
const pathStore = require("path");
const STORE_FILE = pathStore.join(__dirname, "data", "yaschat-store.json");
const ADMIN_NAMES = new Set((process.env.ADMIN_USERS || "admin,aasandasmahant,aasan das mahant").split(",").map(s => s.trim().toLowerCase()).filter(Boolean));

function readStore() {
  try {
    if (!fsStore.existsSync(STORE_FILE)) {
      return { paypalEmail: "", stats: { sharedLinks: 0, linkClicks: 0, confirmedSales: 0, eligibleBalance: 0 }, purchases: [] };
    }
    return JSON.parse(fsStore.readFileSync(STORE_FILE, "utf8"));
  } catch (_) {
    return { paypalEmail: "", stats: { sharedLinks: 0, linkClicks: 0, confirmedSales: 0, eligibleBalance: 0 }, purchases: [] };
  }
}

function writeStore(data) {
  fsStore.mkdirSync(pathStore.dirname(STORE_FILE), { recursive: true });
  fsStore.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2), "utf8");
}

function recomputeBalance(store) {
  const validSum = (store.purchases || [])
    .filter(p => p.confirmed === true && p.refunded !== true)
    .reduce((acc, p) => acc + Number(p.orderAmount || 0) * 0.30, 0);
  store.stats.confirmedSales = (store.purchases || []).filter(p => p.confirmed === true && p.refunded !== true).length;
  store.stats.eligibleBalance = Number(validSum.toFixed(2));
}

if (typeof app !== "undefined") {
  app.use(express.json());

  app.get("/api/session", (req, res) => {
    const store = readStore();
    res.json({
      user: { name: "Guest User", role: "user", loggedIn: false },
      paypalEmail: store.paypalEmail || "",
      stats: store.stats
    });
  });

  app.post("/api/login", (req, res) => {
    const rawName = String((req.body && req.body.name) || "").trim();
    if (!rawName) return res.status(400).json({ error: "Name required" });
    const role = ADMIN_NAMES.has(rawName.toLowerCase()) ? "admin" : "user";
    if (role === "admin") {
      return res.json({ user: { name: rawName, role: "admin", loggedIn: true }, redirectTo: "/admin" });
    }
    return res.json({ user: { name: rawName, role: "user", loggedIn: true }, redirectTo: "/" });
  });

  app.post("/api/logout", (req, res) => {
    res.json({ ok: true, user: { name: "Guest User", role: "user", loggedIn: false } });
  });

  app.post("/api/track", (req, res) => {
    const store = readStore();
    const type = (req.body && req.body.type) || "";
    if (type === "share") store.stats.sharedLinks = (store.stats.sharedLinks || 0) + 1;
    if (type === "click") store.stats.linkClicks = (store.stats.linkClicks || 0) + 1;
    recomputeBalance(store);
    writeStore(store);
    res.json({ ok: true, stats: store.stats });
  });

  app.post("/api/purchase-confirm", (req, res) => {
    const store = readStore();
    const { orderId, orderAmount, confirmed, refunded } = req.body || {};
    const amt = Number(orderAmount);
    if (!orderId || Number.isNaN(amt) || amt <= 0) {
      return res.status(400).json({ error: "Valid orderId and orderAmount required" });
    }
    store.purchases = store.purchases || [];
    const idx = store.purchases.findIndex(x => x.orderId === orderId);
    const record = {
      orderId,
      orderAmount: amt,
      confirmed: confirmed === true,
      refunded: refunded === true,
      commission30: (confirmed === true && refunded !== true) ? Number((amt * 0.30).toFixed(2)) : 0,
      updatedAt: new Date().toISOString()
    };
    if (idx >= 0) store.purchases[idx] = record;
    else store.purchases.push(record);
    recomputeBalance(store);
    writeStore(store);
    res.json({ ok: true, record, stats: store.stats });
  });

  app.post("/api/paypal", (req, res) => {
    const store = readStore();
    const email = String((req.body && req.body.paypalEmail) || "").trim();
    if (!email || !email.includes("@")) return res.status(400).json({ error: "Valid PayPal email required" });
    store.paypalEmail = email;
    writeStore(store);
    res.json({ ok: true, paypalEmail: store.paypalEmail });
  });

  app.get("/admin", (req, res) => {
    const store = readStore();
    res.status(200).send(`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>YasChat Admin</title></head><body style="background:#0f0f11;color:#f4f4f5;font-family:sans-serif;padding:20px;">
      <h2>YasChat Admin Panel</h2>
      <p>Confirmed Non-Refunded Sales (30%): <strong>${store.stats.confirmedSales}</strong> | Eligible Balance: <strong>$${Number(store.stats.eligibleBalance || 0).toFixed(2)}</strong></p>
      <p>PayPal Payout Email: <strong>${store.paypalEmail || "Not Set"}</strong></p>
      <p><a href="/" style="color:#34d399;">← Back to Home</a></p>
    </body></html>`);
  });
}

app.use(require("express").static("public"));
registerChatRoutes(app);
registerCategoryRoutes(app);

// === SUPER_STUDIO_UNIFIED_ROUTES ===
try {
  const { handleProductDiscoveryRequest } = require("./modules/product-discovery/server/productDiscoveryRoute");
  app.get("/api/discover/products", (req, res, next) => {
    if (handleProductDiscoveryRequest(req, res)) return;
    next();
  });
} catch (e) { console.error("productDiscoveryRoute mount warning:", e.message); }

try {
  const userAuthRoutes = require("./routes/user-auth-routes");
  app.use("/api/user-auth", userAuthRoutes);
} catch (e) { console.error("userAuthRoutes mount warning:", e.message); }

app.get("/api/public-config", (req, res) => {
  const safeLoad = (p) => { try { return require(p); } catch (_) { return {}; } };
  const prodMod = safeLoad("./products-config");
  const langMod = safeLoad("./languages-config");
  const adsMod = safeLoad("./ads-config");
  const affMod = safeLoad("./affiliate-config");
  const payMod = safeLoad("./payments-commission");
  const anaMod = safeLoad("./analytics-sources");
  const adsCfg = typeof adsMod.resolveAdsConfig === "function" ? adsMod.resolveAdsConfig({}) : (adsMod.DEFAULT_ADS_CONFIG || {});
  const payCfg = typeof payMod.resolvePaymentConfig === "function" ? payMod.resolvePaymentConfig({}) : (payMod.DEFAULT_PAYMENT_CONFIG || {});
  res.json({
    ok: true,
    defaultLanguage: langMod.DEFAULT_LANGUAGE || "hi",
    coreLanguages: langMod.CORE_LANGUAGE_CODES || langMod.CORE_LANGUAGES || [],
    products: typeof prodMod.resolveProducts === "function" ? prodMod.resolveProducts([]) : (prodMod.DEFAULT_PRODUCTS || []),
    ads: { enabled: !!adsCfg.enabled, provider: adsCfg.provider || "", slotId: adsCfg.slotId || "", fallbackSlots: adsCfg.fallbackSlots || [] },
    affiliate: affMod.DEFAULT_AFFILIATE_CONFIG || {},
    commission: { defaultCommissionRate: payCfg.defaultCommissionRate || 0, referralCommissionRate: payCfg.referralCommissionRate || 30 },
    analytics: typeof anaMod.resolveAnalyticsSources === "function" ? anaMod.resolveAnalyticsSources({}) : (anaMod.DEFAULT_ANALYTICS_SOURCES || {})
  });
});
// === END SUPER_STUDIO_UNIFIED_ROUTES ===


// === YASCHAT_LIVE_COMPAT_ROUTES ===
const __ycState = {
  share30: [],
  priceTier: [],
  groups: [{ id: "general", name: "General Lounge", userName: "Aasan Das" }],
  messages: [{ id: "m_1", groupId: "general", sender: "Aasan Das", text: "Welcome to YasChat Live", createdAt: new Date().toISOString() }]
};

app.get("/api/categories", (req, res) => {
  try {
    const prodMod = require("./products-config");
    const list = typeof prodMod.resolveProducts === "function" ? prodMod.resolveProducts([]) : (prodMod.DEFAULT_PRODUCTS || []);
    const cats = [...new Set(list.map(p => p.category).filter(Boolean))];
    res.json({ ok: true, categories: cats.length ? cats : ["General", "Low Tier", "Medium Tier", "High Tier"] });
  } catch (_) {
    res.json({ ok: true, categories: ["General", "Low Tier", "Medium Tier", "High Tier"] });
  }
});

app.post("/api/join/share-30", (req, res) => {
  const body = req.body || {};
  const entry = { id: "s30_" + Date.now(), userName: body.userName || "Guest", productId: body.productId || "", commissionRate: 30, createdAt: new Date().toISOString() };
  __ycState.share30.push(entry);
  res.json({ ok: true, commissionRate: 30, entry });
});

app.post("/api/join/price-tier", (req, res) => {
  const body = req.body || {};
  const entry = { id: "pt_" + Date.now(), userName: body.userName || "Guest", tier: body.tier || "low", createdAt: new Date().toISOString() };
  __ycState.priceTier.push(entry);
  res.json({ ok: true, entry });
});

app.get("/api/groups", (req, res) => {
  const u = (req.query && req.query.userName) ? String(req.query.userName) : "";
  const list = u ? __ycState.groups.filter(g => !g.userName || g.userName === u || g.id === "general") : __ycState.groups;
  res.json({ ok: true, groups: list });
});

app.post("/api/groups", (req, res) => {
  const body = req.body || {};
  const grp = { id: "grp_" + Date.now(), name: body.name || "New Group", userName: body.userName || "Aasan Das", createdAt: new Date().toISOString() };
  __ycState.groups.push(grp);
  res.json({ ok: true, group: grp });
});

app.get("/api/groups/:id", (req, res) => {
  const grp = __ycState.groups.find(g => g.id === req.params.id);
  if (!grp) return res.status(404).json({ ok: false, error: "Group not found" });
  res.json({ ok: true, group: grp });
});

app.get("/api/chat/messages", (req, res) => {
  const gid = (req.query && req.query.groupId) ? String(req.query.groupId) : "";
  const msgs = gid ? __ycState.messages.filter(m => m.groupId === gid) : __ycState.messages;
  res.json({ ok: true, messages: msgs });
});

app.post("/api/chat/messages", (req, res) => {
  const body = req.body || {};
  const msg = { id: "msg_" + Date.now(), groupId: body.groupId || "general", sender: body.sender || body.userName || "Aasan Das", text: String(body.text || body.message || "").trim(), createdAt: new Date().toISOString() };
  if (!msg.text) return res.status(400).json({ ok: false, error: "Message text required" });
  __ycState.messages.push(msg);
  res.json({ ok: true, message: msg });
});
// === END YASCHAT_LIVE_COMPAT_ROUTES ===

connectDatabase()
  .then((status) => console.log(status.connected ? `MongoDB connected: ${status.database}` : `MongoDB not connected: ${status.reason}`))
  .catch((error) => console.error('MongoDB connection failed; app remains available:', error.message));

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`Super Studio server listening on port ${PORT}`);
});

if (require.main === module && process.argv.includes('--self-test')) {
  if (process.argv.includes('--self-test')) {
  setTimeout(async () => {
    try {
      const healthRes = await fetch(`http://127.0.0.1:${PORT}/health`);
      const healthData = await healthRes.json();
      const ownerRes = await fetch(`http://127.0.0.1:${PORT}/api/owner/overview`);
      const ownerData = await ownerRes.json();
      console.log('Stage 3 owner overview ok:', ownerData.ok, 'stage:', ownerData.stage);
      const payRes = await fetch(`http://127.0.0.1:${PORT}/api/payments/summary`);
      const payData = await payRes.json();
      console.log('Stage 4 payment summary ok:', payData.ok, 'stage:', payData.stage);
      const adRes = await fetch(`http://127.0.0.1:${PORT}/api/ads/report`);
      const adData = await adRes.json();
      console.log('Stage 5 ad report ok:', adData.ok, 'stage:', adData.stage);
      const chatRes = await fetch(`http://127.0.0.1:${PORT}/api/chat/analytics`);
      const chatData = await chatRes.json();
      console.log('Stage 6 chat analytics ok:', chatData.ok, 'stage:', chatData.stage);
      const usrRes = await fetch(`http://127.0.0.1:${PORT}/api/users/summary`);
      const usrData = await usrRes.json();
      console.log('Stage 7 user support summary ok:', usrData.ok, 'stage:', usrData.stage);
      const admRes = await fetch(`http://127.0.0.1:${PORT}/admin/meta`);
      const admData = await admRes.json();
      console.log('Stage 8 admin frontend ok:', admData.ok, 'stage:', admData.stage);
      const t9Res = await fetch(`http://127.0.0.1:${PORT}/api/testing/run`);
      const t9Data = await t9Res.json();
      console.log('Stage 9 full testing ok:', t9Data.ok, 'stage:', t9Data.stage, 'checks:', t9Data.checks?.length);
      const f10Res = await fetch(`http://127.0.0.1:${PORT}/api/final/readiness`);
      const f10Data = await f10Res.json();
      console.log('Stage 10 localhost final ok:', f10Data.ok, 'stage:', f10Data.stage, 'readyForHosting:', f10Data.localhostFinal?.readyForHosting);
      console.log('Health check:', healthData);
      server.close(() => process.exit(healthRes.ok ? 0 : 1));
    } catch (e) {
      console.error('Self-test failed:', e.message);
      server.close(() => process.exit(1));
    }
  }, 400);
}
}
