import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import app from '../src/app.js';
import { signAccessToken } from './helpers/auth.js';
import { memoryStore } from '../src/utils/seedData.js';

let server;
let apiRoot;
before(async () => {
  const port = await new Promise((resolve, reject) => {
    server = app.listen(0, '127.0.0.1', () => resolve(server.address().port));
    server.once('error', reject);
  });
  apiRoot = `http://127.0.0.1:${port}/api/v1`;
});
after(async () => { if (server) await new Promise((resolve) => server.close(resolve)); });

const tokenFor = (user) => signAccessToken({ _id: user._id, email: user.email, role: user.role, fullName: user.fullName, authVersion: user.authVersion ?? 0 });
const send = (path, { token, method = 'GET', body } = {}) => fetch(`${apiRoot}${path}`, {
  method,
  headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
  ...(body ? { body: JSON.stringify(body) } : {}),
});

test('Master Admin can suspend/reactivate accounts; active sessions are blocked while suspended', async () => {
  const previousUsers = [...memoryStore.users];
  const previousNotifications = [...memoryStore.notifications];
  const master = { _id: 'status-test-master', email: 'master-status@example.test', fullName: 'Master', role: 'super_admin', isActive: true };
  const admin = { _id: 'status-test-admin', email: 'admin-status@example.test', fullName: 'Admin', role: 'admin', isActive: true };
  const target = {
    _id: 'status-test-user', email: 'user-status@example.test', fullName: 'Target', role: 'user', isActive: true,
    birthDetails: { dateOfBirth: '1990-01-01', placeOfBirth: 'private' },
    bookmarks: { scriptures: ['bhagavad-gita'] }, readingHistory: [{ scriptureSlug: 'bhagavad-gita', chapterNumber: 2 }],
    passwordHash: 'never-return-this',
  };
  memoryStore.users.push(master, admin, target);
  try {
    const masterToken = tokenFor(master);
    const adminToken = tokenFor(admin);
    let targetToken = tokenFor(target);
    const deniedAdmin = await send(`/admin/users/${target._id}/status`, { token: adminToken, method: 'PATCH', body: { isActive: false } });
    assert.equal(deniedAdmin.status, 403);

    const overviewResponse = await send('/admin/overview', { token: masterToken });
    assert.equal(overviewResponse.status, 200);
    const overviewUser = (await overviewResponse.json()).data.users.find((user) => user._id === target._id);
    assert.ok(overviewUser);
    for (const privateField of ['birthDetails', 'bookmarks', 'readingHistory', 'passwordHash']) assert.equal(overviewUser[privateField], undefined);

    const suspended = await send(`/admin/users/${target._id}/status`, { token: masterToken, method: 'PATCH', body: { isActive: false } });
    assert.equal(suspended.status, 200);
    assert.equal((await suspended.json()).data.isActive, false);
    assert.equal((await send('/users/notifications', { token: targetToken })).status, 403);

    const reactivated = await send(`/admin/users/${target._id}/status`, { token: masterToken, method: 'PATCH', body: { isActive: true } });
    assert.equal(reactivated.status, 200);
    assert.equal((await reactivated.json()).data.isActive, true);
    assert.equal((await send('/users/notifications', { token: targetToken })).status, 401, 'reactivation does not revive tokens issued before suspension');
    targetToken = tokenFor(target);
    const inbox = await send('/users/notifications', { token: targetToken });
    assert.equal(inbox.status, 200);
    const statusNotices = (await inbox.json()).data.filter((item) => String(item.recipient) === target._id);
    assert.equal(statusNotices.length, 2);
    assert.ok(statusNotices.every((item) => item.type === 'system'));
    assert.match(statusNotices[0].message.en, /active/);
    assert.match(statusNotices[1].message.en, /inactive/);

    const roleChanged = await send(`/admin/users/${target._id}/role`, { token: masterToken, method: 'PATCH', body: { role: 'astrologer' } });
    assert.equal(roleChanged.status, 200);
    assert.equal((await send('/users/notifications', { token: targetToken })).status, 401, 'role changes revoke prior sessions');
    targetToken = tokenFor(target);
    const accountNotices = memoryStore.notifications.filter((item) => String(item.recipient) === target._id);
    assert.equal(accountNotices.length, 3);
    assert.match(accountNotices[0].message.en, /role/);

    assert.equal((await send(`/admin/users/${master._id}/status`, { token: masterToken, method: 'PATCH', body: { isActive: false } })).status, 409);
    assert.equal((await send(`/admin/users/${target._id}/status`, { token: masterToken, method: 'PATCH', body: { isActive: 'false' } })).status, 400);
  } finally {
    memoryStore.users.splice(0, memoryStore.users.length, ...previousUsers);
    memoryStore.notifications.splice(0, memoryStore.notifications.length, ...previousNotifications);
  }
});
