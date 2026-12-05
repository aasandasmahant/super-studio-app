const crypto = require('node:crypto');

function createSessionToken(adminId = 'admin', ttlSeconds = 3600) {
  const payload = Buffer.from(
    JSON.stringify({
      sub: String(adminId),
      exp: Math.floor(Date.now() / 1000) + Number(ttlSeconds),
    })
  ).toString('base64url');
  const secret = process.env.ADMIN_SESSION_SECRET || 'yaschat-dev-secret';
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token) {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const secret = process.env.ADMIN_SESSION_SECRET || 'yaschat-dev-secret';
  const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  if (sig !== expectedSig) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.exp || data.exp < Math.floor(Date.now() / 1000)) return null;
    return data;
  } catch {
    return null;
  }
}

module.exports = { createSessionToken, verifySessionToken };
