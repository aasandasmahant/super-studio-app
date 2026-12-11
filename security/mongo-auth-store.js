'use strict';

const { MongoClient } = require('mongodb');
const { digestSecret, normalizeEmail } = require('./auth-primitives');

const ROLES = new Set(['user', 'owner', 'chat', 'payment', 'support', 'product']);
const STATUSES = new Set(['pending', 'active', 'suspended']);
const DEFAULT_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function createMongoAuthStore(options = {}) {
  const env = options.env || process.env;
  const Client = options.MongoClient || MongoClient;
  const now = options.now || (() => new Date());
  let clientPromise = null;
  let collectionsPromise = null;

  function configuredUri() {
    return String(env.MONGODB_URI || env.MONGO_URI || '').trim();
  }

  async function getCollections() {
    const uri = configuredUri();
    if (!uri) {
      const error = new Error('MongoDB authentication storage is not configured.');
      error.code = 'AUTH_STORAGE_NOT_CONFIGURED';
      throw error;
    }
    if (!collectionsPromise) {
      collectionsPromise = (async () => {
        if (!clientPromise) {
          const client = new Client(uri, {
            serverSelectionTimeoutMS: Math.min(15000, Math.max(1000, Number(env.MONGO_SERVER_SELECTION_TIMEOUT_MS) || 8000)),
            maxPoolSize: 5,
            minPoolSize: 0,
            retryWrites: true
          });
          clientPromise = client.connect().then(() => client);
        }
        const client = await clientPromise;
        const dbName = String(env.MONGO_DB_NAME || 'MangoTV').trim();
        if (!dbName) throw new Error('MongoDB database name is invalid.');
        const db = client.db(dbName);
        const users = db.collection('auth_users');
        const sessions = db.collection('auth_sessions');
        const challenges = db.collection('auth_challenges');
        await Promise.all([
          users.createIndex({ email: 1 }, { unique: true, name: 'uniq_auth_user_email' }),
          users.createIndex({ phone: 1 }, { unique: true, sparse: true, name: 'uniq_auth_user_phone' }),
          sessions.createIndex({ tokenHash: 1 }, { unique: true, name: 'uniq_auth_session_token_hash' }),
          sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0, name: 'ttl_auth_session_expiry' }),
          sessions.createIndex({ userId: 1, revokedAt: 1 }, { name: 'auth_session_user_active' }),
          challenges.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0, name: 'ttl_auth_challenge_expiry' }),
          challenges.createIndex({ userId: 1, purpose: 1, consumedAt: 1 }, { name: 'auth_challenge_lookup' })
        ]);
        return { users, sessions, challenges };
      })().catch(error => {
        collectionsPromise = null;
        clientPromise = null;
        throw error;
      });
    }
    return collectionsPromise;
  }

  async function createUser(input) {
    if (!input || typeof input !== 'object') throw new TypeError('User data is required.');
    const name = typeof input.name === 'string' ? input.name.trim() : '';
    const email = normalizeEmail(input.email);
    const passwordHash = typeof input.passwordHash === 'string' ? input.passwordHash : '';
    const role = input.role || 'user';
    const status = input.status || 'pending';
    if (!name || name.length > 80 || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email) || email.length > 254) throw new TypeError('Valid name and email are required.');
    if (!passwordHash.startsWith('scrypt$') || passwordHash.length > 512) throw new TypeError('A supported password hash is required.');
    if (!ROLES.has(role) || !STATUSES.has(status)) throw new TypeError('Invalid account role or status.');
    const { users } = await getCollections();
    const createdAt = now();
    const doc = {
      name, email, passwordHash, role, status,
      emailVerifiedAt: null, phone: null, phoneVerifiedAt: null,
      passwordChangedAt: createdAt, lastLoginAt: null, createdAt, updatedAt: createdAt
    };
    const result = await users.insertOne(doc);
    return { id: String(result.insertedId), name, email, role, status };
  }

  async function findUserByEmail(emailValue) {
    const email = normalizeEmail(emailValue);
    if (!email) return null;
    const { users } = await getCollections();
    const user = await users.findOne({ email }, { projection: { passwordHash: 1, name: 1, email: 1, role: 1, status: 1, emailVerifiedAt: 1 } });
    if (!user) return null;
    return { ...user, id: String(user._id), _id: undefined };
  }

  async function createSession({ userId, token, expiresAt, userAgent = '' } = {}) {
    if (typeof userId !== 'string' || !userId || typeof token !== 'string' || token.length < 32) throw new TypeError('User ID and opaque session token are required.');
    const expiry = expiresAt instanceof Date ? expiresAt : new Date(now().getTime() + DEFAULT_SESSION_TTL_MS);
    if (!Number.isFinite(expiry.getTime()) || expiry <= now()) throw new TypeError('Session expiry must be in the future.');
    const { sessions } = await getCollections();
    const createdAt = now();
    const result = await sessions.insertOne({
      userId, tokenHash: digestSecret(token), expiresAt: expiry,
      revokedAt: null, lastSeenAt: createdAt,
      userAgent: String(userAgent).slice(0, 300), createdAt, updatedAt: createdAt
    });
    return { id: String(result.insertedId), expiresAt: expiry };
  }

  async function findActiveSession(token) {
    if (typeof token !== 'string' || token.length < 32) return null;
    const { sessions, users } = await getCollections();
    const session = await sessions.findOne({
      tokenHash: digestSecret(token), revokedAt: null, expiresAt: { $gt: now() }
    });
    if (!session) return null;
    const { ObjectId } = require('mongodb');
    let userId;
    try { userId = new ObjectId(session.userId); } catch (_) { return null; }
    const user = await users.findOne({ _id: userId, status: 'active' }, {
      projection: { name: 1, email: 1, role: 1, status: 1 }
    });
    if (!user || !ROLES.has(user.role)) return null;
    return {
      user: { id: String(user._id), name: user.name, email: user.email, role: user.role },
      sessionId: String(session._id)
    };
  }

  async function revokeSession(token) {
    if (typeof token !== 'string' || token.length < 32) return false;
    const { sessions } = await getCollections();
    const result = await sessions.updateOne(
      { tokenHash: digestSecret(token), revokedAt: null },
      { $set: { revokedAt: now(), updatedAt: now() } }
    );
    return result.modifiedCount === 1;
  }

  async function close() {
    if (!clientPromise) return;
    const client = await clientPromise.catch(() => null);
    clientPromise = null;
    collectionsPromise = null;
    if (client) await client.close();
  }

  return { getCollections, createUser, findUserByEmail, createSession, findActiveSession, revokeSession, close, isConfigured: () => Boolean(configuredUri()) };
}

module.exports = { createMongoAuthStore, DEFAULT_SESSION_TTL_MS };
