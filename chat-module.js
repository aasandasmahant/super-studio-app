const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const STORE_PATH = path.join(__dirname, "chat-store.json");
const sseClients = new Set();

const DEFAULT_GROUPS = [
  {
    id: "grp_tech",
    categoryId: "tech_digital",
    name: "Tech, AI & Gadgets Hub",
    description: "Smartphones, laptops, hosting, AI tools & software deals",
    members: ["Aasan Das"]
  },
  {
    id: "grp_health",
    categoryId: "health_ayurveda",
    name: "Health, Ayurveda & Fitness Club",
    description: "Ayurvedic herbs, supplements, diet & fitness reviews",
    members: ["Aasan Das"]
  },
  {
    id: "grp_finance",
    categoryId: "finance_business",
    name: "Finance, Crypto & Affiliate Earners",
    description: "Make money online, trading tools, finance & 30% share tips",
    members: ["Aasan Das"]
  },
  {
    id: "grp_education",
    categoryId: "education_courses",
    name: "Courses, E-Books & Skill Learners",
    description: "Digital courses, e-books, templates & skill learning",
    members: ["Aasan Das"]
  },
  {
    id: "grp_fashion",
    categoryId: "fashion_lifestyle",
    name: "Fashion, Style & Watch Deals",
    description: "Clothing, footwear, watches & lifestyle accessories",
    members: ["Aasan Das"]
  },
  {
    id: "grp_home",
    categoryId: "home_kitchen",
    name: "Smart Home, Kitchen & Decor Group",
    description: "Kitchen appliances, home decor, gardening & pet supplies",
    members: ["Aasan Das"]
  },
  {
    id: "grp_travel",
    categoryId: "travel_outdoor",
    name: "Travel Deals & Outdoor Explorers",
    description: "Flight/hotel offers, travel bags & outdoor camping gear",
    members: ["Aasan Das"]
  },
  {
    id: "grp_solar",
    categoryId: "eco_solar",
    name: "Solar Gadgets & Green Living Community",
    description: "Solar chargers, solar lights & eco-friendly products",
    members: ["Aasan Das"]
  },
  {
    id: "grp_viral",
    categoryId: "gaming_trending",
    name: "Viral 30% Commission & Gaming Deals",
    description: "Top commission picks, gaming gear & PayPal payout help",
    members: ["Aasan Das"]
  }
];

function loadStore() {
  if (!fs.existsSync(STORE_PATH)) {
    const initial = {
      groups: DEFAULT_GROUPS,
      partners30: [],
      priceTierSubscribers: { Low: [], Medium: [], High: [] },
      messages: [
        {
          id: "msg_1",
          groupId: "grp_tech",
          productId: "general",
          sender: "Aasan Das",
          tag: "Tip",
          text: "Real-time chat ready. Join any group and post live messages.",
          createdAt: new Date().toISOString()
        }
      ],
      referrals: [],
      paypalPayouts: []
    };
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2));
    return initial;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(STORE_PATH, "utf8"));
    const existingIds = new Set((parsed.groups || []).map((g) => g.id));
    if (!Array.isArray(parsed.groups)) parsed.groups = [];
    for (const dg of DEFAULT_GROUPS) {
      if (!existingIds.has(dg.id)) {
        parsed.groups.push(dg);
      }
    }
    if (!Array.isArray(parsed.partners30)) parsed.partners30 = [];
    if (!parsed.priceTierSubscribers || typeof parsed.priceTierSubscribers !== "object") {
      parsed.priceTierSubscribers = { Low: [], Medium: [], High: [] };
    }
    for (const tier of ["Low", "Medium", "High"]) {
      if (!Array.isArray(parsed.priceTierSubscribers[tier])) {
        parsed.priceTierSubscribers[tier] = [];
      }
    }
    if (!Array.isArray(parsed.messages)) parsed.messages = [];
    if (!Array.isArray(parsed.referrals)) parsed.referrals = [];
    if (!Array.isArray(parsed.paypalPayouts)) parsed.paypalPayouts = [];
    return parsed;
  } catch {
    return {
      groups: DEFAULT_GROUPS,
      partners30: [],
      priceTierSubscribers: { Low: [], Medium: [], High: [] },
      messages: [],
      referrals: [],
      paypalPayouts: []
    };
  }
}

function saveStore(data) {
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2));
}

function broadcastRealTime(eventName, payload) {
  const frame = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of sseClients) {
    if (!client.groupId || client.groupId === payload?.groupId) {
      try {
        client.res.write(frame);
      } catch {
        sseClients.delete(client);
      }
    }
  }
}

