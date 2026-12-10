const { loadMessages, saveMessages } = require("./yaschat-store");

const WINDOW_MS = 4000;
const MAX_BURST = 5;
const buckets = new Map();
const clients = new Set();
const clientPings = new Map();

// Bound concurrent public SSE clients so open connections cannot grow without limit.
const MAX_LIVE_CLIENTS = 100;
const KEEPALIVE_MS = 20000;
const MAX_TRACKED_CLIENTS = 10000;
let limiterCalls = 0;

function removeLiveClient(res) {
  const ping = clientPings.get(res);
  if (ping) clearInterval(ping);
  clientPings.delete(res);
  clients.delete(res);
}

function allowMessageBurst(key) {
  const now = Date.now();
  const safeKey = String(key || "local").slice(0, 128);
  let list = (buckets.get(safeKey) || []).filter((t) => now - t < WINDOW_MS);

  if (++limiterCalls % 256 === 0) {
    for (const [clientKey, timestamps] of buckets) {
      if (!timestamps.some((t) => now - t < WINDOW_MS)) buckets.delete(clientKey);
    }
  }

  if (!buckets.has(safeKey) && buckets.size >= MAX_TRACKED_CLIENTS) return false;
  if (list.length >= MAX_BURST) {
    buckets.set(safeKey, list);
    return false;
  }
  list.push(now);
  buckets.set(safeKey, list);
  return true;
}

const MAX_SSE_EVENT_NAME_CHARS = 64;
const MAX_SSE_FRAME_BYTES = 16 * 1024;

function buildLiveEventFrame(eventName, data) {
  if (typeof eventName !== "string" ||
      eventName.length < 1 ||
      eventName.length > MAX_SSE_EVENT_NAME_CHARS ||
      !/^[A-Za-z0-9_-]+$/.test(eventName)) {
    return null;
  }

  let serialized;
  try {
    serialized = JSON.stringify(data);
  } catch {
    return null;
  }
  if (typeof serialized !== "string") return null;

  const frame = `event: ${eventName}\ndata: ${serialized}\n\n`;
  if (Buffer.byteLength(frame, "utf8") > MAX_SSE_FRAME_BYTES) return null;
  return frame;
}

function pushLiveEvent(eventName, data) {
  const frame = buildLiveEventFrame(eventName, data);
  if (!frame) return false;

  for (const res of clients) {
    try {
      // A false return means the writable buffer is full; disconnect rather than
      // allowing a slow reader to accumulate an unbounded response buffer.
      if (!res.write(frame)) {
        removeLiveClient(res);
        res.end();
      }
    } catch {
      removeLiveClient(res);
      try { res.end(); } catch {}
    }
  }
  return true;
}

function sendJson(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store"
  });
  res.end(body);
}

function handleChatLive(req, res) {
  const urlObj = new URL(req.url || "/", "http://127.0.0.1");
  const pathname = urlObj.pathname;

  if (pathname === "/api/chat/stream" && req.method === "GET") {
    if (clients.size >= MAX_LIVE_CLIENTS) {
      sendJson(res, 503, { ok: false, error: "CHAT_STREAM_CAPACITY", retryAfterSeconds: 20 });
      return true;
    }

    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "Connection": "keep-alive",
      "X-Accel-Buffering": "no"
    });

    clients.add(res);
    res.on("close", () => removeLiveClient(res));
    res.on("error", () => removeLiveClient(res));

    try {
      if (!res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`)) {
        removeLiveClient(res);
        res.end();
        return true;
      }
    } catch {
      removeLiveClient(res);
      try { res.end(); } catch {}
      return true;
    }

    const ping = setInterval(() => {
      try {
        if (!res.write(": keepalive\n\n")) {
          removeLiveClient(res);
          res.end();
        }
      } catch {
        removeLiveClient(res);
        try { res.end(); } catch {}
      }
    }, KEEPALIVE_MS);
    clientPings.set(res, ping);
    return true;
  }

  if (pathname.startsWith("/api/chat/messages/") && req.method === "DELETE") {
    // No authenticated message-owner identity exists yet; public deletion must fail closed.
    sendJson(res, 503, { ok: false, error: "MESSAGE_DELETE_AUTH_NOT_READY" });
    return true;
  }

  return false;
}

module.exports = {
  allowMessageBurst,
  pushLiveEvent,
  buildLiveEventFrame,
  handleChatLive,
  MAX_LIVE_CLIENTS
};
