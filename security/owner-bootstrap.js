'use strict';

const crypto = require('node:crypto');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return salt + ':' + derived;
}

function createInitialOwner({ state, name, email, password, confirmation }) {
  if (!state || !Array.isArray(state.staff)) {
    throw new Error('ADMIN_STATE_INVALID');
  }
  if (confirmation !== 'CREATE_FIRST_OWNER') {
    throw new Error('BOOTSTRAP_CONFIRMATION_REQUIRED');
  }
  if (state.staff.some((user) => user && user.role === 'owner')) {
    throw new Error('INITIAL_OWNER_ALREADY_EXISTS');
  }

  const cleanName = typeof name === 'string' ? name.trim().slice(0, 80) : '';
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!cleanName || cleanName.length < 2 || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(cleanEmail)) {
    throw new Error('VALID_OWNER_NAME_AND_EMAIL_REQUIRED');
  }
  if (state.staff.some((user) => user && typeof user.email === 'string' && user.email.trim().toLowerCase() === cleanEmail)) {
    throw new Error('OWNER_EMAIL_ALREADY_IN_USE');
  }
  if (typeof password !== 'string' || password.length < 14 || password.length > 128) {
    throw new Error('OWNER_PASSWORD_MUST_BE_14_TO_128_CHARACTERS');
  }

  const now = new Date().toISOString();
  const owner = {
    id: 'stf_' + crypto.randomBytes(12).toString('hex'),
    name: cleanName,
    email: cleanEmail,
    role: 'owner',
    emailVerified: false,
    active: true,
    passwordHash: hashPassword(password),
    createdAt: now,
    passwordUpdatedAt: now,
    createdBy: 'offline-one-time-bootstrap'
  };
  state.staff.push(owner);
  if (Array.isArray(state.loginLogs)) {
    state.loginLogs.unshift({
      id: 'log_' + crypto.randomBytes(12).toString('hex'),
      createdAt: now,
      event: 'INITIAL_OWNER_CREATED_OFFLINE',
      email: cleanEmail,
      role: 'owner'
    });
  }
  return { id: owner.id, name: owner.name, email: owner.email, role: owner.role };
}

module.exports = { createInitialOwner };
