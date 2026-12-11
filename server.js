const { registerChatRoutes } = require("./chat-module");
const http = require("http");
const fs = require("fs");
const path = require("path");
const { formatUptime } = require("./status-helper");
const {
  MAX_BOOKMARKS, normalizeRoom, normalizeMessage, sanitizePublicState,
  appendBoundedMessage, toClientState, escapeHtml
} = require("./security/public-state-limits");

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
    return sanitizePublicState(parsed, DEFAULT_STORE, PRODUCTS.map(product => product.id));
  } catch {
    return sanitizePublicState(DEFAULT_STORE, DEFAULT_STORE, PRODUCTS.map(product => product.id));
  }
}

function writeStore(nextState) {
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  const safeState = sanitizePublicState(nextState, DEFAULT_STORE, PRODUCTS.map(product => product.id));
  fs.writeFileSync(storeFile, JSON.stringify(safeState, null, 2), "utf8");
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

const MAX_REQUEST_BODY_BYTES = 16 * 1024;

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    let tooLarge = false;
    req.on("data", chunk => {
      if (tooLarge) return;
      if (Buffer.byteLength(raw) + chunk.length > MAX_REQUEST_BODY_BYTES) {
        tooLarge = true;
        raw = "";
        return;
      }
      raw += chunk.toString("utf8");
    });
    req.on("end", () => {
      if (tooLarge) return resolve({ __bodyError: { status: 413, code: "BODY_TOO_LARGE" } });
      if (!raw) return resolve({});
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          return resolve({ __bodyError: { status: 400, code: "INVALID_JSON_OBJECT" } });
        }
        resolve(parsed);
      } catch {
        resolve({ __bodyError: { status: 400, code: "INVALID_JSON" } });
      }
    });
    req.on("error", reject);
  });
}

function rejectInvalidBody(res, body) {
  if (!body || !body.__bodyError) return false;
  res.setHeader("Cache-Control", "no-store");
  sendJson(res, body.__bodyError.status, { ok: false, code: body.__bodyError.code });
  return true;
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
    res.setHeader("Cache-Control", "no-store");
    return sendJson(res, 200, { ok: true, state: toClientState(readStore()) });
  }

  if (cleanUrl === "/api/bookmarks/toggle" && req.method === "POST") {
    const body = await readBody(req);
    if (rejectInvalidBody(res, body)) return;
    const id = typeof body.id === "string" ? body.id.trim() : "";
    const allowedProductIds = new Set(PRODUCTS.map(product => product.id));
    if (!allowedProductIds.has(id)) {
      return sendJson(res, 400, { ok: false, code: "INVALID_PRODUCT_ID" });
    }
    const st = readStore();
    if (st.bookmarks.includes(id)) {
      st.bookmarks = st.bookmarks.filter(x => x !== id);
    } else {
      if (st.bookmarks.length >= MAX_BOOKMARKS) {
        return sendJson(res, 409, { ok: false, code: "BOOKMARK_LIMIT_REACHED" });
      }
      st.bookmarks.push(id);
    }
    writeStore(st);
    return sendJson(res, 200, { ok: true, bookmarks: st.bookmarks });
  }

  if (cleanUrl === "/api/chat/message" && req.method === "POST") {
    const body = await readBody(req);
    if (rejectInvalidBody(res, body)) return;
    const room = normalizeRoom(body.room);
    const text = normalizeMessage(body.text);
    if (!room) return sendJson(res, 400, { ok: false, code: "INVALID_CHAT_ROOM" });
    if (!text) return sendJson(res, 400, { ok: false, code: "INVALID_CHAT_MESSAGE" });
    const st = readStore();
    st.room = room;
    appendBoundedMessage(st, room, text);
    writeStore(st);
    res.setHeader("Cache-Control", "no-store");
    return sendJson(res, 200, {
      ok: true,
      room: st.room,
      messages: st.messages[room].map(escapeHtml)
    });
  }

  // SECURITY HOLD: payout requests must not be accepted until the caller is
  // authenticated, the balance is server-verified, and an audited PayPal
  // payout adapter is configured. Never trust client-supplied payout details.
  if (cleanUrl === "/api/paypal/payout" && req.method === "POST") {
    res.setHeader("Cache-Control", "no-store");
    return sendJson(res, 503, {
      ok: false,
      code: "PAYOUT_NOT_CONFIGURED",
      error: "PayPal payouts are temporarily unavailable until secure authentication, server-side balance verification, and provider integration are complete."
    });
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

if (typeof app !== "undefined") registerChatRoutes(app);


/* YAS_CHAT_CRASH_GUARD_START */
process.on("uncaughtException", (err) => { console.error("UNCAUGHT:", err && err.message ? err.message : err); });
process.on("unhandledRejection", (r) => { console.error("UNHANDLED:", r); });
/* YAS_CHAT_CRASH_GUARD_END */
/* YAS_CHAT_STEP3_HOOK_START */
const { handleChatApi } = require("./yaschat-routes");
if (typeof server !== "undefined" && server && typeof server.listeners === "function") {
  const prevReq = server.listeners("request").slice();
  server.removeAllListeners("request");
  server.on("request", async (req, res) => {
    try {
      if (await handleChatApi(req, res)) return;
    } catch (err) {
      if (res.headersSent === false) {
        res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: false, error: "CHAT_ROUTE_ERROR" }));
      }
      return;
    }
    for (const fn of prevReq) { await fn.call(server, req, res); }
  });
}
/* YAS_CHAT_STEP3_HOOK_END */

