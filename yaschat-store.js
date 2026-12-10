const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const MAX_MESSAGE_CHARS = 500;
const STORE_DIR = path.join(__dirname, "data");
const STORE_FILE = path.join(STORE_DIR, "yaschat-messages.json");

function storeError() {
  const error = new Error("CHAT_STORE_UNAVAILABLE");
  error.code = "CHAT_STORE_UNAVAILABLE";
  return error;
}

function ensureStore() {
  fs.mkdirSync(STORE_DIR, { recursive: true, mode: 0o700 });
  try {
    const fd = fs.openSync(STORE_FILE, "wx", 0o600);
    try {
      fs.writeFileSync(fd, JSON.stringify({ messages: [] }, null, 2), "utf8");
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
  } catch (error) {
    if (!error || error.code !== "EEXIST") throw storeError();
  }
}

function escapeSafeText(raw) {
  return String(raw || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .trim();
}

function validateAndBuildMessage(input) {
  const payload = input && typeof input === "object" && !Array.isArray(input) ? input : {};
  const rawText = String(payload.text || payload.message || "").trim();
  if (!rawText) {
    return { ok: false, error: "EMPTY_MESSAGE" };
  }
  if (rawText.length > MAX_MESSAGE_CHARS) {
    return { ok: false, error: "MESSAGE_TOO_LONG", maxChars: MAX_MESSAGE_CHARS };
  }

  // Authentication is not wired into this public chat endpoint yet. Never trust a client-supplied display name.
  const user = "Guest";
  const room = escapeSafeText(payload.room || "general").slice(0, 32) || "general";
  const text = escapeSafeText(rawText);

  return {
    ok: true,
    message: {
      id: `${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
      room,
      user,
      text,
      createdAt: new Date().toISOString()
    }
  };
}

function loadMessages() {
  ensureStore();
  let data;
  try {
    data = JSON.parse(fs.readFileSync(STORE_FILE, "utf8"));
  } catch {
    throw storeError();
  }
  if (!data || typeof data !== "object" || !Array.isArray(data.messages)) {
    throw storeError();
  }
  return data.messages;
}

function saveMessages(messages) {
  ensureStore();
  if (!Array.isArray(messages)) throw storeError();
  const safeList = messages.slice(-1000);
  const tempFile = path.join(
    STORE_DIR,
    `.yaschat-messages.${process.pid}.${crypto.randomBytes(8).toString("hex")}.tmp`
  );
  let fd;
  try {
    fd = fs.openSync(tempFile, "wx", 0o600);
    fs.writeFileSync(fd, JSON.stringify({ messages: safeList }, null, 2), "utf8");
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = undefined;
    fs.renameSync(tempFile, STORE_FILE);
    try {
      const dirFd = fs.openSync(STORE_DIR, "r");
      try { fs.fsyncSync(dirFd); } finally { fs.closeSync(dirFd); }
    } catch {
      // Directory fsync is not supported on every platform; atomic rename still applies.
    }
    return safeList;
  } catch {
    if (fd !== undefined) {
      try { fs.closeSync(fd); } catch {}
    }
    try { fs.unlinkSync(tempFile); } catch {}
    throw storeError();
  }
}

function getStorageStatus() {
  const mongoUri = (process.env.MONGODB_URI || process.env.MONGO_URL || "").trim();
  return {
    backend: mongoUri ? "mongo-env-detected-file-active" : "local-json-store",
    maxMessageChars: MAX_MESSAGE_CHARS
  };
}

module.exports = {
  validateAndBuildMessage,
  loadMessages,
  saveMessages,
  getStorageStatus
};

/* YAS_MONGO_AUTO_HOOK_START */
let __yasMongoClient = null;
async function initMongoIfConfigured() {
  const uri = (process.env.MONGODB_URI || "").trim();
  if (!uri || __yasMongoClient) return __yasMongoClient;
  try {
    const { MongoClient } = require("mongodb");
    const client = new MongoClient(uri, { serverSelectionTimeoutMS: 4000 });
    await client.connect();
    __yasMongoClient = client;
    console.log("YAS_MONGO_CONNECTED");
    return __yasMongoClient;
  } catch (err) {
    console.warn("YAS_MONGO_FALLBACK_JSON:", err && err.message ? err.message : err);
    return null;
  }
}
initMongoIfConfigured().catch(() => {});
/* YAS_MONGO_AUTO_HOOK_END */
