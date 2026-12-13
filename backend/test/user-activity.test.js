import assert from 'node:assert/strict';
import { test } from 'node:test';
import app from '../src/app.js';
import { memoryStore } from '../src/utils/seedData.js';
import { buildPersonalActivityFilter, readMongoPersonalActivityHistory } from '../src/controllers/user-activity.controller.js';
import { signAccessToken } from './helpers/auth.js';

const withServer = async (callback) => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  try {
    await callback(`http://127.0.0.1:${server.address().port}/api/v1/users/activity-history`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
};

const makeHeaders = (id, role = 'user') => ({
  authorization: `Bearer ${signAccessToken({ _id: id, email: `${id}@example.test`, role, fullName: id })}`,
});

const event = (id, actorId, createdAt, extra = {}) => ({
  _id: id,
  type: 'patch:users',
  method: 'PATCH',
  routeGroup: 'users',
  actorRole: 'user',
  actorId,
  action: 'updated',
  resourceType: 'profile',
  resourceId: 'private-record-123',
  outcome: 'success',
  createdAt,
  ...extra,
});

test('personal activity history requires authentication, scopes by account ID, and omits sensitive audit fields', async () => {
  const previous = memoryStore.activityLogs;
  const ownerId = 'activity-history-owner';
  memoryStore.activityLogs = [
    event('own-event-1', ownerId, '2026-12-08T14:00:00.000Z', {
      actorName: 'Private Display Name', changedFields: ['email'], email: 'private@example.test',
      body: { password: 'do-not-return' }, accessToken: 'do-not-return', ip: '192.0.2.4',
    }),
    event('other-event-1', 'another-account', '2026-12-08T15:00:00.000Z', { action: 'deleted' }),
  ];
  try {
    await withServer(async (url) => {
      assert.equal((await fetch(url)).status, 401);
      const response = await fetch(`${url}?actorId=another-account`, { headers: makeHeaders(ownerId) });
      assert.equal(response.status, 200);
      const payload = await response.json();
      assert.equal(payload.data.retentionDays, 90);
      assert.equal(payload.data.maxItems, 100);
      assert.deepEqual(payload.data.items, [{
        id: 'own-event-1', type: 'patch:users', routeGroup: 'users', action: 'updated',
        resourceType: 'profile', outcome: 'success', createdAt: '2026-12-08T14:00:00.000Z',
      }]);
      assert.doesNotMatch(JSON.stringify(payload), /another-account|actorId|actorName|resourceId|changedFields|private@example\.test|do-not-return|192\.0\.2\.4/);
    });
  } finally {
    memoryStore.activityLogs = previous;
  }
});

test('personal activity history returns newest retained records only and caps output at 100', async () => {
  const previous = memoryStore.activityLogs;
  const ownerId = 'activity-history-limit-owner';
  const now = Date.now();
  memoryStore.activityLogs = Array.from({ length: 105 }, (_, index) => event(
    `owner-event-${String(index).padStart(3, '0')}`,
    ownerId,
    new Date(now - index * 1000).toISOString(),
  ));
  memoryStore.activityLogs.push(event('old-owner-event', ownerId, new Date(now - 91 * 24 * 60 * 60 * 1000).toISOString()));
  memoryStore.activityLogs.push(event('other-account-event', 'different-account', new Date(now).toISOString()));
  try {
    await withServer(async (url) => {
      const response = await fetch(url, { headers: makeHeaders(ownerId, 'astrologer') });
      assert.equal(response.status, 200);
      const { items } = (await response.json()).data;
      assert.equal(items.length, 100);
      assert.equal(items[0].id, 'owner-event-000');
      assert.equal(items.at(-1).id, 'owner-event-099');
      assert.ok(items.every((item) => !item.id.startsWith('old-') && !item.id.startsWith('other-')));
    });
  } finally {
    memoryStore.activityLogs = previous;
  }
});

test('Mongo personal activity query is fixed to the authenticated actor and retention window', async () => {
  const now = new Date('2026-12-14T00:00:00.000Z');
  const actorId = 'mongo-activity-owner';
  assert.deepEqual(buildPersonalActivityFilter(actorId, now), {
    actorId,
    createdAt: { $gte: new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000) },
  });

  const stored = event('mongo-own-event', actorId, '2026-12-13T00:00:00.000Z');
  let receivedFilter;
  let receivedSort;
  let receivedLimit;
  const query = {
    sort(value) { receivedSort = value; return this; },
    limit(value) { receivedLimit = value; return this; },
    lean() { return Promise.resolve([stored]); },
  };
  const ActivityEventModel = { find(filter) { receivedFilter = filter; return query; } };
  const items = await readMongoPersonalActivityHistory({ actorId, now, ActivityEventModel });
  assert.deepEqual(receivedFilter, buildPersonalActivityFilter(actorId, now));
  assert.deepEqual(receivedSort, { createdAt: -1, _id: -1 });
  assert.equal(receivedLimit, 100);
  assert.deepEqual(items.map((item) => item.id), ['mongo-own-event']);
});
