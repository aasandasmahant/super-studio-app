const mongoose = require('mongoose');

const AuthSessionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'AuthUser', required: true, index: true },
  tokenHash: { type: String, required: true, unique: true, select: false },
  expiresAt: { type: Date, required: true },
  revokedAt: { type: Date, default: null },
  lastSeenAt: { type: Date, default: Date.now },
  userAgent: { type: String, maxlength: 300, default: '' }
}, { timestamps: true, versionKey: false });

AuthSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0, name: 'ttl_auth_session_expiry' });
AuthSessionSchema.index({ userId: 1, revokedAt: 1 }, { name: 'auth_session_user_active' });

module.exports = mongoose.models.AuthSession || mongoose.model('AuthSession', AuthSessionSchema);
