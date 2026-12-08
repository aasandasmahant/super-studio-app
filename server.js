const http = require("http");
const fs = require("fs");
const path = require("path");
const { formatUptime } = require("./status-helper");

const PORT = process.env.PORT || 3000;
const pubDir = path.join(__dirname, "public");
const dataDir = path.join(__dirname, ".data");
const storeFile = path.join(dataDir, "yas_server_state.json");

let monetizationEngine = null;
try {
  monetizationEngine = require("./modules/monetization-engine");
} catch (e) {
  console.log("Monetization module note:", e.message);
}

const PRODUCTS = [
  { id: "p1", title: "Smart Audio & Daily Picks", price: 1299, tag: "Trending • Verified Listing • Low Price", preview: "Featured Product Preview" },
  { id: "p2", title: "Top Rated Gear", price: 2199, tag: "Recommended • Best Value • Medium Price", preview: "Recommended Item Preview" },
  { id: "p3", title: "Creator Studio Pro Kit", price: 3499, tag: "Featured • High Value • High Price", preview: "Creator Pro Preview" },
  { id: "p4", title: "Wireless Mic & Stand Pack", price: 1099, tag: "Trending • Low Price", preview: "Audio Gear Preview" },
  { id: "p5", title: "Desk Ring Light & Tripod", price: 1899, tag: "Popular • Medium Price", preview: "Studio Light Preview" },
  { id: "p6", title: "4K Capture & Editing Bundle", price: 4299, tag: "Pro Pick • High Price", preview: "Pro Bundle Preview" }
];

const DEFAULT_STORE = {
  bookmarks: [],
  room: "General Community",
  messages: {
    "General Community": ["<strong>YAS Bot:</strong> Welcome to General Community."],
    "Deals & Referrals": ["<strong>YAS Bot:</strong> Share referral links for 30% commission on confirmed purchases."],
    "Creator Support": ["<strong>YAS Bot:</strong> Support & ticket room ready."]
  }
};

function readStore() {
  try {
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
    if (!fs.existsSync(storeFile)) {
      fs.writeFileSync(storeFile, JSON.stringify(DEFAULT_STORE, null, 2), "utf8");
      return JSON.parse(JSON.stringify(DEFAULT_STORE));
    }
    const parsed = JSON.parse(fs.readFileSync(storeFile, "utf8"));
    return {
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
      room: parsed.room || "General Community",
      messages: parsed.messages && typeof parsed.messages === "object" ? parsed.messages : DEFAULT_STORE.messages
    };
  } catch {
    return JSON.parse(JSON.stringify(DEFAULT_STORE));
  }
}

function writeStore(nextState) {
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(storeFile, JSON.stringify(nextState, null, 2), "utf8");
}

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon"
};

function sendJson(res, code, payload) {
  res.writeHead(code, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", chunk => (raw += chunk));
    req.on("end", () => {
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch { resolve({ raw }); }
    });
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  const cleanUrl = (req.url || "/").split("?")[0];

  if (cleanUrl === "/health" || cleanUrl === "/api/health") {
    return sendJson(res, 200, {
      ok: true,
      uptime: formatUptime ? formatUptime(process.uptime()) : Math.floor(process.uptime()),
      modules: { monetization: Boolean(monetizationEngine) }
    });
  }

  if (cleanUrl === "/api/monetization/status") {
    return sendJson(res, 200, {
      ok: true,
      loaded: Boolean(monetizationEngine),
      methods: monetizationEngine ? Object.keys(monetizationEngine) : []
    });
  }

  if (cleanUrl === "/api/products" && req.method === "GET") {
    return sendJson(res, 200, { ok: true, adInterval: 5, products: PRODUCTS });
  }

  if (cleanUrl === "/api/state" && req.method === "GET") {
    return sendJson(res, 200, { ok: true, state: readStore() });
  }

  if (cleanUrl === "/api/bookmarks/toggle" && req.method === "POST") {
    const body = await readBody(req);
    const id = String(body.id || "").trim();
    const st = readStore();
    if (id) {
      if (st.bookmarks.includes(id)) st.bookmarks = st.bookmarks.filter(x => x !== id);
      else st.bookmarks.push(id);
      writeStore(st);
    }
    return sendJson(res, 200, { ok: true, bookmarks: st.bookmarks });
  }

  if (cleanUrl === "/api/chat/message" && req.method === "POST") {
    const body = await readBody(req);
    const room = String(body.room || "General Community");
    const text = String(body.text || "").trim();
    const st = readStore();
    st.room = room;
    st.messages[room] = Array.isArray(st.messages[room]) ? st.messages[room] : [];
    if (text) {
      const safe = text.replace(/</g, "&lt;").replace(/>/g, "&gt;");
      st.messages[room].push("<strong>You:</strong> " + safe);
      writeStore(st);
    }
    return sendJson(res, 200, { ok: true, room: st.room, messages: st.messages[room] });
  }

  if (cleanUrl === "/api/paypal/payout" && req.method === "POST") {
    const body = await readBody(req);
    if (monetizationEngine && typeof monetizationEngine.requestPayPalPayout === "function") {
      try {
        const result = await monetizationEngine.requestPayPalPayout(body);
        return sendJson(res, 200, { ok: true, result });
      } catch (err) {
        return sendJson(res, 400, { ok: false, error: err.message });
      }
    }
    return sendJson(res, 501, { ok: false, error: "requestPayPalPayout not available" });
  }

  const relPath = cleanUrl === "/" ? "index.html" : cleanUrl.replace(/^\/+/, "");
  const filePath = path.resolve(pubDir, relPath);

  if (!filePath.startsWith(pubDir + path.sep) && filePath !== path.join(pubDir, "index.html")) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("Forbidden");
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("Not Found");
    }
    const ext = path.extname(filePath).toLowerCase();
    const type = mimeTypes[ext] || "application/octet-stream";
    res.writeHead(200, { "Content-Type": type });
    res.end(data);
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log("Running on http://0.0.0.0:" + PORT);
});
