const mongoose = require('mongoose');

async function connectDatabase() {
  const uri = String(process.env.MONGO_URI || process.env.MONGODB_URI || '').trim();
  if (!uri) return { connected: false, reason: 'MONGO_URI is not configured' };
  const dbName = String(process.env.MONGO_DB_NAME || 'MangoTV').trim();
  if (mongoose.connection.readyState === 1) {
    return { connected: true, database: mongoose.connection.name || dbName };
  }
  await mongoose.connect(uri, {
    dbName,
    serverSelectionTimeoutMS: Number(process.env.MONGO_SERVER_SELECTION_TIMEOUT_MS || 8000),
    autoIndex: false
  });
  return { connected: true, database: mongoose.connection.name || dbName };
}

module.exports = { connectDatabase, mongoose };
