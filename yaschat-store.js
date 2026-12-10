const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const MAX_MESSAGE_CHARS = 500;
const STORE_DIR = path.join(__dirname, "data");
const STORE_FILE = path.join(STORE_DIR, "yaschat-messages.json");
const STORE_LOCK_FILE = path.join(STORE_DIR, ".yaschat-messages.lock");
const STORE_LOCK_STALE_MS = 30000;

function storeError() {
  const error = new Error("CHAT_STORE_UNAVAILABLE");
  error.code = "CHAT_STORE_UNAVAILABLE";
  return error;
}

function isSafeDirectoryStat(stats) {
  return Boolean(stats && stats.isDirectory() && !stats.isSymbolicLink());
}

function isSafeRegularFileStat(stats) {
  return Boolean(stats && stats.isFile() && !stats.isSymbolicLink());
}

function ensureStore() {
  fs.mkdirSync(STORE_DIR, { recursive: true, mode: 0o700 });
  let dirStat;
  try { dirStat = fs.lstatSync(STORE_DIR); } catch { throw storeError(); }
  if (!isSafeDirectoryStat(dirStat)) throw storeError();
  try { fs.chmodSync(STORE_DIR, 0o700); } catch { throw storeError(); }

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
    let fileStat;
    try { fileStat = fs.lstatSync(STORE_FILE); } catch { throw storeError(); }
    if (!isSafeRegularFileStat(fileStat)) throw storeError();
    try { fs.chmodSync(STORE_FILE, 0o600); } catch { throw storeError(); }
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
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "INVALID_MESSAGE_PAYLOAD" };
  }

  const payload = input;
  const allowedFields = new Set(["text", "message", "room"]);
  if (Object.keys(payload).some((key) => !allowedFields.has(key))) {
    return { ok: false, error: "UNSUPPORTED_MESSAGE_FIELD" };
  }
  if (Object.prototype.hasOwnProperty.call(payload, "text") &&
      Object.prototype.hasOwnProperty.call(payload, "message")) {
    return { ok: false, error: "AMBIGUOUS_MESSAGE_TEXT" };
  }

  const suppliedText = Object.prototype.hasOwnProperty.call(payload, "text")
    ? payload.text
    : payload.message;
  if (typeof suppliedText !== "string") {
    return { ok: false, error: "INVALID_MESSAGE_TEXT" };
  }
  const rawText = suppliedText.trim();
  if (!rawText) {
    return { ok: false, error: "EMPTY_MESSAGE" };
  }
  if (rawText.length > MAX_MESSAGE_CHARS) {
    return { ok: false, error: "MESSAGE_TOO_LONG", maxChars: MAX_MESSAGE_CHARS };
  }

  let room = "general";
  if (Object.prototype.hasOwnProperty.call(payload, "room")) {
    if (typeof payload.room !== "string" ||
        payload.room.length < 1 ||
        payload.room.length > 32 ||
        !/^[A-Za-z0-9_-]+$/.test(payload.room)) {
      return { ok: false, error: "INVALID_CHAT_ROOM" };
    }
    room = payload.room;
  }

  // Public chat has no authenticated principal yet. Never accept a caller-controlled identity.
  const user = "Guest";
  const text = escapeSafeText(rawText);
  const createdAtMs = Date.now();

  return {
    ok: true,
    message: {
      id: `${createdAtMs}_${crypto.randomBytes(3).toString("hex")}`,
      room,
      user,
      text,
      createdAt: new Date(createdAtMs).toISOString()
    }
  };
}

function isValidStoredMessage(message) {
  if (!message || typeof message !== "object" || Array.isArray(message)) return false;
  const allowed = new Set(["id", "room", "user", "text", "createdAt"]);
  if (Object.keys(message).some((key) => !allowed.has(key))) return false;
  if (typeof message.id !== "string" ||
      message.id.length > 64 ||
      !/^\d{1,16}_[a-f0-9]{6,32}$/.test(message.id)) return false;
  if (typeof message.room !== "string" ||
      message.room.length < 1 ||
      message.room.length > 32 ||
      !/^[A-Za-z0-9_-]+$/.test(message.room)) return false;
  if (typeof message.user !== "string" ||
      message.user.length < 1 ||
      message.user.length > 64) return false;
  if (typeof message.text !== "string" ||
      message.text.length < 1 ||
      message.text.length > MAX_MESSAGE_CHARS * 6) return false;
  if (typeof message.createdAt !== "string" ||
      message.createdAt.length > 40) return false;
  const timestamp = Date.parse(message.createdAt);
  if (!Number.isFinite(timestamp)) return false;
  // Persist one canonical UTC representation to keep ordering and comparisons predictable.
  if (new Date(timestamp).toISOString() !== message.createdAt) return false;
  return true;
}

