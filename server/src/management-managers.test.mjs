import test from 'node:test';
import assert from 'node:assert/strict';
import { createManagerTemporaryPassword, managerAccountActionError, validateManagerAccount } from './management-managers.mjs';

test('administrator temporary passwords are strong and unique', () => {
  const first = createManagerTemporaryPassword();
  const second = createManagerTemporaryPassword();
  assert.equal(first.length, 24);
  assert.match(first, /^[A-Za-z0-9_-]+$/);
  assert.notEqual(first, second);
});

test('administrator account form trims username and full name', () => {
  assert.deepEqual(validateManagerAccount({
    username: '  registrar@university.edu.ph ',
    name: ' University Registrar ',
  }), {
    id: 'registrar@university.edu.ph',
    name: 'University Registrar',
  });
});

test('administrator account form rejects missing identity and unsafe usernames', () => {
  assert.throws(() => validateManagerAccount(null), /details must be provided/);
  assert.throws(() => validateManagerAccount({}), /username and full name are required/);
  assert.throws(() => validateManagerAccount({ username: 'ab', name: 'Registrar' }), /between 3 and 100/);
  assert.throws(() => validateManagerAccount({ username: '.registrar', name: 'Registrar' }), /must start with a letter or number/);
  assert.throws(() => validateManagerAccount({ username: 'office registrar', name: 'Registrar' }), /can use letters, numbers/);
  assert.throws(() => validateManagerAccount({ username: 'registrar!', name: 'Registrar' }), /can use letters, numbers/);
});

test('administrator account form accepts office usernames and unicode names', () => {
  assert.deepEqual(validateManagerAccount({
    username: 'ovcaa-director_2',
    name: 'Dr. Maria Santos',
  }), {
    id: 'ovcaa-director_2',
    name: 'Dr. Maria Santos',
  });
  assert.equal(validateManagerAccount({ username: 'ccis.dean', name: 'Dean José Cruz' }).name, 'Dean José Cruz');
});

test('administrator account form rejects oversized and multiline fields', () => {
  assert.throws(() => validateManagerAccount({ username: 'a'.repeat(101), name: 'Registrar' }), /between 3 and 100/);
  assert.throws(() => validateManagerAccount({ username: 'registrar', name: 'R'.repeat(201) }), /full name is too long/);
  assert.throws(() => validateManagerAccount({ username: 'registrar', name: 'University\nRegistrar' }), /line breaks or tabs/);
  assert.throws(() => validateManagerAccount({ username: 'registrar', name: 'University\tRegistrar' }), /line breaks or tabs/);
});

test('primary and self administrator accounts are protected from destructive actions', () => {
  const primary = { id: 'primary', access_level: 'manager', enabled: true };
  const registrar = { id: 'registrar', access_level: 'manager', enabled: true };
  const action = (target, actorId, type) => managerAccountActionError({
    actorId,
    primaryId: primary.id,
    target,
    action: type,
  });

  assert.match(action(primary, registrar.id, 'disable'), /primary administrator cannot be disabled/);
  assert.match(action(primary, registrar.id, 'password-reset'), /cannot be reset/);
  assert.match(action(registrar, registrar.id, 'disable'), /cannot disable your own/);
  assert.match(action(registrar, registrar.id, 'password-reset'), /Account page/);
  assert.equal(action(registrar, primary.id, 'disable'), null);
  assert.equal(action(registrar, primary.id, 'password-reset'), null);
  assert.match(managerAccountActionError({
    actorId: primary.id,
    primaryId: primary.id,
    target: { id: 'student', access_level: 'organizer' },
    action: 'disable',
  }), /not found/);
});
