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

test('bootstrap rejects weak passwords and malformed email addresses', () => {
  assert.throws(() => createInitialOwner({ state: state(), name: 'Owner',
    email: 'bad-email', password: 'a-very-long-owner-password-2026',
    confirmation: 'CREATE_FIRST_OWNER' }), /VALID_OWNER_NAME_AND_EMAIL_REQUIRED/);
  assert.throws(() => createInitialOwner({ state: state(), name: 'Owner',
    email: 'owner@example.com', password: 'short',
    confirmation: 'CREATE_FIRST_OWNER' }), /OWNER_PASSWORD_MUST_BE_14_TO_128_CHARACTERS/);
});
