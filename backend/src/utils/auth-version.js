import { ApiError } from './ApiError.js';

export const getAuthVersion = (account) => {
  const version = account?.authVersion ?? 0;
  return Number.isSafeInteger(version) && version >= 0 ? version : null;
};

export const getTokenAuthVersion = (payload) => {
  const version = payload?.authVersion ?? 0;
  return Number.isSafeInteger(version) && version >= 0 ? version : null;
};

export const authVersionMatches = (payload, account) => {
  const tokenVersion = getTokenAuthVersion(payload);
  const accountVersion = getAuthVersion(account);
  return tokenVersion !== null && accountVersion !== null && tokenVersion === accountVersion;
};

export const authVersionFilter = (version) => {
  if (!Number.isSafeInteger(version) || version < 0) {
    throw new ApiError(409, 'The account security state is invalid and cannot be changed safely.');
  }
  return version === 0
    ? { $or: [{ authVersion: 0 }, { authVersion: { $exists: false } }] }
    : { authVersion: version };
};

export const incrementAuthVersion = (account) => {
  const currentVersion = getAuthVersion(account);
  if (currentVersion === null || currentVersion === Number.MAX_SAFE_INTEGER) {
    throw new ApiError(409, 'The account security state is invalid and cannot be changed safely.');
  }
  account.authVersion = currentVersion + 1;
  return account.authVersion;
};
