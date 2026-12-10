'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const storageDir = path.join(__dirname, '..', 'storage');
const dataFile = path.join(storageDir, 'admin-auth-state.json');
const defaults = { staff: [], sessions: [], loginLogs: [], pendingOtps: {}, attempts: {} };

function ensureStorage() {
  fs.mkdirSync(storageDir, { recursive: true, mode: 0o700 });
  try { fs.chmodSync(storageDir, 0o700); } catch (_) {}
}

function fingerprint(contents) {
  return crypto.createHash('sha256').update(contents).digest('hex');
}

function readDiskState() {
  if (!fs.existsSync(dataFile)) return { contents: null, state: null };
  const contents = fs.readFileSync(dataFile, 'utf8');
  let parsed;
  try {
    parsed = JSON.parse(contents);
  } catch (_) {
    throw new Error('ADMIN_STATE_CORRUPT: storage/admin-auth-state.json is not valid JSON.');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('ADMIN_STATE_INVALID: expected a JSON object.');
  }
  if (parsed.staff !== undefined && !Array.isArray(parsed.staff)) {
    throw new Error('ADMIN_STATE_INVALID: staff must be an array.');
  }
  if (parsed.sessions !== undefined && !Array.isArray(parsed.sessions)) {
    throw new Error('ADMIN_STATE_INVALID: sessions must be an array.');
  }
  if (parsed.loginLogs !== undefined && !Array.isArray(parsed.loginLogs)) {
    throw new Error('ADMIN_STATE_INVALID: loginLogs must be an array.');
  }
  if (parsed.pendingOtps !== undefined && (!parsed.pendingOtps || typeof parsed.pendingOtps !== 'object' || Array.isArray(parsed.pendingOtps))) {
    throw new Error('ADMIN_STATE_INVALID: pendingOtps must be an object.');
  }
  if (parsed.attempts !== undefined && (!parsed.attempts || typeof parsed.attempts !== 'object' || Array.isArray(parsed.attempts))) {
    throw new Error('ADMIN_STATE_INVALID: attempts must be an object.');
  }
  return { contents, state: { ...defaults, ...parsed } };
}

function loadData() {
  ensureStorage();
  const disk = readDiskState();
  lastPersistedFingerprint = disk.contents === null ? null : fingerprint(disk.contents);
  return disk.state || { ...defaults };
}

let lastPersistedFingerprint = null;
let rootState = loadData();
let saveInProgress = false;

function saveData() {
  if (saveInProgress) return;
  saveInProgress = true;
  let tempFile = null;
  let lockFd;
  const lockFile = path.join(storageDir, 'admin-auth-state.write.lock');
  try {
    ensureStorage();
    try {
      lockFd = fs.openSync(lockFile, 'wx', 0o600);
    } catch (error) {
      if (error && error.code === 'EEXIST') {
        throw new Error('ADMIN_STATE_WRITE_LOCKED: another process is writing admin state. Retry after it completes.');
      }
      throw error;
    }

    // Fail closed instead of silently overwriting updates made by another process.
    const currentContents = fs.existsSync(dataFile) ? fs.readFileSync(dataFile, 'utf8') : null;
    const currentFingerprint = currentContents === null ? null : fingerprint(currentContents);
    if (currentFingerprint !== lastPersistedFingerprint) {
      throw new Error('ADMIN_STATE_CONCURRENT_MODIFICATION: this process has stale admin state; restart it before retrying.');
    }

    const json = JSON.stringify(rootState, null, 2);
    tempFile = path.join(storageDir, 'admin-auth-state.' + process.pid + '.' + crypto.randomBytes(8).toString('hex') + '.tmp');
    const fd = fs.openSync(tempFile, 'wx', 0o600);
    try {
      fs.writeFileSync(fd, json, 'utf8');
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
    fs.renameSync(tempFile, dataFile);
    tempFile = null;
    try {
      fs.chmodSync(dataFile, 0o600);
      const dirFd = fs.openSync(storageDir, 'r');
      try { fs.fsyncSync(dirFd); } finally { fs.closeSync(dirFd); }
    } catch (_) {
      // Directory fsync/chmod support varies by platform; the atomic rename remains in place.
    }
    lastPersistedFingerprint = fingerprint(json);
  } finally {
    if (tempFile) {
      try { fs.unlinkSync(tempFile); } catch (_) {}
    }
    if (lockFd !== undefined) {
      try { fs.closeSync(lockFd); } catch (_) {}
      try { fs.unlinkSync(lockFile); } catch (_) {}
    }
    saveInProgress = false;
  }
}

const proxyCache = new WeakMap();
function makePersistentProxy(target) {
  if (!target || typeof target !== 'object') return target;
  if (proxyCache.has(target)) return proxyCache.get(target);
  const proxy = new Proxy(target, {
    get(obj, property, receiver) { return makePersistentProxy(Reflect.get(obj, property, receiver)); },
    set(obj, property, value) { const r = Reflect.set(obj, property, value, obj); saveData(); return r; },
    deleteProperty(obj, property) { const r = Reflect.deleteProperty(obj, property); saveData(); return r; },
    defineProperty(obj, property, descriptor) { const r = Reflect.defineProperty(obj, property, descriptor); saveData(); return r; }
  });
  proxyCache.set(target, proxy);
  return proxy;
}

function loadAdminState() { return makePersistentProxy(rootState); }
module.exports = { loadAdminState, saveData };
