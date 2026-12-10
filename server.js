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

const MAX_REQUEST_BODY_BYTES = 64 * 1024;

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let receivedBytes = 0;
    let settled = false;

    function fail(code, message) {
      if (settled) return;
      settled = true;
      reject(Object.assign(new Error(message), { code }));
    }

    req.on("data", chunk => {
      if (settled) return;
      receivedBytes += chunk.length;
      if (receivedBytes > MAX_REQUEST_BODY_BYTES) {
        fail("BODY_TOO_LARGE", "Request body exceeds the 64 KiB limit.");
        req.resume();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (settled) return;
      if (receivedBytes === 0) {
        settled = true;
        return resolve({});
      }
      try {
        const parsed = JSON.parse(Buffer.concat(chunks, receivedBytes).toString("utf8"));
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          return fail("INVALID_JSON_BODY", "Request body must be a JSON object.");
        }
        settled = true;
        resolve(parsed);
      } catch (_) {
        fail("INVALID_JSON_BODY", "Request body must contain valid JSON.");
      }
    });
    req.on("error", error => {
      if (!settled) {
        settled = true;
        reject(error);
      }
    });
    req.on("aborted", () => fail("REQUEST_ABORTED", "Request was aborted."));
  });
}

function sendBodyError(res, error) {
  const tooLarge = error && error.code === "BODY_TOO_LARGE";
  const status = tooLarge ? 413 : 400;
  return sendJson(res, status, {
    ok: false,
    code: tooLarge ? "REQUEST_BODY_TOO_LARGE" : "INVALID_REQUEST_BODY",
    error: tooLarge ? "Request body exceeds the 64 KiB limit." : "A valid JSON object is required."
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
    let body;
    try { body = await readBody(req); } catch (error) { return sendBodyError(res, error); }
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
    let body;
    try { body = await readBody(req); } catch (error) { return sendBodyError(res, error); }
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
    res.writeHead(503, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    });
    return res.end(JSON.stringify({
      ok: false,
      code: "ADMIN_API_AUTH_NOT_READY",
      error: "Payouts are disabled until verified owner authentication, payment authorization, CSRF protection and audit logging are enabled."
    }));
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

// This entrypoint is a native Node.js HTTP server, not an Express app.
// Express routers in ./routes are intentionally not mounted here; keep privileged APIs unavailable.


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
