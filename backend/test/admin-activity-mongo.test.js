import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ActivityEvent } from '../src/models/ActivityEvent.model.js';
import { buildMongoActivityFilter, readMongoActivityPage } from '../src/controllers/admin-activity.controller.js';
import { recordMongoMutationActivity } from '../src/services/activity-log.service.js';

const NOW = new Date('2026-12-09T00:00:00.000Z');

const activityFixture = (extra = {}) => ({
  _id: 'activity_mongo_1',
  type: 'patch:articles',
  method: 'PATCH',
  routeGroup: 'articles',
  actorRole: 'super_admin',
  actorId: 'master-admin-1',
  outcome: 'success',
  createdAt: '2026-12-08T12:00:00.000Z',
  ...extra,
});

test('Mongo mutation persistence stores only the allowlisted event metadata', async () => {
  let stored;
  const fakeModel = { create: async (event) => { stored = { ...event }; return stored; } };
  const event = await recordMongoMutationActivity({
    method: 'PATCH', routeGroup: 'articles', actorRole: 'super_admin', actorId: 'master-admin-1', actorName: 'Master Admin', action: 'updated', resourceType: 'article', resourceId: 'article-1', changedFields: ['title', 'passwordHash'],
    statusCode: 204, at: new Date('2026-12-08T12:00:00.000Z'), body: { password: 'private' },
    query: { token: 'private' }, ip: '192.0.2.10',
  }, fakeModel);

  assert.equal(event._id, stored._id);
  assert.deepEqual(Object.keys(stored).sort(), ['_id', 'actorId', 'actorName', 'actorRole', 'action', 'changedFields', 'createdAt', 'method', 'outcome', 'resourceId', 'resourceType', 'routeGroup', 'type'].sort());
  assert.equal(stored.type, 'patch:articles');
  assert.equal(stored.actorId, 'master-admin-1');
  assert.equal(stored.actorName, 'Master Admin');
  assert.deepEqual(stored.changedFields, ['title']);
  assert.equal(stored.resourceId, 'article-1');
  assert.equal(stored.createdAt, '2026-12-08T12:00:00.000Z');
  assert.doesNotMatch(JSON.stringify(stored), /password|private|token|192\.0\.2\.10/);
});

test('Mongo persistence accepts GET only for guest activity and stores no credential or birth inputs', async () => {
  let stored;
  const fakeModel = { create: async (event) => { stored = { ...event }; return stored; } };
  const event = await recordMongoMutationActivity({
    method: 'GET', routeGroup: 'guest', actorRole: 'guest', actorId: 'gst_public-1',
    action: 'kundali_opened', resourceType: 'jyotisha_report', resourceId: 'report-1', statusCode: 200,
    body: { credential: 'private', dateOfBirth: '1996-04-14', exactBirthTime: '07:30' },
  }, fakeModel);
  assert.equal(event.type, 'get:guest');
  assert.equal(stored.actorId, 'gst_public-1');
  assert.equal(stored.action, 'kundali_opened');
  assert.equal(await recordMongoMutationActivity({ method: 'GET', routeGroup: 'users', actorRole: 'user', actorId: 'user-1', statusCode: 200 }, fakeModel), null);
  assert.doesNotMatch(JSON.stringify(stored), /private|1996-04-14|07:30|credential|dateOfBirth|exactBirthTime/i);
});

