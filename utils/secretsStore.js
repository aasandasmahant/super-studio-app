const crypto = require('crypto');

function maskSecret(val) {
  const s = String(val || '').trim();
  if (!s) return '';
  if (s.length <= 6) return '****';
  return `${s.slice(0, 3)}****${s.slice(-3)}`;
}

function getEnvSecret(keyName) {
  if (!keyName || typeof keyName !== 'string') return '';
  const cleanKey = keyName.replace(/[^A-Z0-9_]/gi, '');
  return process.env[cleanKey] ? String(process.env[cleanKey]).trim() : '';
}

function getMaskedSecretStatus(keyNames = []) {
  return keyNames.map((name) => {
    const val = getEnvSecret(name);
    return {
      keyName: name,
      configured: Boolean(val),
      statusColor: val ? 'green' : 'red',
      maskedValue: val ? maskSecret(val) : 'not_set'
    };
  });
}

function createFingerprint(input) {
  return crypto.createHash('sha256').update(String(input || '')).digest('hex').slice(0, 12);
}

module.exports = {
  maskSecret,
  getEnvSecret,
  getMaskedSecretStatus,
  createFingerprint
};