/* YAS_CHAT_STEP4_HOOK_START */
const { handleChatLive } = require("./yaschat-live");
if (typeof server !== "undefined" && server && typeof server.listeners === "function") {
  const prevReq4 = server.listeners("request").slice();
  server.removeAllListeners("request");
  server.on("request", async (req, res) => {
    try {
      if (handleChatLive(req, res)) return;
    } catch (err) {
      if (res.headersSent === false) {
        res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: false, error: "CHAT_LIVE_ERROR" }));
      }
      return;
    }
    for (const fn of prevReq4) { await fn.call(server, req, res); }
  });
}
/* YAS_CHAT_STEP4_HOOK_END */

/* YAS_CHAT_STEP5_HOOK_START */
const { handleChatUi } = require("./yaschat-ui");
if (typeof server !== "undefined" && server && typeof server.listeners === "function") {
  const prevReq5 = server.listeners("request").slice();
  server.removeAllListeners("request");
  server.on("request", async (req, res) => {
    try {
      if (handleChatUi(req, res)) return;
    } catch (err) {
      if (res.headersSent === false) {
        res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("CHAT_UI_ERROR");
      }
      return;
    }
    for (const fn of prevReq5) { await fn.call(server, req, res); }
  });
}
/* YAS_CHAT_STEP5_HOOK_END */

/* YAS_ENFORCE_429_START */
const { allowMessageBurst: __yasAllowBurst } = require("./yaschat-live");
if (typeof server !== "undefined" && server && typeof server.listeners === "function") {
  const __prevReq429 = server.listeners("request").slice();
  server.removeAllListeners("request");
  server.on("request", async (req, res) => {
    try {
      const __p = (req && req.url ? req.url : "/").split("?")[0];
      if (__p === "/api/chat/messages" && req.method === "POST") {
        const __ip = ((req.headers && req.headers["x-forwarded-for"]) || (req.socket && req.socket.remoteAddress) || "local").toString().split(",")[0].trim();
        if (!__yasAllowBurst(__ip)) {
          if (!res.headersSent) {
            res.writeHead(429, { "Content-Type": "application/json; charset=utf-8" });
            res.end(JSON.stringify({ ok: false, error: "RATE_LIMITED" }));
          }
          return;
        }
      }
    } catch {}
    for (const __fn of __prevReq429) { await __fn.call(server, req, res); }
  });
}
/* YAS_ENFORCE_429_END */
