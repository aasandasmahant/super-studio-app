const { allowMessageBurst } = require("./yaschat-live");
const {
  validateAndBuildMessage,
  loadMessages,
  appendMessage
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

const DEFAULT_HISTORY_LIMIT = 50;
const MAX_HISTORY_LIMIT = 100;

function validateHistoryQuery(searchParams) {
  const allowed = new Set(["room", "limit", "before"]);
  for (const key of searchParams.keys()) {
    if (!allowed.has(key)) return { ok: false, error: "UNKNOWN_CHAT_QUERY_PARAMETER" };
    if (searchParams.getAll(key).length !== 1) {
      return { ok: false, error: "DUPLICATE_CHAT_QUERY_PARAMETER" };
    }
  }

  const room = searchParams.get("room") || "general";
  if (!/^[A-Za-z0-9_-]{1,32}$/.test(room)) {
    return { ok: false, error: "INVALID_CHAT_ROOM" };
  }

  const rawLimit = searchParams.get("limit");
  const parsedLimit = rawLimit === null ? DEFAULT_HISTORY_LIMIT : Number(rawLimit);
  if (!Number.isInteger(parsedLimit) || parsedLimit < 1) {
    return { ok: false, error: "INVALID_CHAT_LIMIT" };
  }

  const before = searchParams.get("before");
  if (before !== null && (before.length > 64 || !/^[0-9]{1,16}_[a-f0-9]{6,32}$/.test(before))) {
    return { ok: false, error: "INVALID_CHAT_CURSOR" };
  }

  return {
    ok: true,
    room,
    limit: Math.min(parsedLimit, MAX_HISTORY_LIMIT),
    before
  };
}

function paginateChatMessages(allMessages, room, limit, before) {
  const roomMessages = allMessages.filter((message) => message.room === room);
  let end = roomMessages.length;
  if (before) {
    const cursorIndex = roomMessages.findIndex((message) => message.id === before);
    if (cursorIndex < 0) return { ok: false, error: "INVALID_CHAT_CURSOR" };
    end = cursorIndex;
  }
  const start = Math.max(0, end - limit);
  const messages = roomMessages.slice(start, end);
  return {
    ok: true,
    messages,
    count: messages.length,
    hasMore: start > 0,
    nextCursor: start > 0 && messages.length ? messages[0].id : null
  };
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
    const query = validateHistoryQuery(urlObj.searchParams);
    if (!query.ok) {
      sendJson(res, 400, { ok: false, error: query.error });
      return true;
    }
    const { room: roomValue, limit, before } = query;
    try {
      const page = paginateChatMessages(loadMessages(), roomValue, limit, before);
      if (!page.ok) {
        sendJson(res, 400, { ok: false, error: page.error });
        return true;
      }
      sendJson(res, 200, {
        ok: true,
        room: roomValue,
        count: page.count,
        limit,
        hasMore: page.hasMore,
        nextCursor: page.nextCursor,
        messages: page.messages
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

      const saved = appendMessage(built.message);

      sendJson(res, 201, {
        ok: true,
        message: built.message,
        count: saved.length
      });
      return true;
    } catch (err) {
      const status = err && err.message === "PAYLOAD_TOO_LARGE" ? 413
        : err && err.message === "UNSUPPORTED_MEDIA_TYPE" ? 415
        : err && (err.code === "CHAT_STORE_UNAVAILABLE" || err.code === "CHAT_STORE_BUSY" || err.code === "CHAT_STORE_LOCK_LOST") ? 503
        : 400;
      const errorCode = err && err.code === "CHAT_STORE_BUSY" ? "CHAT_STORE_BUSY"
        : err && err.code === "CHAT_STORE_LOCK_LOST" ? "CHAT_STORE_LOCK_LOST"
        : status === 503 ? "CHAT_STORE_UNAVAILABLE" : (err.message || "BAD_REQUEST");
      sendJson(res, status, { ok: false, error: errorCode });
      return true;
    }
  }

  sendJson(res, 405, { ok: false, error: "METHOD_NOT_ALLOWED" });
  return true;
}

module.exports = { handleChatApi, paginateChatMessages, validateHistoryQuery, DEFAULT_HISTORY_LIMIT, MAX_HISTORY_LIMIT };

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
