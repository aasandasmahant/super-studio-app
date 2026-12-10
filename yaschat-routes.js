const { allowMessageBurst } = require("./yaschat-live");
const {
  validateAndBuildMessage,
  loadMessages,
  saveMessages
} = require("./yaschat-store");

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store"
  });
  res.end(body);
}

const MAX_CHAT_BODY_BYTES = 16 * 1024;

function parseJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let settled = false;

    function fail(code) {
      if (settled) return;
      settled = true;
      reject(new Error(code));
    }

    const contentType = String((req.headers && req.headers["content-type"]) || "").toLowerCase();
    if (!contentType.startsWith("application/json")) {
      fail("UNSUPPORTED_MEDIA_TYPE");
      req.resume();
      return;
    }

    req.on("data", (chunk) => {
      if (settled) return;
      size += chunk.length;
      if (size > MAX_CHAT_BODY_BYTES) {
        fail("PAYLOAD_TOO_LARGE");
        req.resume();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (settled) return;
      if (size === 0) {
        settled = true;
        return resolve({});
      }
      try {
        const parsed = JSON.parse(Buffer.concat(chunks, size).toString("utf8"));
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          return fail("INVALID_JSON");
        }
        settled = true;
        resolve(parsed);
      } catch {
        fail("INVALID_JSON");
      }
    });
    req.on("error", (error) => {
      if (!settled) {
        settled = true;
        reject(error);
      }
    });
    req.on("aborted", () => fail("REQUEST_ABORTED"));
  });
}

async function handleChatApi(req, res) {
  const urlObj = new URL(req.url || "/", "http://127.0.0.1");
  const pathname = urlObj.pathname;

  if (pathname !== "/api/chat/messages") {
    return false;
  }

  if (req.method === "GET") {
    const room = String(urlObj.searchParams.get("room") || "general").trim().slice(0, 32) || "general";
    const limit = Math.min(Math.max(Number(urlObj.searchParams.get("limit")) || 50, 1), 200);
    try {
      const messages = loadMessages()
        .filter((m) => (m.room || "general") === room)
        .slice(-limit);

      sendJson(res, 200, {
        ok: true,
        room,
        count: messages.length,
        messages
      });
    } catch {
      sendJson(res, 503, { ok: false, error: "CHAT_STORE_UNAVAILABLE" });
    }
    return true;
  }

  if (req.method === "POST") {
    try {
      const body = await parseJsonBody(req);
      const built = validateAndBuildMessage(body);
      if (!built.ok) {
        const status = built.error === "MESSAGE_TOO_LONG" ? 400 : 400;
        sendJson(res, status, { ok: false, error: built.error, maxChars: built.maxChars });
        return true;
      }

      const existing = loadMessages();
      existing.push(built.message);
      const saved = saveMessages(existing);

      sendJson(res, 201, {
        ok: true,
        message: built.message,
        count: saved.length
      });
      return true;
    } catch (err) {
      const status = err && err.message === "PAYLOAD_TOO_LARGE" ? 413
        : err && err.message === "UNSUPPORTED_MEDIA_TYPE" ? 415
        : err && err.code === "CHAT_STORE_UNAVAILABLE" ? 503
        : 400;
      const errorCode = status === 503 ? "CHAT_STORE_UNAVAILABLE" : (err.message || "BAD_REQUEST");
      sendJson(res, status, { ok: false, error: errorCode });
      return true;
    }
  }

  sendJson(res, 405, { ok: false, error: "METHOD_NOT_ALLOWED" });
  return true;
}

module.exports = { handleChatApi };

/* YAS_RL_TOP_START */
const __origModuleExports = module.exports;
module.exports = function wrappedChatRoutes(req, res, ...rest) {
  try {
    const p = (req && req.url ? req.url : "/").split("?")[0];
    if (p === "/api/chat/messages" && req.method === "POST") {
      const ipKey = ((req.socket && req.socket.remoteAddress) || "local").toString().slice(0, 128);
      if (!allowMessageBurst(ipKey)) {
        if (!res.headersSent) {
          res.writeHead(429, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({ ok: false, error: "RATE_LIMITED" }));
        }
        return true;
      }
    }
  } catch {}
  if (typeof __origModuleExports === "function") return __origModuleExports(req, res, ...rest);
  if (__origModuleExports && typeof __origModuleExports.handleChatApi === "function") return __origModuleExports.handleChatApi(req, res, ...rest);
  return false;
};
if (__origModuleExports && typeof __origModuleExports === "object") {
  Object.assign(module.exports, __origModuleExports);
}
/* YAS_RL_TOP_END */
