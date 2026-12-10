'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createInitialOwner } = require('../security/owner-bootstrap');

function main() {
  if (process.env.ADMIN_BOOTSTRAP_CONFIRM !== 'CREATE_FIRST_OWNER') {
    throw new Error('Set ADMIN_BOOTSTRAP_CONFIRM=CREATE_FIRST_OWNER for this one-time offline operation.');
  }

  const storageDir = path.join(__dirname, '..', 'storage');
  fs.mkdirSync(storageDir, { recursive: true, mode: 0o700 });
  const storageStat = fs.lstatSync(storageDir);
  if (!storageStat.isDirectory() || storageStat.isSymbolicLink()) {
    throw new Error('ADMIN_STORAGE_DIRECTORY_UNSAFE');
  }
  fs.chmodSync(storageDir, 0o700);

  const lockPath = path.join(storageDir, 'admin-owner-bootstrap.lock');
  let lockFd;
  try {
    lockFd = fs.openSync(lockPath, 'wx', 0o600);
  } catch (error) {
    if (error && error.code === 'EEXIST') {
      throw new Error('OWNER_BOOTSTRAP_ALREADY_RUNNING_OR_COMPLETED; inspect state and remove the lock only after verifying recovery is safe.');
    }
    throw error;
  }

  try {
    // Load state only after acquiring the exclusive lock.
    const { loadAdminState } = require('../security/admin-state-store');
    const state = loadAdminState();
    const owner = createInitialOwner({
      state,
      name: process.env.ADMIN_OWNER_NAME || '',
      email: process.env.ADMIN_OWNER_EMAIL || '',
      password: process.env.ADMIN_OWNER_PASSWORD || '',
      confirmation: process.env.ADMIN_BOOTSTRAP_CONFIRM
    });
    process.stdout.write('Initial owner created: ' + owner.email + '\\n');
    process.stdout.write('One-time lock marker retained at storage/admin-owner-bootstrap.lock. Remove bootstrap environment variables from the deployment configuration.\\n');
  } finally {
    // Deliberately retain the lock marker: deleting a lock by pathname can race
    // with replacement. The marker also prevents accidental second execution.
    if (lockFd !== undefined) fs.closeSync(lockFd);
  }
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    process.stderr.write('Owner bootstrap failed: ' + error.message + '\\n');
    process.exitCode = 1;
  }
}

module.exports = { main };
