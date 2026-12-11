'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createMongoAuthStore } = require('../security/mongo-auth-store');

const VALID_HASH = 'scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA$' + 'A'.repeat(86);

test('Mongo auth storage fails closed when no URI is configured', async () => {
  const store = createMongoAuthStore({ env: {} });
  assert.equal(store.isConfigured(), false);
  await assert.rejects(store.getCollections(), error => error.code === 'AUTH_STORAGE_NOT_CONFIGURED');
});

test('Mongo auth store creates indexes once and normalizes account inputs', async () => {
  const indexes = [];
  const inserted = [];
  const collections = {
    auth_users: {
      async createIndex(spec, options) { indexes.push([spec, options]); },
      async insertOne(doc) { inserted.push(doc); return { insertedId: { toString: () => 'user-1' } }; },
      async findOne(query) { return { _id: 'user-1', name: 'Owner', email: query.email, role: 'owner', status: 'active', passwordHash: VALID_HASH }; }
    },
    auth_sessions: { async createIndex(spec, options) { indexes.push([spec, options]); } },
    auth_challenges: { async createIndex(spec, options) { indexes.push([spec, options]); } }
  };
  let connects = 0;
  const fakeClient = {
    async connect() { connects += 1; return this; },
    db() { return { collection(name) { return collections[name]; } }; },
    async close() {}
  };
  class FakeMongoClient { constructor() { return fakeClient; } }
  const store = createMongoAuthStore({
    env: { MONGODB_URI: 'mongodb://test.invalid', MONGO_DB_NAME: 'test' },
    MongoClient: FakeMongoClient,
    now: () => new Date('2026-12-11T00:00:00.000Z')
  });
  const a = await store.getCollections();
  const b = await store.getCollections();
  assert.equal(a.users, b.users);
  assert.equal(connects, 1);
  assert.equal(indexes.length, 7);
  const user = await store.createUser({
    name: ' Owner ', email: 'OWNER@EXAMPLE.COM',
    passwordHash: VALID_HASH, role: 'owner', status: 'active'
  });
  assert.equal(user.email, 'owner@example.com');
  assert.equal(inserted[0].name, 'Owner');
  assert.equal(inserted[0].passwordHash, VALID_HASH);
  const found = await store.findUserByEmail('OWNER@example.com');
  assert.equal(found.email, 'owner@example.com');
  await store.close();
});

test('Mongo auth store rejects invalid roles and malformed password hashes', async () => {
  const store = createMongoAuthStore({ env: { MONGODB_URI: 'mongodb://example.invalid' }, MongoClient: class {
    constructor() { return { connect: async () => ({ db: () => ({ collection: () => ({ createIndex: async () => {}, insertOne: async () => ({ insertedId: 'id' }) }) }) }), close: async () => {} }; }
  } });
  await assert.rejects(store.createUser({ name: 'X', email: 'x@example.com', passwordHash: 'plain', role: 'owner' }), /supported password hash/);
  await assert.rejects(store.createUser({ name: 'X', email: 'x@example.com', passwordHash: 'scrypt$16384$8$1$short$short', role: 'user' }), /supported password hash/);
  await assert.rejects(store.createUser({ name: 'X', email: 'not-an-email', passwordHash: VALID_HASH, role: 'user' }), /Valid name and email/);
});
