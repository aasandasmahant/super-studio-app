const mongoose = require('mongoose');

const AuthChallengeSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'AuthUser', required: true, index: true },
  purpose: { type: String, enum: ['verify_email', 'verify_phone', 'password_reset', 'admin_login'], required: true },
  challengeHash: { type: String, required: true, select: false },
  expiresAt: { type: Date, required: true },
  consumedAt: { type: Date, default: null },
  attempts: { type: Number, default: 0, min: 0, max: 10 }
}, { timestamps: true, versionKey: false });

AuthChallengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0, name: 'ttl_auth_challenge_expiry' });
AuthChallengeSchema.index({ userId: 1, purpose: 1, consumedAt: 1 }, { name: 'auth_challenge_lookup' });

module.exports = mongoose.models.AuthChallenge || mongoose.model('AuthChallenge', AuthChallengeSchema);
