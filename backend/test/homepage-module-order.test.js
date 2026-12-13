import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import app from '../src/app.js';
import { HOMEPAGE_MODULE_IDS } from '../src/config/homepage-modules.js';
import { initializeLocalStore } from '../src/utils/localStore.js';
import { memoryStore } from '../src/utils/seedData.js';
import { signAccessToken } from '../src/utils/jwt.js';

const preservedArticle = { _id: 'homepage-migration-preserve', slug: 'homepage-migration-preserve', title: { en: 'Preserve this record' } };

test('homepage order is an allowlisted Master Admin-only setting with immutable audit history and non-destructive migration', async (t) => {
  const originalDbPath = process.env.VEDA_LOCAL_DB_PATH;
  const directory = mkdtempSync(path.join(os.tmpdir(), 'veda-homepage-order-'));
  const databasePath = path.join(directory, 'homepage.sqlite');
  process.env.VEDA_LOCAL_DB_PATH = databasePath;

  const oldDatabase = new DatabaseSync(databasePath);
  oldDatabase.exec(`CREATE TABLE application_state (
    id INTEGER PRIMARY KEY CHECK (id = 1), payload TEXT NOT NULL, updated_at TEXT NOT NULL
  )`);
  oldDatabase.prepare('INSERT INTO application_state (id, payload, updated_at) VALUES (1, ?, ?)')
    .run(JSON.stringify({ _localStateVersion: 14, articles: [preservedArticle] }), new Date().toISOString());
  oldDatabase.close();

  initializeLocalStore();
  assert.deepEqual(memoryStore.homepageModuleOrderRevisions, [], 'migration adds empty history without inventing a new order');
  assert.ok(memoryStore.articles.some((article) => article._id === preservedArticle._id), 'existing content remains unchanged');
  const malformedLegacyRevision = { revisionNumber: 'bad-number', moduleOrder: ['arbitrary-route'], actorId: '', actorRole: 'admin', createdAt: 'not-a-date' };
  memoryStore.homepageModuleOrderRevisions.push(malformedLegacyRevision);

  const master = { _id: 'homepage-master-fixture', fullName: 'Homepage Master', email: 'homepage-master@example.test', role: 'super_admin', isActive: true, authVersion: 0 };
  const ordinaryAdmin = { _id: 'homepage-admin-fixture', fullName: 'Homepage Admin', email: 'homepage-admin@example.test', role: 'admin', isActive: true, authVersion: 0 };
  const reader = { _id: 'homepage-reader-fixture', fullName: 'Homepage Reader', email: 'homepage-reader@example.test', role: 'user', isActive: true, authVersion: 0 };
  memoryStore.users.push(master, ordinaryAdmin, reader);

  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  const base = `http://127.0.0.1:${server.address().port}/api/v1`;
  const headersFor = (user) => ({
    authorization: `Bearer ${signAccessToken({ _id: user._id, email: user.email, role: user.role, fullName: user.fullName })}`,
    'content-type': 'application/json',
  });
  const masterHeaders = headersFor(master);
  const adminHeaders = headersFor(ordinaryAdmin);
  const readerHeaders = headersFor(reader);

  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    memoryStore.users = memoryStore.users.filter((user) => ![master, ordinaryAdmin, reader].includes(user));
    if (originalDbPath === undefined) delete process.env.VEDA_LOCAL_DB_PATH;
    else process.env.VEDA_LOCAL_DB_PATH = originalDbPath;
    rmSync(directory, { recursive: true, force: true });
  });

  const publicInitial = await fetch(`${base}/homepage/module-order`);
  assert.equal(publicInitial.status, 200);
  const publicInitialBody = (await publicInitial.json()).data;
  assert.deepEqual(publicInitialBody.moduleOrder, HOMEPAGE_MODULE_IDS);
  assert.deepEqual(publicInitialBody.visibleModuleIds, HOMEPAGE_MODULE_IDS, 'legacy configuration defaults to all homepage modules visible');
  assert.deepEqual(Object.keys(publicInitialBody), ['moduleOrder', 'visibleModuleIds'], 'public response exposes only safe homepage settings');

  assert.equal((await fetch(`${base}/admin/homepage/module-order`)).status, 401);
  assert.equal((await fetch(`${base}/admin/homepage/module-order`, { headers: adminHeaders })).status, 403);
  assert.equal((await fetch(`${base}/admin/homepage/module-order`, { headers: readerHeaders })).status, 403);
  const adminRead = await fetch(`${base}/admin/homepage/module-order`, { headers: masterHeaders });
  assert.equal(adminRead.status, 200);
  const initialAdminData = (await adminRead.json()).data;
  assert.equal(initialAdminData.modules.length, HOMEPAGE_MODULE_IDS.length);
  assert.deepEqual(initialAdminData.moduleOrder, HOMEPAGE_MODULE_IDS, 'malformed legacy history falls back to the fixed default');
  assert.deepEqual(initialAdminData.visibleModuleIds, HOMEPAGE_MODULE_IDS, 'legacy revisions remain all-visible');
  assert.deepEqual(initialAdminData.history, [], 'malformed entries are not exposed in admin history');

  const reversed = [...HOMEPAGE_MODULE_IDS].reverse();
  const invalidOrders = [
    reversed.slice(1),
    [...reversed.slice(1), 'unknown-route'],
    [reversed[0], ...reversed.slice(1, -1), reversed[0]],
  ];
  for (const moduleOrder of invalidOrders) {
    const invalid = await fetch(`${base}/admin/homepage/module-order`, {
      method: 'PATCH', headers: masterHeaders, body: JSON.stringify({ moduleOrder }),
    });
    assert.equal(invalid.status, 400, 'partial, unknown, and duplicate orders are rejected');
  }
  for (const visibleModuleIds of [['unknown-module'], [HOMEPAGE_MODULE_IDS[0], HOMEPAGE_MODULE_IDS[0]]]) {
    const invalidVisibility = await fetch(`${base}/admin/homepage/module-order`, {
      method: 'PATCH', headers: masterHeaders, body: JSON.stringify({ moduleOrder: reversed, visibleModuleIds }),
    });
    assert.equal(invalidVisibility.status, 400, 'unknown and duplicate visibility IDs are rejected');
  }
  const forged = await fetch(`${base}/admin/homepage/module-order`, {
    method: 'PATCH', headers: masterHeaders, body: JSON.stringify({ moduleOrder: reversed, actorId: 'forged' }),
  });
  assert.equal(forged.status, 400, 'client-supplied audit fields are rejected');

  const deniedWrite = await fetch(`${base}/admin/homepage/module-order`, {
    method: 'PATCH', headers: adminHeaders, body: JSON.stringify({ moduleOrder: reversed }),
  });
  assert.equal(deniedWrite.status, 403);

  const visibleModuleIds = HOMEPAGE_MODULE_IDS.filter((_, index) => index % 2 === 0);
  const saved = await fetch(`${base}/admin/homepage/module-order`, {
    method: 'PATCH', headers: masterHeaders, body: JSON.stringify({ moduleOrder: reversed, visibleModuleIds }),
  });
  assert.equal(saved.status, 200);
  const savedData = (await saved.json()).data;
  assert.deepEqual(savedData.moduleOrder, reversed);
  assert.deepEqual(savedData.visibleModuleIds, visibleModuleIds);
  assert.equal(savedData.revision.revisionNumber, 1);
  assert.deepEqual(savedData.revision.visibleModuleIds, visibleModuleIds);
  assert.equal(savedData.revision.actorId, master._id);
  assert.equal(savedData.revision.actorRole, 'super_admin');
  assert.ok(Number.isFinite(Date.parse(savedData.revision.createdAt)));

  const publicUpdated = await fetch(`${base}/homepage/module-order`);
  const publicUpdatedBody = (await publicUpdated.json()).data;
  assert.deepEqual(publicUpdatedBody.moduleOrder, reversed);
  assert.deepEqual(publicUpdatedBody.visibleModuleIds, visibleModuleIds);
  assert.deepEqual(Object.keys(publicUpdatedBody), ['moduleOrder', 'visibleModuleIds'], 'public config remains free of revision and account metadata');

  const historyResponse = await fetch(`${base}/admin/homepage/module-order`, { headers: masterHeaders });
  const historyData = (await historyResponse.json()).data;
  assert.equal(historyData.history.length, 1);
  assert.deepEqual(historyData.history[0].moduleOrder, reversed);
  assert.deepEqual(historyData.history[0].visibleModuleIds, visibleModuleIds);
  assert.equal(historyData.history[0].actorId, master._id);

  const unchanged = await fetch(`${base}/admin/homepage/module-order`, {
    method: 'PATCH', headers: masterHeaders, body: JSON.stringify({ moduleOrder: reversed }),
  });
  assert.equal(unchanged.status, 200);
  assert.equal((await unchanged.json()).data.revision.revisionNumber, 1, 'saving the same order does not create a false revision');

  const legacyOrderOnlyUpdate = await fetch(`${base}/admin/homepage/module-order`, {
    method: 'PATCH', headers: masterHeaders, body: JSON.stringify({ moduleOrder: HOMEPAGE_MODULE_IDS }),
  });
  assert.equal(legacyOrderOnlyUpdate.status, 200);
  const legacyOrderOnlyData = (await legacyOrderOnlyUpdate.json()).data;
  assert.equal(legacyOrderOnlyData.revision.revisionNumber, 2);
  assert.deepEqual(legacyOrderOnlyData.visibleModuleIds, visibleModuleIds, 'order-only clients preserve current visibility');

  const database = new DatabaseSync(databasePath);
  const persisted = JSON.parse(database.prepare('SELECT payload FROM application_state WHERE id = 1').get().payload);
  database.close();
  assert.equal(persisted._localStateVersion, 23);
  assert.deepEqual(persisted.articles, [preservedArticle], 'migration and config edits preserve existing article records');
  assert.equal(persisted.homepageModuleOrderRevisions.length, 3, 'malformed legacy data is retained rather than destructively rewritten');
  const savedRevision = persisted.homepageModuleOrderRevisions.find((revision) => revision.revisionNumber === 1);
  assert.ok(savedRevision);
  assert.deepEqual(savedRevision.moduleOrder, reversed);
  assert.deepEqual(savedRevision.visibleModuleIds, visibleModuleIds);
  const orderOnlyRevision = persisted.homepageModuleOrderRevisions.find((revision) => revision.revisionNumber === 2);
  assert.ok(orderOnlyRevision);
  assert.deepEqual(orderOnlyRevision.moduleOrder, HOMEPAGE_MODULE_IDS);
  assert.deepEqual(orderOnlyRevision.visibleModuleIds, visibleModuleIds);
  assert.deepEqual(persisted.homepageModuleOrderRevisions.find((revision) => revision.revisionNumber === 'bad-number'), malformedLegacyRevision);
});