test('Mongo activity query is retention-bounded, filterable, paginated, and projects no extra fields', async () => {
  const filters = {
    from: Date.parse('2026-12-08T00:00:00.000Z'),
    to: Date.parse('2026-12-08T23:59:59.999Z'),
    actorRole: 'super_admin',
    outcome: 'success',
    routeGroup: 'articles',
    type: 'patch:articles',
    search: 'actor.*-1',
  };
  const mongoFilter = buildMongoActivityFilter(filters, NOW);
  assert.equal(mongoFilter.createdAt.$gte.toISOString(), '2026-12-08T00:00:00.000Z');
  assert.equal(mongoFilter.createdAt.$lte.toISOString(), '2026-12-08T23:59:59.999Z');
  assert.equal(mongoFilter.method, 'PATCH');
  assert.equal(mongoFilter.routeGroup, 'articles');
  assert.equal(mongoFilter.actorRole, 'super_admin');
  assert.equal(mongoFilter.outcome, 'success');
  assert.ok(mongoFilter.$or.every((condition) => Object.values(condition)[0] instanceof RegExp));
  assert.ok(mongoFilter.$or[4].actorId.test('actor.*-1'));
  assert.ok(!mongoFilter.$or[4].actorId.test('actorXYZ-1'), 'search text must not become a regex wildcard');

  const guestFilter = buildMongoActivityFilter({ actorRole: 'guest', type: 'get:guest' }, NOW);
  assert.equal(guestFilter.actorRole, 'guest');
  assert.equal(guestFilter.method, 'GET');
  assert.equal(guestFilter.routeGroup, 'guest');

  const calls = {};
  const queryChain = {
    sort(value) { calls.sort = value; return this; },
    skip(value) { calls.skip = value; return this; },
    limit(value) { calls.limit = value; return this; },
    lean() { return Promise.resolve([activityFixture({ body: { password: 'private' }, email: 'private@example.test', ip: '192.0.2.2' })]); },
  };
  const fakeModel = {
    find(filter) { calls.filter = filter; return queryChain; },
    countDocuments(filter) { assert.deepEqual(filter, calls.filter); return Promise.resolve(13); },
  };
  const result = await readMongoActivityPage({ filters, page: 2, pageSize: 5, ActivityEventModel: fakeModel, now: NOW });

  assert.deepEqual(calls.sort, { createdAt: -1, _id: -1 });
  assert.equal(calls.skip, 5);
  assert.equal(calls.limit, 5);
  assert.equal(result.totalItems, 13);
  assert.deepEqual(result.items, [{
    id: 'activity_mongo_1', type: 'patch:articles', method: 'PATCH', routeGroup: 'articles',
    actorRole: 'super_admin', actorId: 'master-admin-1', actorName: '', action: '', resourceType: '', resourceId: null, changedFields: [], outcome: 'success', createdAt: '2026-12-08T12:00:00.000Z',
  }]);
  assert.doesNotMatch(JSON.stringify(result), /private@example\.test|password|192\.0\.2\.2/);
});

test('ActivityEvent schema is strict and expires audit records after 90 days', () => {
  assert.equal(ActivityEvent.schema.options.strict, 'throw');
  const ttlIndex = ActivityEvent.schema.indexes().find(([keys, options]) => keys.createdAt === 1 && options.expireAfterSeconds === 90 * 24 * 60 * 60);
  assert.ok(ttlIndex);
  assert.throws(() => new ActivityEvent({ email: 'must-not-be-stored' }), /email|strict/i);
});

test('Mongo audit writes retry twice after transient failures and then succeed', async () => {
  let attempts = 0;
  const fakeModel = {
    create: async (event) => {
      attempts += 1;
      if (attempts < 3) throw new Error('temporary write failure');
      return event;
    },
  };
  const event = await recordMongoMutationActivity({ method: 'POST', routeGroup: 'admin', actorRole: 'super_admin', actorId: 'admin-1', statusCode: 201 }, fakeModel);
  assert.equal(attempts, 3);
  assert.equal(event.type, 'post:admin');
});

test('Mongo audit writes report persistent failure after three attempts', async () => {
  let attempts = 0;
  const fakeModel = { create: async () => { attempts += 1; throw new Error('database unavailable'); } };
  await assert.rejects(
    recordMongoMutationActivity({ method: 'DELETE', routeGroup: 'admin', actorRole: 'super_admin', actorId: 'admin-1', statusCode: 503 }, fakeModel),
    /database unavailable/,
  );
  assert.equal(attempts, 3);
});
