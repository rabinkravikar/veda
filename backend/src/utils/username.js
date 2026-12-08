const USERNAME_PATTERN = /^[a-z0-9][a-z0-9._-]{2,19}$/;

export const normalizeUsername = (value) =>
  String(value ?? '').normalize('NFKC').trim().toLowerCase();

export const isValidUsername = (value) => USERNAME_PATTERN.test(normalizeUsername(value));

export const usernameFromEmail = (email) => {
  let value = String(email ?? '').split('@')[0]
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
    .replace(/^[^a-z0-9]+/, '');
  if (value.length < 3) value = `user${value}`;
  if (!value) value = 'user';
  return value.slice(0, 20);
};

export const findAvailableUsername = async (seed, exists) => {
  const normalizedSeed = normalizeUsername(seed).replace(/^[^a-z0-9]+/, '') || 'user';
  const base = normalizedSeed.length < 3 ? `user${normalizedSeed}` : normalizedSeed;
  const boundedBase = base.slice(0, 20);

  for (let attempt = 0; attempt < 100000; attempt += 1) {
    const suffix = attempt === 0 ? '' : String(attempt + 1);
    const candidate = `${boundedBase.slice(0, 20 - suffix.length)}${suffix}`;
    if (!(await exists(candidate))) return candidate;
  }

  throw new Error('Unable to allocate a unique username.');
};
