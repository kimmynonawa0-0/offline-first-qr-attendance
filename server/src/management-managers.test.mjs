import test from 'node:test';
import assert from 'node:assert/strict';
import { validateManagerAccount } from './management-managers.mjs';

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
