const { loadMessages, saveMessages } = require("./yaschat-store");

const WINDOW_MS = 4000;
const MAX_BURST = 5;
const buckets = new Map();
const clients = new Set();

function allowMessageBurst(key) {
  const now = Date.now();
  const list = (buckets.get(key) || []).filter((t) => now - t < WINDOW_MS);
  if (list.length >= MAX_BURST) {
    buckets.set(key, list);
    return false;
  }
  list.push(now);
  buckets.set(key, list);
  if (buckets.size > 10000) {
    for (const [bucketKey, timestamps] of buckets) {
      const active = timestamps.filter(timestamp => now - timestamp < WINDOW_MS);
      if (active.length) buckets.set(bucketKey, active);
      else buckets.delete(bucketKey);
    }
    while (buckets.size > 10000) buckets.delete(buckets.keys().next().value);
  }
  return true;
}

function pushLiveEvent(eventName, data) {
  const frame = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of clients) {
    try {
      res.write(frame);
    } catch {
      clients.delete(res);
    }
  }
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
    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "Connection": "keep-alive"
    });
    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);
    clients.add(res);
    const ping = setInterval(() => {
      try {
        res.write(": keepalive\n\n");
      } catch {
        clearInterval(ping);
        clients.delete(res);
      }
    }, 20000);
    req.on("close", () => {
      clearInterval(ping);
      clients.delete(res);
    });
    return true;
  }

  if (pathname.startsWith("/api/chat/messages/") && req.method === "DELETE") {
    const id = decodeURIComponent(pathname.replace("/api/chat/messages/", "")).trim();
    if (!id) {
      sendJson(res, 400, { ok: false, error: "MISSING_ID" });
      return true;
    }
    const list = loadMessages();
    const next = list.filter((m) => m.id !== id);
    if (next.length === list.length) {
      sendJson(res, 404, { ok: false, error: "NOT_FOUND" });
      return true;
    }
    saveMessages(next);
    pushLiveEvent("deleted", { id });
    sendJson(res, 200, { ok: true, deletedId: id, count: next.length });
    return true;
  }

  return false;
}

module.exports = {
  allowMessageBurst,
  pushLiveEvent,
  handleChatLive
};
