'use strict';

const { loadAdminState } = require('../security/admin-state-store');
const { createInitialOwner } = require('../security/owner-bootstrap');

function main() {
  if (process.env.ADMIN_BOOTSTRAP_CONFIRM !== 'CREATE_FIRST_OWNER') {
    throw new Error('Set ADMIN_BOOTSTRAP_CONFIRM=CREATE_FIRST_OWNER for this one-time offline operation.');
  }
  const name = process.env.ADMIN_OWNER_NAME || '';
  const email = process.env.ADMIN_OWNER_EMAIL || '';
  const password = process.env.ADMIN_OWNER_PASSWORD || '';
  const state = loadAdminState();
  const owner = createInitialOwner({
    state,
    name,
    email,
    password,
    confirmation: process.env.ADMIN_BOOTSTRAP_CONFIRM
  });
  process.stdout.write('Initial owner created: ' + owner.email + '\\n');
  process.stdout.write('Remove ADMIN_BOOTSTRAP_* and ADMIN_OWNER_* variables from the deployment environment now.\\n');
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
