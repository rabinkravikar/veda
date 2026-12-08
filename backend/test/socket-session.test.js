import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canJoinConversation, getActiveSocketUser, isSocketTokenExpired } from '../src/config/socket.js';
import { memoryStore } from '../src/utils/seedData.js';

test('Socket.IO identity lookup refreshes current role and rejects inactive or missing accounts', async () => {
  const previousUsers = memoryStore.users;
  const account = { _id: 'socket-session-fixture', role: 'super_admin', fullName: 'Test Admin', isActive: true };
  memoryStore.users = [account];
  try {
    const initial = await getActiveSocketUser(account._id);
    assert.equal(initial.role, 'super_admin');
    assert.equal(initial.authVersion, 0);
    assert.equal(canJoinConversation(initial, { participants: ['other-user'] }), true);

    account.role = 'user';
    const refreshed = await getActiveSocketUser(account._id);
    assert.equal(refreshed.role, 'user', 'the current persisted role replaces the role from an older token');
    assert.equal(canJoinConversation(refreshed, { participants: ['other-user'] }), false);

    account.authVersion = 1;
    assert.equal(await getActiveSocketUser(account._id, 0), null, 'a revoked auth version is rejected');
    assert.equal((await getActiveSocketUser(account._id, 1)).authVersion, 1);

    account.isActive = false;
    assert.equal(await getActiveSocketUser(account._id), null, 'suspended accounts are rejected');
    assert.equal(await getActiveSocketUser('missing-socket-account'), null, 'deleted accounts are rejected');
  } finally {
    memoryStore.users = previousUsers;
  }
});

test('Socket.IO sessions require and enforce the verified JWT expiry time', () => {
  assert.equal(isSocketTokenExpired(undefined, 1000), true, 'sessions without a verified expiry must be rejected');
  assert.equal(isSocketTokenExpired(1001, 1000), false, 'a session remains valid before its expiry');
  assert.equal(isSocketTokenExpired(1000, 1000), true, 'a session expires at its deadline');
});
