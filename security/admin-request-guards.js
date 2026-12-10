'use strict';

function createRateLimiter(options = {}) {
  const windowMs = Number.isInteger(options.windowMs) && options.windowMs > 0 ? options.windowMs : 60000;
  const max = Number.isInteger(options.max) && options.max > 0 ? options.max : 10;
  const maxKeys = Number.isInteger(options.maxKeys) && options.maxKeys > 0 ? options.maxKeys : 5000;
  const buckets = new Map();
  return function rateLimit(req, res, next) {
    const key = String(req.socket && req.socket.remoteAddress || 'unknown').slice(0, 128);
    const now = Date.now();
    for (const [ip, bucket] of buckets) if (!bucket || bucket.resetAt <= now) buckets.delete(ip);
    let bucket = buckets.get(key);
    if (!bucket) {
      if (buckets.size >= maxKeys) return res.status(503).json({ ok: false, code: 'RATE_LIMIT_CAPACITY' });
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }
    if (bucket.count >= max) {
      res.set('Retry-After', String(Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))));
      return res.status(429).json({ ok: false, code: 'RATE_LIMITED' });
    }
    bucket.count += 1;
    return next();
  };
}

function validateObjectBody(options = {}) {
  const allowed = new Set(Array.isArray(options.allowedFields) ? options.allowedFields : []);
  const required = Array.isArray(options.requiredFields) ? options.requiredFields : [];
  const maxLengths = options.maxFieldLengths && typeof options.maxFieldLengths === 'object' ? options.maxFieldLengths : {};
  return function validateBody(req, res, next) {
    const method = String(req.method || '').toUpperCase();
    if (method === 'GET' || method === 'HEAD') return next();
    const contentType = String(req.headers && req.headers['content-type'] || '').toLowerCase();
    if (contentType.split(';', 1)[0].trim() !== 'application/json') return res.status(415).json({ ok: false, code: 'JSON_REQUIRED' });
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body) || Object.getPrototypeOf(body) !== Object.prototype) {
      return res.status(400).json({ ok: false, code: 'INVALID_BODY' });
    }
    for (const key of Object.keys(body)) {
      if (!allowed.has(key)) return res.status(400).json({ ok: false, code: 'UNKNOWN_FIELD' });
      const value = body[key];
      if (typeof value !== 'string' && typeof value !== 'boolean' && typeof value !== 'number') return res.status(400).json({ ok: false, code: 'INVALID_FIELD_TYPE' });
      if (typeof value === 'string' && value.length > (maxLengths[key] || 512)) return res.status(400).json({ ok: false, code: 'FIELD_TOO_LONG' });
    }
    for (const key of required) if (!Object.prototype.hasOwnProperty.call(body, key) || body[key] === '') return res.status(400).json({ ok: false, code: 'REQUIRED_FIELD_MISSING' });
    return next();
  };
}
module.exports = { createRateLimiter, validateObjectBody };
