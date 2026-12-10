'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createInitialOwner } = require('../security/owner-bootstrap');

function state() { return { staff: [], loginLogs: [] }; }

test('offline bootstrap creates one active owner with a password hash only', () => {
  const st = state();
  const owner = createInitialOwner({
    state: st,
    name: 'Initial Owner',
    email: 'owner@example.com',
    password: 'a-very-long-owner-password-2026',
    confirmation: 'CREATE_FIRST_OWNER'
  });
  assert.equal(owner.role, 'owner');
  assert.equal(st.staff.length, 1);
  assert.equal(st.staff[0].active, true);
  assert.equal(st.staff[0].emailVerified, false);
  assert.match(st.staff[0].passwordHash, /^[a-f0-9]{32}:[a-f0-9]{128}$/);
  assert.equal(Object.hasOwn(st.staff[0], 'password'), false);
});

test('bootstrap refuses to run without explicit confirmation', () => {
  assert.throws(() => createInitialOwner({
    state: state(), name: 'Owner', email: 'owner@example.com',
    password: 'a-very-long-owner-password-2026', confirmation: ''
  }), /BOOTSTRAP_CONFIRMATION_REQUIRED/);
});

test('bootstrap cannot create a second owner, even if the first is inactive', () => {
  const st = state();
  createInitialOwner({ state: st, name: 'Owner', email: 'owner@example.com',
    password: 'a-very-long-owner-password-2026', confirmation: 'CREATE_FIRST_OWNER' });
  st.staff[0].active = false;
  assert.throws(() => createInitialOwner({ state: st, name: 'Other Owner',
    email: 'other@example.com', password: 'another-long-owner-password-2026',
    confirmation: 'CREATE_FIRST_OWNER' }), /INITIAL_OWNER_ALREADY_EXISTS/);
});

test('bootstrap rejects an email already assigned to another staff account', () => {
  const st = state();
  st.staff.push({ id: 'staff-1', role: 'support', email: 'owner@example.com' });
  assert.throws(() => createInitialOwner({ state: st, name: 'Owner',
    email: 'OWNER@example.com', password: 'a-very-long-owner-password-2026',
    confirmation: 'CREATE_FIRST_OWNER' }), /OWNER_EMAIL_ALREADY_IN_USE/);
});

test('bootstrap rejects weak passwords and malformed email addresses', () => {
  assert.throws(() => createInitialOwner({ state: state(), name: 'Owner',
    email: 'bad-email', password: 'a-very-long-owner-password-2026',
    confirmation: 'CREATE_FIRST_OWNER' }), /VALID_OWNER_NAME_AND_EMAIL_REQUIRED/);
  assert.throws(() => createInitialOwner({ state: state(), name: 'Owner',
    email: 'owner@example.com', password: 'short',
    confirmation: 'CREATE_FIRST_OWNER' }), /OWNER_PASSWORD_MUST_BE_14_TO_128_CHARACTERS/);
});

test('offline CLI acquires an exclusive lock before loading state and retains its marker', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const cli = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'bootstrap-owner.js'), 'utf8');
  assert.match(cli, /fs\\.openSync\\(lockPath, 'wx'/);
  assert.ok(cli.indexOf("fs.openSync(lockPath, 'wx'") < cli.indexOf("require('../security/admin-state-store')"));
  assert.match(cli, /Deliberately retain the lock marker/);
  assert.doesNotMatch(cli, /unlinkSync\\(lockPath\\)/);
});

test('offline bootstrap CLI is not mounted as an HTTP route', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const server = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
  assert.doesNotMatch(server, /bootstrap-owner/);
});
