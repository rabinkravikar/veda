import assert from 'node:assert/strict';
import express from 'express';
import { test } from 'node:test';
import { createActivityAuditMiddleware } from '../src/middleware/activity-audit.middleware.js';

const withAuditServer = async (middleware, callback) => {
  const app = express();
  app.use((req, _res, next) => {
    if (req.get('x-test-actor') === 'yes') req.user = { id: 'admin-audit-1', role: 'super_admin', fullName: 'Audit Admin' };
    next();
  });
  app.use(middleware);
  app.post('/api/v1/:routeGroup/:resource?/:action?', (_req, res) => res.status(202).json({ accepted: true }));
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
    assert.equal((await post(`${base}/api/v1/admin/articles`, true)).status, 202);
    assert.equal((await post(`${base}/api/v1/admin/articles`)).status, 202, 'unauthenticated writes are not audited');
    assert.equal((await post(`${base}/api/v1/auth/login`, true)).status, 202);
    assert.equal((await post(`${base}/api/v1/auth/logout`, true)).status, 202);
    assert.equal((await post(`${base}/api/v1/contact`, true)).status, 202, 'public contact submissions are excluded even with optional identity');
    assert.equal((await post(`${base}/api/v1/jyotisha/calculate`, true)).status, 202, 'Jyotisha calculation requests are excluded');
    assert.equal((await post(`${base}/api/v1/calendar/numerology/calculate`, true)).status, 202, 'basic numerology calculation requests are excluded');
    assert.equal((await post(`${base}/api/v1/calendar/numerology/advanced`, true)).status, 202, 'advanced numerology calculation requests are excluded');
    assert.equal((await post(`${base}/api/v1/admin/ai-interpretation/generate`, true)).status, 202, 'AI generation requests are excluded');
  });

  assert.equal(events.length, 3, 'authenticated admin mutations and successful login/logout are recorded');
  assert.deepEqual(events[0], {
    method: 'POST', routeGroup: 'admin', actorRole: 'super_admin', actorId: 'admin-audit-1', actorName: 'Audit Admin', action: 'created', resourceType: 'articles', resourceId: '', changedFields: [], statusCode: 202,
  });
  assert.equal(events[1].routeGroup, 'auth');
  assert.equal(events[1].action, 'login');
  assert.equal(events[2].action, 'logout');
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
    assert.equal(response.status, 202, 'the already-completed business response remains successful');
  });
  assert.deepEqual(errors, ['[Audit] Mongo activity write failed after three attempts; this event may be missing.']);
});