function registerChatRoutes(app) {
  // Auto-inject /yaschat-live.js into HTML responses without altering home layout or lighting
  app.use((req, res, next) => {
    if (req.method !== "GET") return next();
    const origSend = res.send.bind(res);
    res.send = (body) => {
      try {
        const ct = String(res.getHeader("Content-Type") || "");
        if (typeof body === "string" && (ct.includes("html") || body.includes("<html") || body.includes("</body>"))) {
          if (!body.includes("/yaschat-live.js")) {
            const tag = '<script src="/yaschat-live.js"></script>';
            body = body.includes("</body>") ? body.replace("</body>", `${tag}\n</body>`) : `${body}\n${tag}`;
          }
        }
      } catch {}
      return origSend(body);
    };
    next();
  });

  app.get("/api/chat/stream", (req, res) => {
    const groupId = String(req.query.groupId || "").trim() || null;

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    if (typeof res.flushHeaders === "function") {
      res.flushHeaders();
    }

    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, groupId, at: new Date().toISOString() })}\n\n`);

    const client = { res, groupId };
    sseClients.add(client);

    const keepAlive = setInterval(() => {
      try {
        res.write(": ping\n\n");
      } catch {
        clearInterval(keepAlive);
        sseClients.delete(client);
      }
    }, 25000);

    req.on("close", () => {
      clearInterval(keepAlive);
      sseClients.delete(client);
    });
  });

  app.get("/api/groups", (req, res) => {
    const store = loadStore();
    const userName = String(req.query.userName || "").trim();
    const categoryId = String(req.query.categoryId || "").trim();
    let list = store.groups;
    if (categoryId) {
      list = list.filter((g) => g.categoryId === categoryId);
    }
    const groups = list.map((g) => ({
      id: g.id,
      categoryId: g.categoryId || "general",
      name: g.name,
      description: g.description,
      memberCount: g.members.length,
      joined: userName ? g.members.includes(userName) : false
    }));
    res.json({ ok: true, totalGroups: groups.length, groups });
  });

  app.post("/api/groups/:groupId/join", (req, res) => {
    const userName = String(req.body?.userName || "").trim().slice(0, 40);
    if (!userName) {
      return res.status(400).json({ ok: false, error: "userName is required to join group" });
    }
    const store = loadStore();
    const group = store.groups.find((g) => g.id === req.params.groupId);
    if (!group) {
      return res.status(404).json({ ok: false, error: "Group not found" });
    }
    if (!group.members.includes(userName)) {
      group.members.push(userName);
      saveStore(store);
    }
    res.json({
      ok: true,
      joined: true,
      groupId: group.id,
      groupName: group.name,
      memberCount: group.members.length
    });
  });

  app.post("/api/groups/:groupId/leave", (req, res) => {
    const userName = String(req.body?.userName || "").trim().slice(0, 40);
    if (!userName) {
      return res.status(400).json({ ok: false, error: "userName is required" });
    }
    const store = loadStore();
    const group = store.groups.find((g) => g.id === req.params.groupId);
    if (!group) {
      return res.status(404).json({ ok: false, error: "Group not found" });
    }
    group.members = group.members.filter((m) => m !== userName);
    saveStore(store);
    res.json({
      ok: true,
      joined: false,
      groupId: group.id,
      memberCount: group.members.length
    });
  });

  app.post("/api/join/share-30", (req, res) => {
    const userName = String(req.body?.userName || "").trim().slice(0, 40);
    const paypalEmail = String(req.body?.paypalEmail || "").trim();
    if (!userName) {
      return res.status(400).json({ ok: false, error: "userName is required" });
    }
    const store = loadStore();
    let existing = store.partners30.find((p) => p.userName.toLowerCase() === userName.toLowerCase());
    if (!existing) {
      existing = {
        id: "prt_" + crypto.randomBytes(3).toString("hex"),
        userName,
        paypalEmail: paypalEmail || null,
        commissionShare: "30%",
        joinedAt: new Date().toISOString()
      };
      store.partners30.push(existing);
      saveStore(store);
    }
    res.status(201).json({ ok: true, joined: true, partner: existing });
  });

  app.post("/api/join/price-tier", (req, res) => {
    const userName = String(req.body?.userName || "").trim().slice(0, 40);
    const tier = String(req.body?.tier || "").trim();
    if (!userName) {
      return res.status(400).json({ ok: false, error: "userName is required" });
    }
    if (!["Low", "Medium", "High"].includes(tier)) {
      return res.status(400).json({ ok: false, error: "tier must be Low, Medium, or High" });
    }
    const store = loadStore();
    if (!store.priceTierSubscribers[tier].includes(userName)) {
      store.priceTierSubscribers[tier].push(userName);
      saveStore(store);
    }
    res.json({
      ok: true,
      joined: true,
      tier,
      subscriberCount: store.priceTierSubscribers[tier].length
    });
  });

  app.get("/api/chat/messages", (req, res) => {
    const store = loadStore();
    const groupId = String(req.query.groupId || "").trim();
    const productId = String(req.query.productId || "").trim();
    const tag = String(req.query.tag || "").trim();
    const q = String(req.query.q || "").trim().toLowerCase();

    let list = store.messages;
    if (groupId) list = list.filter((m) => m.groupId === groupId);
    if (productId) list = list.filter((m) => m.productId === productId);
    if (tag) list = list.filter((m) => String(m.tag || "").toLowerCase() === tag.toLowerCase());
    if (q) {
      list = list.filter(
        (m) =>
          String(m.text || "").toLowerCase().includes(q) ||
          String(m.sender || "").toLowerCase().includes(q)
      );
    }
    res.json({ ok: true, count: list.length, messages: list });
  });

  app.post("/api/chat/messages", (req, res) => {
    const sender = String(req.body?.sender || "").trim().slice(0, 40);
    const text = String(req.body?.text || "").trim().slice(0, 500);
    const groupId = String(req.body?.groupId || "grp_tech").trim();
    const productId = String(req.body?.productId || "general").trim().slice(0, 50);
    const allowedTags = ["Question", "Review", "Deal", "Tip"];
    const tag = allowedTags.includes(req.body?.tag) ? req.body.tag : "Tip";

    if (!sender) {
      return res.status(400).json({ ok: false, error: "sender is required" });
    }
    if (!text) {
      return res.status(400).json({ ok: false, error: "Message text is required" });
    }

    const store = loadStore();
    const group = store.groups.find((g) => g.id === groupId);
    if (!group) {
      return res.status(404).json({ ok: false, error: "Group not found" });
    }
    if (!group.members.includes(sender)) {
      return res.status(403).json({ ok: false, error: "Join the group first before posting" });
    }

    const newMsg = {
      id: "msg_" + crypto.randomBytes(4).toString("hex"),
      groupId,
      productId,
      sender,
      tag,
      text,
      createdAt: new Date().toISOString()
    };
    store.messages.push(newMsg);
    saveStore(store);

    broadcastRealTime("new_message", newMsg);

    res.status(201).json({ ok: true, message: newMsg, liveClients: sseClients.size });
  });

  app.post("/api/referral/create", (req, res) => {
    const userName = String(req.body?.userName || "").trim().slice(0, 50);
    const productId = String(req.body?.productId || "prod_1").trim().slice(0, 50);
    const price = Number(req.body?.price || 0);

    if (!userName) {
      return res.status(400).json({ ok: false, error: "userName is required" });
    }

    const code = "YAS30_" + crypto.randomBytes(3).toString("hex").toUpperCase();
    const commission30 = Number(((isNaN(price) ? 0 : price) * 0.3).toFixed(2));

    const store = loadStore();
    const record = {
      code,
      userName,
      productId,
      commissionRate: "30%",
      estimatedCommission: commission30,
      clicks: 0,
      createdAt: new Date().toISOString()
    };
    store.referrals.push(record);
    saveStore(store);

    res.status(201).json({
      ok: true,
      referral: record,
      shareUrl: `/?ref=${encodeURIComponent(code)}&prod=${encodeURIComponent(productId)}`
    });
  });

  app.get("/api/referral/click/:code", (req, res) => {
    const store = loadStore();
    const item = store.referrals.find((r) => r.code === req.params.code);
    if (!item) {
      return res.status(404).json({ ok: false, error: "Referral code not found" });
    }
    item.clicks += 1;
    item.lastClickedAt = new Date().toISOString();
    saveStore(store);
    res.json({ ok: true, code: item.code, clicks: item.clicks });
  });

  app.post("/api/paypal/payout-request", (req, res) => {
    const paypalEmail = String(req.body?.paypalEmail || "").trim();
    const amount = Number(req.body?.amount || 0);
    const userName = String(req.body?.userName || "").trim();

    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(paypalEmail);
    if (!emailValid) {
      return res.status(400).json({ ok: false, error: "Valid PayPal email is required" });
    }
    if (!userName || isNaN(amount) || amount <= 0) {
      return res.status(400).json({ ok: false, error: "Valid userName and positive amount required" });
    }

    const store = loadStore();
    const payout = {
      id: "po_" + crypto.randomBytes(4).toString("hex"),
      userName,
      paypalEmail,
      amount: Number(amount.toFixed(2)),
      status: "pending_review",
      createdAt: new Date().toISOString()
    };
    store.paypalPayouts.push(payout);
    saveStore(store);

    res.status(201).json({ ok: true, payout });
  });
}

module.exports = { registerChatRoutes };
