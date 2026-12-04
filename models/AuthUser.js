const mongoose = require('mongoose');

const AuthUserSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['user', 'owner', 'chat', 'payment', 'support', 'product'], default: 'user', required: true },
  emailVerifiedAt: { type: Date, default: null },
  phone: { type: String, trim: true, maxlength: 24, default: null },
  phoneVerifiedAt: { type: Date, default: null },
  status: { type: String, enum: ['pending', 'active', 'suspended'], default: 'pending', required: true },
  passwordChangedAt: { type: Date, default: Date.now },
  lastLoginAt: { type: Date, default: null }
}, { timestamps: true, versionKey: false });

AuthUserSchema.index({ email: 1 }, { unique: true, name: 'uniq_auth_user_email' });
AuthUserSchema.index({ phone: 1 }, { unique: true, sparse: true, name: 'uniq_auth_user_phone' });

module.exports = mongoose.models.AuthUser || mongoose.model('AuthUser', AuthUserSchema);
