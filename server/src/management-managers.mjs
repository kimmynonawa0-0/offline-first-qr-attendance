import { randomBytes } from 'node:crypto';

const USERNAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._@-]*$/;

export function createManagerTemporaryPassword() {
  return randomBytes(18).toString('base64url');
}

export function managerAccountActionError({ actorId, primaryId, target, action }) {
  if (!target || target.access_level !== 'manager') return 'Administrator account was not found.';
  if (target.id === primaryId) {
    if (action === 'disable') return 'The primary administrator cannot be disabled.';
    if (action === 'password-reset') return 'The primary administrator password cannot be reset from this page.';
  }
  if (target.id === actorId) {
    if (action === 'disable') return 'You cannot disable your own administrator account.';
    if (action === 'password-reset') return 'Use the Account page to change your own password.';
  }
  return null;
}

export function validateManagerAccount(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Administrator details must be provided.');
  }

  const account = {
    id: typeof input.username === 'string' ? input.username.trim() : '',
    name: typeof input.name === 'string' ? input.name.trim() : '',
  };

  if (!account.id || !account.name) {
    throw new Error('Administrator username and full name are required.');
  }
  if (account.id.length < 3 || account.id.length > 100) {
    throw new Error('Administrator username must be between 3 and 100 characters.');
  }
  if (!USERNAME_PATTERN.test(account.id)) {
    throw new Error('Administrator username can use letters, numbers, dots, underscores, @, and hyphens, and must start with a letter or number.');
  }
  if (account.name.length > 200) {
    throw new Error('Administrator full name is too long.');
  }
  if (/[\r\n\t]/.test(account.name)) {
    throw new Error('Administrator fields cannot contain line breaks or tabs.');
  }
  return account;
}
