import assert from 'node:assert/strict';
import { test } from 'node:test';
import { registerSchema, loginSchema, changePasswordSchema } from '../src/validators/auth.validator.js';
import { findAvailableUsername, isValidUsername, normalizeUsername, usernameFromEmail } from '../src/utils/username.js';

const baseRegistration = {
  fullName: 'Temporary Auth Test',
  email: 'tester@example.test',
};

test('username normalization, validation, and collision resolution are deterministic and unique', async () => {
  assert.equal(normalizeUsername('  RaBiN  '), 'rabin');
  assert.equal(isValidUsername('rabin.kafle-2'), true);
  assert.equal(isValidUsername('ab'), false);
  assert.equal(usernameFromEmail('rabinkafle@gmail.com'), 'rabinkafle');

  const taken = new Set(['rabin', 'rabin2']);
  const selected = await findAvailableUsername('rabin', async (candidate) => taken.has(candidate));
  assert.equal(selected, 'rabin3');
  assert.equal(isValidUsername(selected), true);
});

test('new and changed passwords must be 6–20 characters; login still accepts up-to-72-byte legacy credentials', () => {
  assert.equal(registerSchema.safeParse({ ...baseRegistration, password: 'Ab12C3' }).success, true);
  assert.equal(registerSchema.safeParse({ ...baseRegistration, password: '12345' }).success, false);
  assert.equal(registerSchema.safeParse({ ...baseRegistration, password: 'A'.repeat(21) }).success, false);
  assert.equal(changePasswordSchema.safeParse({ currentPassword: 'legacy-pass', newPassword: 'Ab12C3' }).success, true);
  assert.equal(changePasswordSchema.safeParse({ currentPassword: 'legacy-pass', newPassword: 'A'.repeat(21) }).success, false);
  assert.equal(loginSchema.safeParse({ email: 'tester@example.test', password: 'A'.repeat(40) }).success, true);
  assert.equal(loginSchema.safeParse({ identifier: 'rabin', password: 'Ab12C3' }).success, true);
});