function isValidMessageList(messages) {
  if (!Array.isArray(messages) || messages.length > 1000) return false;
  const ids = new Set();
  for (const message of messages) {
    if (!isValidStoredMessage(message) || ids.has(message.id)) return false;
    ids.add(message.id);
  }
  return true;
}

function isStaleStoreLock(mtimeMs, now = Date.now()) {
  return Number.isFinite(mtimeMs) && now - mtimeMs > STORE_LOCK_STALE_MS;
}

function isValidLockRecord(lockData, token) {
  return Boolean(lockData &&
    typeof lockData === "object" &&
    !Array.isArray(lockData) &&
    lockData.token === token &&
    /^[a-f0-9]{32}$/.test(lockData.token) &&
    Number.isSafeInteger(lockData.pid) &&
    lockData.pid > 0 &&
    Number.isSafeInteger(lockData.createdAt) &&
    lockData.createdAt > 0);
}

function ownsStoreLock(lockFd, token) {
  try {
    const fdStat = fs.fstatSync(lockFd);
    const pathStat = fs.lstatSync(STORE_LOCK_FILE);
    if (!isSafeRegularFileStat(pathStat) ||
        fdStat.dev !== pathStat.dev ||
        fdStat.ino !== pathStat.ino ||
        fdStat.size > 1024) return false;
    const buffer = Buffer.alloc(fdStat.size);
    const bytesRead = fs.readSync(lockFd, buffer, 0, buffer.length, 0);
    if (bytesRead !== buffer.length) return false;
    const lockData = JSON.parse(buffer.toString("utf8"));
    return isValidLockRecord(lockData, token);
  } catch {
    return false;
  }
}

function appendMessage(message) {
  if (!isValidStoredMessage(message)) throw storeError();
  ensureStore();
  let lockFd;
  const lockToken = crypto.randomBytes(16).toString("hex");
  try {
    try {
      lockFd = fs.openSync(STORE_LOCK_FILE, "wx", 0o600);
    } catch (error) {
      if (!error || error.code !== "EEXIST") throw error;
      let lockStat;
      try { lockStat = fs.lstatSync(STORE_LOCK_FILE); } catch (statError) {
        if (statError && statError.code === "ENOENT") {
          lockFd = fs.openSync(STORE_LOCK_FILE, "wx", 0o600);
        } else {
          throw statError;
        }
      }
      if (lockFd === undefined) {
        if (!isSafeRegularFileStat(lockStat)) throw storeError();
        if (!isStaleStoreLock(lockStat.mtimeMs)) {
          const busy = new Error("CHAT_STORE_BUSY");
          busy.code = "CHAT_STORE_BUSY";
          throw busy;
        }
        try { fs.unlinkSync(STORE_LOCK_FILE); } catch {}
        lockFd = fs.openSync(STORE_LOCK_FILE, "wx", 0o600);
      }
    }
    fs.writeFileSync(lockFd, JSON.stringify({
      pid: process.pid,
      createdAt: Date.now(),
      token: lockToken
    }), "utf8");
    fs.fsyncSync(lockFd);
    if (!ownsStoreLock(lockFd, lockToken)) {
      const lost = new Error("CHAT_STORE_LOCK_LOST");
      lost.code = "CHAT_STORE_LOCK_LOST";
      throw lost;
    }
    const messages = loadMessages();
    messages.push(message);
    if (!ownsStoreLock(lockFd, lockToken)) {
      const lost = new Error("CHAT_STORE_LOCK_LOST");
      lost.code = "CHAT_STORE_LOCK_LOST";
      throw lost;
    }
    return saveMessages(messages);
  } catch (error) {
    if (error && (error.code === "CHAT_STORE_BUSY" || error.code === "CHAT_STORE_LOCK_LOST")) throw error;
    throw storeError();
  } finally {
    if (lockFd !== undefined) {
      const stillOwned = ownsStoreLock(lockFd, lockToken);
      try { fs.closeSync(lockFd); } catch {}
      if (stillOwned) {
        try { fs.unlinkSync(STORE_LOCK_FILE); } catch {}
      }
    }
  }
}

function loadMessages() {
  ensureStore();
  let data;
  try {
    data = JSON.parse(fs.readFileSync(STORE_FILE, "utf8"));
  } catch {
    throw storeError();
  }
  if (!data || typeof data !== "object" || Array.isArray(data) ||
      !isValidMessageList(data.messages)) {
    throw storeError();
  }
  return data.messages;
}

function saveMessages(messages) {
  ensureStore();
  if (!Array.isArray(messages)) throw storeError();
  const safeList = messages.slice(-1000);
  if (!isValidMessageList(safeList)) throw storeError();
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
  isValidStoredMessage,
  isValidMessageList,
  isStaleStoreLock,
  ownsStoreLock,
  isValidLockRecord,
  isSafeDirectoryStat,
  isSafeRegularFileStat,
  appendMessage,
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
