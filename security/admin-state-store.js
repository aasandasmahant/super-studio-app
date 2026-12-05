'use strict';
const fs = require('fs');
const path = require('path');
const storageDir = path.join(__dirname, '..', 'storage');
const dataFile = path.join(storageDir, 'admin-auth-state.json');
const tempFile = dataFile + '.tmp';
const defaults = { staff: [], sessions: [], loginLogs: [], pendingOtps: {}, attempts: {} };
function ensureStorage() {
  fs.mkdirSync(storageDir, { recursive: true, mode: 0o700 });
  try { fs.chmodSync(storageDir, 0o700); } catch (_) {}
}
function loadData() {
  ensureStorage();
  if (!fs.existsSync(dataFile)) return { ...defaults };
  try {
    const parsed = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Invalid admin state format');
    return { ...defaults, ...parsed };
  } catch (error) {
    throw new Error('Admin security state could not be loaded. Check storage/admin-auth-state.json: ' + error.message);
  }
}
let rootState = loadData();
let saveInProgress = false;
function saveData() {
  if (saveInProgress) return;
  saveInProgress = true;
  try {
    ensureStorage();
    const json = JSON.stringify(rootState, null, 2);
    fs.writeFileSync(tempFile, json, { mode: 0o600 });
    fs.chmodSync(tempFile, 0o600);
    fs.renameSync(tempFile, dataFile);
    try { fs.chmodSync(dataFile, 0o600); } catch (_) {}
  } finally {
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
