import assert from 'node:assert/strict';
import { test } from 'node:test';
import app from '../src/app.js';
import { memoryStore } from '../src/utils/seedData.js';
import { recordLocalMutationActivity, recordLocalUserReportReadActivity } from '../src/services/activity-log.service.js';
import { ActivityEvent } from '../src/models/ActivityEvent.model.js';
import { signAccessToken } from './helpers/auth.js';

const withServer = async (callback) => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  try {
    await callback(`http://127.0.0.1:${server.address().port}/api/v1/admin/activity`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
};

const makeHeaders = (id, role) => ({
  authorization: `Bearer ${signAccessToken({ _id: id, email: `${id}@example.test`, role, fullName: id })}`,
});

const event = (id, method, routeGroup, actorRole, outcome, createdAt, extra = {}) => ({
  _id: id,
  type: `${method.toLowerCase()}:${routeGroup}`,
  method,
  routeGroup,
  actorRole,
  outcome,
  createdAt,
  ...extra,
});

test('mutation recorder keeps only a validated opaque actor ID', () => {
  const previous = memoryStore.activityLogs;
  memoryStore.activityLogs = [];
  try {
    const safe = recordLocalMutationActivity({ method: 'PATCH', routeGroup: 'users', actorRole: 'admin', actorId: 'user-123', actorName: 'Admin User', action: 'updated', resourceType: 'user', resourceId: 'target-1', changedFields: ['email', 'status'], statusCode: 200 });
    assert.equal(safe.actorId, 'user-123');
    assert.equal(safe.actorName, 'Admin User');
    assert.deepEqual(safe.changedFields, ['email', 'status']);
    const unsafe = recordLocalMutationActivity({ method: 'PATCH', routeGroup: 'users', actorRole: 'admin', actorId: 'private@example.test', statusCode: 200 });
    assert.equal(Object.hasOwn(unsafe, 'actorId'), false);
  } finally {
    memoryStore.activityLogs = previous;
  }
});

test('mutation recorder keeps bounded upload asset and target references without request data', () => {
  const previous = memoryStore.activityLogs;
  memoryStore.activityLogs = [];
  try {
    const event = recordLocalMutationActivity({
      method: 'POST', routeGroup: 'admin', actorRole: 'super_admin', actorId: 'admin-upload-1',
      action: 'created', resourceType: 'assets', statusCode: 201,
      assetId: '123e4567-e89b-42d3-a456-426614174000', targetRecordType: 'article',
      targetRecordId: 'article-upload-1', targetField: 'media.imageUrl',
      body: { password: 'must-not-persist' }, ip: '192.0.2.1',
    });
    assert.deepEqual({ assetId: event.assetId, targetRecordType: event.targetRecordType, targetRecordId: event.targetRecordId, targetField: event.targetField }, {
      assetId: '123e4567-e89b-42d3-a456-426614174000', targetRecordType: 'article', targetRecordId: 'article-upload-1', targetField: 'media.imageUrl',
    });
    assert.equal(Object.hasOwn(event, 'body'), false);
    assert.equal(Object.hasOwn(event, 'ip'), false);
  } finally {
    memoryStore.activityLogs = previous;
  }
});

test('activity history is restricted to the Super Admin and returns sanitized stored events', async () => {
  const previous = memoryStore.activityLogs;
  memoryStore.activityLogs = [event('activity-owner-1', 'PATCH', 'users', 'user', 'success', '2026-12-08T14:00:00.000Z', {
    actorId: 'user-1', email: 'private@example.test', body: { password: 'dont-return-me' }, ip: '192.0.2.2', accessToken: 'dont-return-this',
  })];
  try {
    await withServer(async (url) => {
      const unauthenticated = await fetch(url);
      assert.equal(unauthenticated.status, 401);
      const ordinaryAdmin = await fetch(url, { headers: makeHeaders('activity-admin', 'admin') });
      assert.equal(ordinaryAdmin.status, 403);
      const response = await fetch(url, { headers: makeHeaders('activity-master', 'super_admin') });
      assert.equal(response.status, 200);
      const payload = await response.json();
      assert.equal(payload.data.items.length, 1);
      assert.deepEqual(payload.data.items[0], {
        id: 'activity-owner-1', type: 'patch:users', method: 'PATCH', routeGroup: 'users',
        actorRole: 'user', actorId: 'user-1', actorName: '', action: '', resourceType: '', resourceId: null, changedFields: [], outcome: 'success', createdAt: '2026-12-08T14:00:00.000Z',
      });
      assert.equal(payload.data.retentionDays, 90);
      assert.equal(payload.data.source, 'local-mutation-buffer');
      assert.match(payload.data.coverage, /Account Jyotisha saved-report list\/open and successful PDF-download events are also recorded/);
      assert.doesNotMatch(JSON.stringify(payload), /private@example\.test|dont-return-me|192\.0\.2\.2|dont-return-this|password|accessToken/);
    });
  } finally {
    memoryStore.activityLogs = previous;
  }
});

test('activity history filters by date, role, outcome and search, sorts newest-first, and paginates', async () => {
  const previous = memoryStore.activityLogs;
  memoryStore.activityLogs = [
    event('event-old', 'POST', 'users', 'user', 'success', '2026-12-06T23:59:59.000Z'),
    event('event-first', 'POST', 'users', 'user', 'success', '2026-12-07T23:00:00.000Z'),
    event('event-admin', 'PATCH', 'admin', 'super_admin', 'denied_or_failed', '2026-12-08T08:00:00.000Z'),
    event('event-latest', 'POST', 'jyotisha', 'user', 'success', '2026-12-08T14:00:00.000Z'),
    event('event-guest-read', 'GET', 'guest', 'guest', 'success', '2026-12-08T15:00:00.000Z', { actorId: 'gst_public-1', action: 'kundali_list_viewed', resourceType: 'guest_session' }),
  ];
  try {
    await withServer(async (url) => {
      const headers = makeHeaders('activity-filter-master', 'super_admin');
      const firstPageResponse = await fetch(`${url}?from=2026-12-07&to=2026-12-08&actorRole=user&outcome=success&pageSize=1`, { headers });
      assert.equal(firstPageResponse.status, 200);
      const firstPage = (await firstPageResponse.json()).data;
      assert.deepEqual(firstPage.items.map((item) => item.id), ['event-latest']);
      assert.deepEqual(firstPage.pagination, { page: 1, pageSize: 1, totalItems: 2, totalPages: 2 });

      const secondPageResponse = await fetch(`${url}?from=2026-12-07&to=2026-12-08&actorRole=user&outcome=success&pageSize=1&page=2`, { headers });
      const secondPage = (await secondPageResponse.json()).data;
      assert.deepEqual(secondPage.items.map((item) => item.id), ['event-first']);

      const searchResponse = await fetch(`${url}?search=jyotisha`, { headers });
      const search = (await searchResponse.json()).data;
      assert.deepEqual(search.items.map((item) => item.id), ['event-latest']);

      const guestRoleResponse = await fetch(`${url}?actorRole=guest`, { headers });
      assert.deepEqual((await guestRoleResponse.json()).data.items.map((item) => item.id), ['event-guest-read']);
      const guestTypeResponse = await fetch(`${url}?type=get:guest`, { headers });
      assert.deepEqual((await guestTypeResponse.json()).data.items.map((item) => item.id), ['event-guest-read']);

      const clampedResponse = await fetch(`${url}?pageSize=500`, { headers });
      assert.equal((await clampedResponse.json()).data.pagination.pageSize, 100);

      const invalidResponse = await fetch(`${url}?page=0`, { headers });
      assert.equal(invalidResponse.status, 400);
    });
  } finally {
    memoryStore.activityLogs = previous;
  }
});

test('activity recorder permits guest reads and only allowlisted account report reads', () => {
  const previous = memoryStore.activityLogs;
  memoryStore.activityLogs = [];
  try {
    const guestEvent = recordLocalMutationActivity({
      method: 'GET', routeGroup: 'guest', actorRole: 'guest', actorId: 'gst_public-1',
      action: 'kundali_opened', resourceType: 'jyotisha_report', resourceId: 'jy_report-1', statusCode: 200,
    });
    assert.equal(guestEvent.method, 'GET');
    assert.equal(guestEvent.type, 'get:guest');
    const accountRead = recordLocalUserReportReadActivity({
      method: 'GET', routeGroup: 'users', actorRole: 'user', actorId: 'user-1',
      action: 'kundali_opened', resourceType: 'jyotisha_report', resourceId: 'jy_report-1', statusCode: 200,
      body: { birthDate: 'must-not-persist' },
    });
    assert.equal(accountRead.type, 'get:users');
    assert.equal(accountRead.actorId, 'user-1');
    assert.equal(new ActivityEvent(accountRead).validateSync(), undefined);
    assert.equal(Object.hasOwn(accountRead, 'body'), false);
    assert.equal(recordLocalUserReportReadActivity({ method: 'GET', routeGroup: 'users', actorRole: 'user', actorId: 'user-1', action: 'profile_viewed', statusCode: 200 }), null);
    assert.equal(recordLocalMutationActivity({ method: 'GET', routeGroup: 'users', actorRole: 'user', actorId: 'user-1', action: 'kundali_opened', statusCode: 200 }), null);
    assert.equal(new ActivityEvent(guestEvent).validateSync(), undefined);
  } finally {
    memoryStore.activityLogs = previous;
  }
});
