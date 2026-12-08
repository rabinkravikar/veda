import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import app from '../src/app.js';
import { memoryStore } from '../src/utils/seedData.js';
import { initializeLocalStore } from '../src/utils/localStore.js';
import { signAccessToken } from '../src/utils/jwt.js';

const oldScripture = {
  _id: 'preserved-revision-scripture', slug: 'preserved-revision-scripture',
  title: { en: 'Preserve existing record' }, status: 'draft',
};

test('sacred-content revisions preserve history, enforce Master Admin reads, and survive deletion and SQLite migration', async (t) => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'content-revisions-'));
  const databasePath = path.join(directory, 'revisions.sqlite');
  const originalDbPath = process.env.VEDA_LOCAL_DB_PATH;
  const saved = Object.fromEntries(['users', 'scriptures', 'shlokas', 'mantras', 'bhajans', 'pujas', 'contentRevisions'].map((key) => [key, memoryStore[key]]));
  process.env.VEDA_LOCAL_DB_PATH = databasePath;

  const oldDatabase = new DatabaseSync(databasePath);
  oldDatabase.exec('CREATE TABLE application_state (id INTEGER PRIMARY KEY CHECK (id = 1), payload TEXT NOT NULL, updated_at TEXT NOT NULL)');
  oldDatabase.prepare('INSERT INTO application_state (id, payload, updated_at) VALUES (1, ?, ?)')
    .run(JSON.stringify({ _localStateVersion: 17, scriptures: [oldScripture] }), new Date().toISOString());
  oldDatabase.close();

  initializeLocalStore();
  assert.deepEqual(memoryStore.contentRevisions, [], 'migration adds an empty history collection without fabricating revisions');
  assert.ok(memoryStore.scriptures.some((item) => item._id === oldScripture._id), 'existing records remain intact');
  memoryStore.shlokas = [];
  memoryStore.mantras = [];
  memoryStore.bhajans = [];
  memoryStore.pujas = [];
  memoryStore.contentRevisions = [];

  const master = { _id: 'content-revision-master', email: 'content-master@example.test', fullName: 'History Master', role: 'super_admin', isActive: true, authVersion: 0 };
  const admin = { _id: 'content-revision-admin', email: 'content-admin@example.test', fullName: 'Ordinary Admin', role: 'admin', isActive: true, authVersion: 0 };
  const reader = { _id: 'content-revision-reader', email: 'content-reader@example.test', fullName: 'Reader', role: 'user', isActive: true, authVersion: 0 };
  memoryStore.users = [master, admin, reader];

  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  const base = `http://127.0.0.1:${server.address().port}/api/v1`;
  const headersFor = (user) => ({
    authorization: `Bearer ${signAccessToken({ _id: user._id, email: user.email, role: user.role, fullName: user.fullName })}`,
    'content-type': 'application/json',
  });
  const masterHeaders = headersFor(master);
  const adminHeaders = headersFor(admin);
  const readerHeaders = headersFor(reader);
  const collectionPath = '/admin/sacred/scriptures';
  const request = (url, method = 'GET', headers, body) => fetch(`${base}${url}`, {
    method,
    headers: headers || {},
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    for (const [key, value] of Object.entries(saved)) memoryStore[key] = value;
    if (originalDbPath === undefined) delete process.env.VEDA_LOCAL_DB_PATH;
    else process.env.VEDA_LOCAL_DB_PATH = originalDbPath;
    rmSync(directory, { recursive: true, force: true });
  });

  const missing = await request(`${collectionPath}/missing-content/revisions`, 'GET', masterHeaders);
  assert.equal(missing.status, 404);
  const noAuth = await request(`${collectionPath}/missing-content/revisions`);
  assert.equal(noAuth.status, 401);
  assert.equal((await request(`${collectionPath}/missing-content/revisions`, 'GET', adminHeaders)).status, 403);
  assert.equal((await request(`${collectionPath}/missing-content/revisions`, 'GET', readerHeaders)).status, 403);

  const createBody = {
    slug: 'history-test-scripture',
    title: { en: 'History test Scripture' },
    tradition: 'Smriti',
    classification: 'Other',
    description: { en: 'Temporary metadata for revision-history regression coverage.' },
    totalChapters: 1,
    totalVerses: 1,
    chapters: [{ number: 1, title: { en: 'Test chapter' }, summary: { en: 'Temporary test summary.' }, versesCount: 1 }],
    sourceReferences: ['Test-only fixture reference; not a real citation.'],
    accessPolicy: { anyOf: ['public'] },
  };
  const createdResponse = await request(collectionPath, 'POST', masterHeaders, createBody);
  assert.equal(createdResponse.status, 201, await createdResponse.clone().text());
  const created = (await createdResponse.json()).data;
  const revisionsUrl = `${collectionPath}/${created._id}/revisions`;
  const initialHistory = (await (await request(revisionsUrl, 'GET', masterHeaders)).json()).data;
  assert.equal(initialHistory.length, 1);
  assert.equal(initialHistory[0].action, 'created');
  assert.equal(initialHistory[0].snapshot.title.en, 'History test Scripture');
  assert.equal(initialHistory[0].actorId, master._id);

  const edit = await request(`${collectionPath}/${created._id}`, 'PATCH', masterHeaders, {
    description: { en: 'Updated temporary metadata; history should preserve the earlier description.' },
  });
  assert.equal(edit.status, 200);
  const edited = (await edit.json()).data;
  assert.equal(edited.status, 'draft');

  const rights = await request(`${collectionPath}/${created._id}/rights-review`, 'PATCH', masterHeaders, {
    status: 'reviewed',
    sourceEdition: 'Temporary test edition; not a real source.',
    licenseBasis: 'Test-only human assertion for regression coverage, not a legal determination.',
    note: 'Temporary test review; not legal or source verification.',
  });
  assert.equal(rights.status, 200, await rights.clone().text());

  const publish = await request(`${collectionPath}/${created._id}/review`, 'PATCH', masterHeaders, { status: 'published' });
  assert.equal(publish.status, 200, await publish.clone().text());
  const archive = await request(`${collectionPath}/${created._id}/review`, 'PATCH', masterHeaders, { status: 'archived' });
  assert.equal(archive.status, 200);
  const deletion = await request(`${collectionPath}/${created._id}`, 'DELETE', masterHeaders);
  assert.equal(deletion.status, 200);
  assert.equal(memoryStore.scriptures.some((item) => item._id === created._id), false);

  const historyResponse = await request(revisionsUrl, 'GET', masterHeaders);
  assert.equal(historyResponse.status, 200, 'history remains readable after the content record is deleted');
  const history = (await historyResponse.json()).data;
  assert.deepEqual(history.map((revision) => revision.revisionNumber), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(history.map((revision) => revision.action), ['created', 'edited', 'rights-reviewed', 'published', 'archived', 'deleted']);
  assert.equal(history[0].snapshot.description.en, 'Temporary metadata for revision-history regression coverage.');
  assert.equal(history[1].snapshot.description.en, 'Updated temporary metadata; history should preserve the earlier description.');
  assert.equal(history[4].snapshot.status, 'archived');
  assert.equal(history[5].snapshot.status, 'archived');
  assert.ok(history.every((revision) => revision.actorId === master._id && revision.actorRole === 'super_admin'));
  assert.ok(history.every((revision) => Number.isFinite(Date.parse(revision.createdAt))));
  assert.equal(Object.hasOwn(history[0].snapshot, '_id'), false, 'record identifiers are kept in the indexed metadata, not duplicated in snapshots');

  const persistedDb = new DatabaseSync(databasePath);
  const persisted = JSON.parse(persistedDb.prepare('SELECT payload FROM application_state WHERE id = 1').get().payload);
  persistedDb.close();
  assert.equal(persisted._localStateVersion, 17);
  assert.ok(persisted.scriptures.some((item) => item._id === oldScripture._id), 'the migration preserves the pre-existing test record');
  assert.equal(persisted.contentRevisions.length, 6);
  assert.equal(persisted.contentRevisions.at(-1).action, 'deleted');
});
