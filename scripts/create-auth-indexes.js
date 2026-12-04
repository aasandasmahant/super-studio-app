'use strict';

// Explicit, non-destructive index setup for the authentication collections.
// This script only creates indexes; it never drops collections or indexes.
require('dotenv').config();
const { connectDatabase, mongoose } = require('../config/db');

const definitions = [
  ['authusers', { email: 1 }, { unique: true, name: 'uniq_auth_user_email' }],
  ['authusers', { phone: 1 }, { unique: true, sparse: true, name: 'uniq_auth_user_phone' }],
  ['authsessions', { userId: 1 }, { name: 'userId_1' }],
  ['authsessions', { tokenHash: 1 }, { unique: true, name: 'tokenHash_1' }],
  ['authsessions', { expiresAt: 1 }, { expireAfterSeconds: 0, name: 'ttl_auth_session_expiry' }],
  ['authsessions', { userId: 1, revokedAt: 1 }, { name: 'auth_session_user_active' }],
  ['authchallenges', { userId: 1 }, { name: 'userId_1' }],
  ['authchallenges', { expiresAt: 1 }, { expireAfterSeconds: 0, name: 'ttl_auth_challenge_expiry' }],
  ['authchallenges', { userId: 1, purpose: 1, consumedAt: 1 }, { name: 'auth_challenge_lookup' }]
];

async function main() {
  const result = await connectDatabase();
  if (!result.connected) {
    throw new Error(result.reason || 'MongoDB connection is unavailable');
  }

  const db = mongoose.connection.db;
  console.log('Connected database:', result.database);
  for (const [collection, keys, options] of definitions) {
    // createIndex is idempotent for an identical existing index. Unique-index
    // creation fails safely if duplicate legacy values exist; resolve those
    // records manually rather than deleting data automatically.
    const name = await db.collection(collection).createIndex(keys, options);
    console.log('READY', collection, name);
  }

  for (const collection of ['authusers', 'authsessions', 'authchallenges']) {
    const indexes = await db.collection(collection).listIndexes().toArray();
    console.log('VERIFIED', collection, indexes.map(index => index.name).join(', '));
  }
}

main()
  .catch(error => {
    console.error('AUTH INDEX SETUP FAILED:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  });
