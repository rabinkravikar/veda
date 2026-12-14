import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import {
  attachAuthStorageSync,
  AUTH_ACCESS_TOKEN_KEY,
  AUTH_USER_KEY,
  readStoredAuthSnapshot,
} from '../src/services/auth-storage.js';
import { isCurrentUserFetchRequest } from '../src/features/auth/authRequestGuards.js';

const createStorage = (initial = {}) => {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key) => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
};

const createEventTarget = () => {
  const listeners = new Set();
  return {
    addEventListener: (name, listener) => { if (name === 'storage') listeners.add(listener); },
    removeEventListener: (name, listener) => { if (name === 'storage') listeners.delete(listener); },
    emit: (event) => { for (const listener of listeners) listener(event); },
  };
};

test('cross-tab auth storage changes synchronize the latest snapshot once without observing guest credentials', () => {
  const storage = createStorage({
    [AUTH_ACCESS_TOKEN_KEY]: 'token-a',
    [AUTH_USER_KEY]: JSON.stringify({ _id: 'account-a' }),
    vd_guest_session: JSON.stringify({ credential: 'guest-transfer-credential' }),
  });
  const eventTarget = createEventTarget();
  const actions = [];
  const dispatch = (action) => actions.push(action);
  const actionCreator = (payload) => ({ type: 'auth/syncAuthStateFromStorage', payload });
  const cleanup = attachAuthStorageSync({ eventTarget, storage, dispatch, actionCreator });

  storage.setItem(AUTH_ACCESS_TOKEN_KEY, 'token-b');
  storage.setItem(AUTH_USER_KEY, JSON.stringify({ _id: 'account-b' }));
  eventTarget.emit({ key: AUTH_ACCESS_TOKEN_KEY, storageArea: storage });
  eventTarget.emit({ key: AUTH_USER_KEY, storageArea: storage });
  eventTarget.emit({ key: 'vd_guest_session', storageArea: storage });
  eventTarget.emit({ key: AUTH_USER_KEY, storageArea: createStorage() });

  assert.equal(actions.length, 1, 'a token/user write pair for one identity should cause one synchronization');
  assert.deepEqual(actions[0].payload, { token: 'token-b', user: { _id: 'account-b' } });
  assert.equal(storage.getItem('vd_guest_session'), JSON.stringify({ credential: 'guest-transfer-credential' }));
  cleanup();
  eventTarget.emit({ key: AUTH_ACCESS_TOKEN_KEY, storageArea: storage });
  assert.equal(actions.length, 1, 'the listener is detached during cleanup');
});

test('cross-tab logout produces an empty auth snapshot while retaining the guest transfer credential', () => {
  const storage = createStorage({
    [AUTH_ACCESS_TOKEN_KEY]: 'token-a',
    [AUTH_USER_KEY]: JSON.stringify({ _id: 'account-a' }),
    vd_guest_session: JSON.stringify({ credential: 'guest-transfer-credential' }),
  });
  const eventTarget = createEventTarget();
  const actions = [];
  attachAuthStorageSync({
    eventTarget,
    storage,
    dispatch: (action) => actions.push(action),
    actionCreator: (payload) => ({ type: 'auth/syncAuthStateFromStorage', payload }),
  });

  storage.removeItem(AUTH_ACCESS_TOKEN_KEY);
  storage.removeItem(AUTH_USER_KEY);
  eventTarget.emit({ key: AUTH_ACCESS_TOKEN_KEY, storageArea: storage });

  assert.deepEqual(readStoredAuthSnapshot(storage), { token: null, user: null });
  assert.deepEqual(actions[0].payload, { token: null, user: null });
  assert.equal(storage.getItem('vd_guest_session'), JSON.stringify({ credential: 'guest-transfer-credential' }));
});

test('only the current token-bound fetchCurrentUser request may update authentication state', () => {
  const state = {
    token: 'token-b',
    currentUserRequestId: 'request-b',
    currentUserRequestToken: 'token-b',
  };
  assert.equal(isCurrentUserFetchRequest(state, 'request-b'), true);
  assert.equal(isCurrentUserFetchRequest(state, 'request-a'), false, 'an earlier request cannot overwrite the current request');
  assert.equal(isCurrentUserFetchRequest({ ...state, currentUserRequestToken: 'token-a' }, 'request-b'), false, 'a request sent with an older token cannot restore that account');
});

test('the app wires storage synchronization and guards both fulfilled and rejected stale identity checks', async () => {
  const app = await readFile(new URL('../src/App.jsx', import.meta.url), 'utf8');
  const auth = await readFile(new URL('../src/features/auth/authSlice.js', import.meta.url), 'utf8');
  assert.match(app, /attachAuthStorageSync/);
  assert.match(app, /authStorageRevision/);
  assert.match(auth, /syncAuthStateFromStorage:/);
  assert.match(auth, /if \(!isCurrentUserFetchRequest\(state, action\.meta\.requestId\)\) return;/g);
  assert.match(auth, /if \(action\.payload\.guestConversion\?\.converted === true\)\s*\{\s*localStorage\.removeItem\(GUEST_SESSION_STORAGE_KEY\);/);
});
