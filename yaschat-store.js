const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const MAX_MESSAGE_CHARS = 500;
const STORE_DIR = path.join(__dirname, "data");
const STORE_FILE = path.join(STORE_DIR, "yaschat-messages.json");

function ensureStore() {
  fs.mkdirSync(STORE_DIR, { recursive: true });
  if (!fs.existsSync(STORE_FILE)) {
    fs.writeFileSync(STORE_FILE, JSON.stringify({ messages: [] }, null, 2), "utf8");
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
  const payload = input && typeof input === "object" ? input : {};
  const rawText = String(payload.text || payload.message || "").trim();
  if (!rawText) {
    return { ok: false, error: "EMPTY_MESSAGE" };
  }
  if (rawText.length > MAX_MESSAGE_CHARS) {
    return { ok: false, error: "MESSAGE_TOO_LONG", maxChars: MAX_MESSAGE_CHARS };
  }

  const user = escapeSafeText(payload.user || payload.sender || "Guest").slice(0, 40) || "Guest";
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
  try {
    const data = JSON.parse(fs.readFileSync(STORE_FILE, "utf8"));
    return Array.isArray(data.messages) ? data.messages : [];
  } catch {
    return [];
  }
}

function saveMessages(messages) {
  ensureStore();
  const safeList = Array.isArray(messages) ? messages.slice(-1000) : [];
  fs.writeFileSync(STORE_FILE, JSON.stringify({ messages: safeList }, null, 2), "utf8");
  return safeList;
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
