import assert from 'node:assert/strict';
import express from 'express';
import { test } from 'node:test';
import { createActivityAuditMiddleware } from '../src/middleware/activity-audit.middleware.js';

const withAuditServer = async (middleware, callback) => {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    if (req.get('x-test-actor') === 'yes') req.user = { id: 'admin-audit-1', role: 'super_admin', fullName: 'Audit Admin' };
    next();
  });
  app.use(middleware);
  app.patch('/api/v1/admin/articles/:id/review', (req, res) => res.status(req.body.status === 'published' ? 409 : 200).json({ data: { _id: req.params.id, status: req.body.status } }));
  app.patch('/api/v1/admin/articles/:id/approve', (req, res) => res.status(200).json({ data: { _id: req.params.id, status: 'approved' } }));
  app.patch('/api/v1/admin/articles/:id/publish', (req, res) => { res.locals.auditChangedFields = ['publicationDate']; return res.status(200).json({ data: { _id: req.params.id, status: 'published' } }); });
  app.patch('/api/v1/admin/articles/:id/unpublish', (req, res) => res.status(200).json({ data: { _id: req.params.id, status: 'approved' } }));
  app.post('/api/v1/admin/calendar-events/:id/approve', (req, res) => res.status(200).json({ data: { _id: req.params.id, status: 'approved' } }));
  app.post('/api/v1/admin/calendar-events/:id/archive', (req, res) => res.status(200).json({ data: { _id: req.params.id, status: 'archived' } }));
  app.post('/api/v1/admin/assets/:recordType/:recordId', (_req, res) => {
    res.locals.auditAsset = { assetId: '123e4567-e89b-42d3-a456-426614174000', targetRecordType: 'article', targetRecordId: 'article-upload-1', targetField: 'media.imageUrl' };
    return res.status(201).json({ data: { assetId: '123e4567-e89b-42d3-a456-426614174000' } });
  });
  app.post('/api/v1/admin/access-control/templates', (_req, res) => res.status(201).json({ data: { _id: 'role-template-created' } }));
  app.put('/api/v1/admin/access-control/templates/:id', (req, res) => res.status(200).json({ data: { _id: req.params.id } }));
  app.delete('/api/v1/admin/access-control/templates/:id', (req, res) => res.status(200).json({ data: { _id: req.params.id } }));
  app.post('/api/v1/admin/jyotisha-templates', (_req, res) => res.status(201).json({ data: { id: 'jyt-row-v1', templateId: 'jyt-audit', version: 1 } }));
  app.post('/api/v1/admin/jyotisha-templates/:templateId/versions', (req, res) => res.status(201).json({ data: { id: 'jyt-row-v2', templateId: req.params.templateId, version: 2 } }));
  app.patch('/api/v1/admin/jyotisha-templates/:templateId/versions/:version', (_req, res) => res.status(200).json({ data: { id: 'jyt-row-v2', templateId: 'jyt-audit', version: 2 } }));
  app.post('/api/v1/admin/jyotisha-templates/:templateId/versions/:version/publish', (_req, res) => res.status(200).json({ data: { id: 'jyt-row-v2', templateId: 'jyt-audit', version: 2, status: 'published' } }));
  app.post('/api/v1/admin/jyotisha-report-assignments', (_req, res) => res.status(201).json({ data: { id: 'jya-audit-created' } }));
  app.delete('/api/v1/admin/jyotisha-report-assignments/:assignmentId', (req, res) => res.status(200).json({ data: { id: req.params.assignmentId } }));
  app.patch('/api/v1/admin/taxonomy/reorder', (_req, res) => res.status(200).json({ data: [{ _id: 'taxonomy-section-first' }, { _id: 'taxonomy-section-second' }] }));
  app.delete('/api/v1/admin/sacred/bhajans/:id', (req, res) => res.status(200).json({ data: { _id: req.params.id } }));
  app.get('/api/v1/health', (_req, res) => res.status(200).json({ status: 'ok' }));
  app.get('/api/v1/rate-limited/read', (_req, res) => res.status(429).json({ error: 'rate limited' }));
  app.post('/api/v1/rate-limited/write', (_req, res) => res.status(429).json({ error: 'rate limited' }));
  app.post('/api/v1/partial-write-failure', (_req, res) => res.status(500).json({ error: 'write outcome uncertain' }));
  app.post('/api/v1/:routeGroup/:resource?/:action?', (req, res) => {
    if (req.path === '/api/v1/admin/articles') return res.status(201).json({ data: { _id: 'created-article-1' } });
    if (req.path === '/api/v1/auth/login') return res.status(200).json({ data: { user: { _id: 'login-user-1' } } });
    return res.status(202).json({ accepted: true });
  });
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  try {
    await callback(`http://127.0.0.1:${server.address().port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
};

const post = (url, actor = false) => fetch(url, {
  method: 'POST',
  headers: actor ? { 'x-test-actor': 'yes' } : {},
});

const patch = (url, payload, actor = true) => fetch(url, {
  method: 'PATCH',
  headers: { 'content-type': 'application/json', ...(actor ? { 'x-test-actor': 'yes' } : {}) },
  body: JSON.stringify(payload),
});

const mutate = (method, url, payload, actor = true) => fetch(url, {
  method,
  headers: { 'content-type': 'application/json', ...(actor ? { 'x-test-actor': 'yes' } : {}) },
  body: JSON.stringify(payload || {}),
});

test('local snapshots skip reads and rejected unaudited writes while preserving mutation and audit persistence', async () => {
  let persistenceCount = 0;
  const localEvents = [];
  const middleware = createActivityAuditMiddleware({
    nodeEnv: 'production',
    isMongoConnected: () => false,
    isLocalStoreEnabled: () => true,
    persistLocalStore: () => { persistenceCount += 1; },
    recordLocalMutationActivity: (event) => { localEvents.push(event); },
    recordMongoMutationActivity: async () => assert.fail('Mongo audit should not be used in this local fixture'),
    logger: { error: () => {} },
  });

  await withAuditServer(middleware, async (base) => {
    assert.equal((await fetch(`${base}/api/v1/health`)).status, 200);
    assert.equal((await fetch(`${base}/api/v1/rate-limited/read`)).status, 429);
    assert.equal(persistenceCount, 0, 'GET responses, including 429s, do not persist local state');

    assert.equal((await mutate('POST', `${base}/api/v1/rate-limited/write`, {}, false)).status, 429);
    assert.equal(persistenceCount, 0, 'a rejected unaudited write does not persist');

    assert.equal((await post(`${base}/api/v1/admin/articles`, false)).status, 201);
    assert.equal(persistenceCount, 1, 'a successful mutation persists even without an audit actor');

    assert.equal((await mutate('POST', `${base}/api/v1/rate-limited/write`, {}, true)).status, 429);
    assert.equal(persistenceCount, 2, 'a local audit event for a denied mutation is persisted');
    assert.equal((await patch(`${base}/api/v1/admin/articles/article-review-1/review`, { status: 'published' })).status, 409);
    assert.equal(persistenceCount, 3, 'a rejected local audit event remains durable');

    assert.equal((await mutate('PUT', `${base}/api/v1/admin/access-control/templates/role-template-updated`, { name: 'News publisher' })).status, 200);
    assert.equal((await patch(`${base}/api/v1/admin/articles/article-publish-1/publish`, {})).status, 200);
    assert.equal((await mutate('DELETE', `${base}/api/v1/admin/access-control/templates/role-template-deleted`, {})).status, 200);
    assert.equal(persistenceCount, 6, 'PUT, PATCH, and DELETE mutations persist independently');

    assert.equal((await post(`${base}/api/v1/partial-write-failure`, false)).status, 500);
    assert.equal(persistenceCount, 7, 'a server error after a write attempt is persisted in case state changed before failure');
  });

  assert.deepEqual(localEvents.map(({ method, statusCode }) => [method, statusCode]), [
    ['POST', 429], ['PATCH', 409], ['PUT', 200], ['PATCH', 200], ['DELETE', 200],
  ], 'existing local audit behavior is retained for denied and successful mutations');
});

test('application audit middleware records authenticated mutations but excludes auth, guests, and non-persistent operations', async () => {
  const events = [];
  const middleware = createActivityAuditMiddleware({
    nodeEnv: 'production',
    isMongoConnected: () => true,
    isLocalStoreEnabled: () => false,
    persistLocalStore: () => {},
    recordMongoMutationActivity: async (event) => { events.push(event); },
    logger: { error: () => {} },
  });

  await withAuditServer(middleware, async (base) => {
    assert.equal((await post(`${base}/api/v1/admin/articles`, true)).status, 201);
    assert.equal((await post(`${base}/api/v1/admin/articles`)).status, 201, 'unauthenticated writes are not audited');
    assert.equal((await post(`${base}/api/v1/auth/login`, true)).status, 200);
    assert.equal((await post(`${base}/api/v1/auth/logout`, true)).status, 202);
    assert.equal((await patch(`${base}/api/v1/admin/articles/article-review-1/review`, { status: 'published' })).status, 409);
    assert.equal((await patch(`${base}/api/v1/admin/articles/article-approve-1/approve`, {})).status, 200);
    assert.equal((await patch(`${base}/api/v1/admin/articles/article-publish-1/publish?source=review&token=private`, {})).status, 200);
    assert.equal((await patch(`${base}/api/v1/admin/articles/article-unpublish-1/unpublish`, {})).status, 200);
    assert.equal((await mutate('POST', `${base}/api/v1/admin/access-control/templates`, { name: 'News reviewer' })).status, 201);
    assert.equal((await mutate('PUT', `${base}/api/v1/admin/access-control/templates/role-template-updated`, { name: 'News publisher' })).status, 200);
    assert.equal((await mutate('DELETE', `${base}/api/v1/admin/access-control/templates/role-template-deleted`, {})).status, 200);
    assert.equal((await mutate('POST', `${base}/api/v1/admin/jyotisha-templates`, { name: 'Scoped report' })).status, 201);
    assert.equal((await mutate('POST', `${base}/api/v1/admin/jyotisha-templates/jyt-audit/versions`, {})).status, 201);
    assert.equal((await mutate('PATCH', `${base}/api/v1/admin/jyotisha-templates/jyt-audit/versions/2`, { name: 'Scoped report v2' })).status, 200);
    assert.equal((await mutate('POST', `${base}/api/v1/admin/jyotisha-templates/jyt-audit/versions/2/publish`, {})).status, 200);
    assert.equal((await mutate('POST', `${base}/api/v1/admin/jyotisha-report-assignments`, { reportId: 'report-1', recipientType: 'user' })).status, 201);
    assert.equal((await mutate('DELETE', `${base}/api/v1/admin/jyotisha-report-assignments/jya-audit-revoked`, {})).status, 200);
    assert.equal((await mutate('PATCH', `${base}/api/v1/admin/taxonomy/reorder`, { level: 'section', parentId: null, orderedIds: ['taxonomy-section-first', 'taxonomy-section-second'] })).status, 200);
    assert.equal((await mutate('POST', `${base}/api/v1/admin/calendar-events/calendar-event-approval-1/approve`, {})).status, 200);
    assert.equal((await mutate('POST', `${base}/api/v1/admin/calendar-events/calendar-event-archive-1/archive`, {})).status, 200);
    assert.equal((await mutate('DELETE', `${base}/api/v1/admin/sacred/bhajans/bhajan-delete-1`, {})).status, 200);
    assert.equal((await post(`${base}/api/v1/contact`, true)).status, 202, 'public contact submissions are excluded even with optional identity');
    assert.equal((await post(`${base}/api/v1/jyotisha/calculate`, true)).status, 202, 'Jyotisha calculation requests are excluded');
    assert.equal((await post(`${base}/api/v1/calendar/numerology/calculate?birthDate=1990-01-01&name=private`, true)).status, 202, 'authenticated basic numerology calculations are audited');
    assert.equal((await post(`${base}/api/v1/calendar/numerology/advanced?birthDate=1990-01-01&name=private`, true)).status, 202, 'authenticated advanced numerology calculations are audited');
    assert.equal((await post(`${base}/api/v1/admin/ai-interpretation/generate`, true)).status, 202, 'AI generation requests are excluded');
  });

  assert.equal(events.length, 22, 'authenticated mutations, including numerology calculations, template versions and recipient assignments, are recorded');
  assert.deepEqual(events[0], {
    method: 'POST', routeGroup: 'admin', actorRole: 'super_admin', actorId: 'admin-audit-1', actorName: 'Audit Admin', action: 'created', resourceType: 'articles', resourceId: 'created-article-1', changedFields: [], statusCode: 201,
  });
  assert.equal(events[1].routeGroup, 'auth');
  assert.equal(events[1].action, 'login');
  assert.equal(events[1].resourceId, 'login-user-1');
  assert.equal(events[2].action, 'logout');
  assert.equal(events[3].action, 'publication_rejected', 'a rejected legacy publish attempt must not appear as a completed publication');
  assert.equal(events[3].resourceId, 'article-review-1');
  assert.deepEqual(events[3].changedFields, [], 'rejected requests do not claim that record fields changed');
  assert.equal(events[3].statusCode, 409);
  assert.equal(events[4].action, 'approved');
  assert.equal(events[4].resourceId, 'article-approve-1');
  assert.deepEqual(events[4].changedFields, ['status', 'reviewedBy', 'approvedBy', 'approvedAt', 'publishedBy', 'publishedAt', 'isScholarVerified', 'verifiedBy']);
  assert.equal(events[5].action, 'published');
  assert.deepEqual(events[5].changedFields, ['status', 'publishedBy', 'publishedAt', 'publicationDate']);
  assert.equal(events[6].action, 'unpublished');
  assert.deepEqual(events[6].changedFields, ['status', 'publishedBy', 'publishedAt']);
  assert.equal(events[7].action, 'role_template_created');
  assert.equal(events[7].resourceType, 'role_templates');
  assert.equal(events[7].resourceId, 'role-template-created');
  assert.equal(events[8].action, 'role_template_updated');
  assert.equal(events[8].resourceType, 'role_templates');
  assert.equal(events[8].resourceId, 'role-template-updated');
  assert.equal(events[9].action, 'role_template_deleted');
  assert.equal(events[9].resourceType, 'role_templates');
  assert.equal(events[9].resourceId, 'role-template-deleted');
  assert.deepEqual(events.slice(10, 16).map(({ action, resourceType, resourceId }) => [action, resourceType, resourceId]), [
    ['jyotisha_template_created', 'jyotisha_templates', 'jyt-audit-v1'],
    ['jyotisha_template_version_created', 'jyotisha_templates', 'jyt-audit-v2'],
    ['jyotisha_template_draft_updated', 'jyotisha_templates', 'jyt-audit-v2'],
    ['jyotisha_template_version_published', 'jyotisha_templates', 'jyt-audit-v2'],
    ['jyotisha_report_assignment_created', 'jyotisha_report_assignments', 'jya-audit-created'],
    ['jyotisha_report_assignment_revoked', 'jyotisha_report_assignments', 'jya-audit-revoked'],
  ]);
  assert.equal(events[16].resourceType, 'taxonomy');
  assert.equal(events[16].resourceId, 'taxonomy-section-first', 'a root reorder references one affected taxonomy record when no parent exists');
  assert.deepEqual(events[16].changedFields, ['level', 'parentId', 'orderedIds']);
  assert.equal(events[17].action, 'approved');
  assert.equal(events[17].resourceType, 'calendar-events');
  assert.equal(events[17].resourceId, 'calendar-event-approval-1');
  assert.deepEqual(events[17].changedFields, ['status', 'sourceVerified', 'approvedBy', 'approvedAt']);
  assert.equal(events[18].action, 'archived');
  assert.equal(events[18].resourceType, 'calendar-events');
  assert.equal(events[18].resourceId, 'calendar-event-archive-1');
  assert.deepEqual(events[18].changedFields, ['status', 'archivedBy', 'archivedAt']);
  assert.equal(events[19].action, 'deleted');
  assert.equal(events[19].resourceType, 'bhajans');
  assert.equal(events[19].resourceId, 'bhajan-delete-1');
  assert.equal(events[19].statusCode, 200);
  assert.deepEqual(events.slice(-2).map(({ action, routeGroup, resourceType, resourceId, changedFields }) => ({ action, routeGroup, resourceType, resourceId, changedFields })), [
    { action: 'numerology_basic_calculated', routeGroup: 'calendar', resourceType: undefined, resourceId: undefined, changedFields: undefined },
    { action: 'numerology_advanced_calculated', routeGroup: 'calendar', resourceType: undefined, resourceId: undefined, changedFields: undefined },
  ]);
});

test('asset upload audit references the opaque asset and validated target without changing event semantics', async () => {
  const events = [];
  const middleware = createActivityAuditMiddleware({
    nodeEnv: 'production', isMongoConnected: () => true, isLocalStoreEnabled: () => false,
    persistLocalStore: () => {}, recordMongoMutationActivity: async (event) => events.push(event), logger: { error: () => {} },
  });
  await withAuditServer(middleware, async (base) => {
    const response = await post(`${base}/api/v1/admin/assets/article/article-upload-1`, true);
    assert.equal(response.status, 201);
  });
  const event = events.at(-1);
  assert.equal(event.action, 'created');
  assert.equal(event.resourceType, 'assets');
  assert.equal(event.resourceId, '');
  assert.deepEqual({ assetId: event.assetId, targetRecordType: event.targetRecordType, targetRecordId: event.targetRecordId, targetField: event.targetField }, {
    assetId: '123e4567-e89b-42d3-a456-426614174000', targetRecordType: 'article', targetRecordId: 'article-upload-1', targetField: 'media.imageUrl',
  });
});

test('Mongo audit failure is best-effort after response and produces an operational warning', async () => {
  const errors = [];
  const middleware = createActivityAuditMiddleware({
    nodeEnv: 'production',
    isMongoConnected: () => true,
    isLocalStoreEnabled: () => false,
    persistLocalStore: () => {},
    recordMongoMutationActivity: async () => { throw new Error('database unavailable'); },
    logger: { error: (message) => errors.push(message) },
  });

  await withAuditServer(middleware, async (base) => {
    const response = await post(`${base}/api/v1/admin/articles`, true);
    assert.equal(response.status, 201, 'the already-completed business response remains successful');
  });
  assert.deepEqual(errors, ['[Audit] Mongo activity write failed after three attempts; this event may be missing.']);
});
