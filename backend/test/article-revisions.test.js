import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import app from '../src/app.js';
import { memoryStore } from '../src/utils/seedData.js';
import { initializeLocalStore } from '../src/utils/localStore.js';
import { ensureArticleRevisionBaseline } from '../src/services/article-revision.service.js';
import { signAccessToken } from '../src/utils/jwt.js';

const legacyArticle = {
  _id: 'legacy-revision-article',
  slug: 'legacy-revision-article',
  title: { en: 'Legacy title' },
  summary: { en: 'Legacy summary' },
  body: { en: 'Legacy content before history was enabled.' },
  moduleType: 'blog',
  newsLane: 'astrology_news',
  categoryLabel: 'Test only',
  author: 'legacy-author-id',
  authorName: 'Legacy Author',
  sourceReferences: [],
  contentRights: { basis: 'unknown' },
  tags: [],
  readingTimeMinutes: 5,
  status: 'draft',
  accessPolicy: { anyOf: ['public'] },
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

test('article revisions preserve old content, enforce assigned workspace reads, and survive deletion and SQLite migration', async (t) => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'veda-article-revisions-'));
  const databasePath = path.join(directory, 'revisions.sqlite');
  process.env.VEDA_LOCAL_DB_PATH = databasePath;

  const oldDatabase = new DatabaseSync(databasePath);
  oldDatabase.exec(`CREATE TABLE application_state (
    id INTEGER PRIMARY KEY CHECK (id = 1), payload TEXT NOT NULL, updated_at TEXT NOT NULL
  )`);
  oldDatabase.prepare('INSERT INTO application_state (id, payload, updated_at) VALUES (1, ?, ?)')
    .run(JSON.stringify({ _localStateVersion: 13, articles: [legacyArticle] }), new Date().toISOString());
  oldDatabase.close();

  initializeLocalStore();
  assert.equal(memoryStore.articles.some((article) => article._id === legacyArticle._id), true, 'migration must preserve existing article data');
  assert.deepEqual(memoryStore.articleRevisions, [], 'migration adds an empty history collection without inventing revisions');

  const master = {
    _id: 'revision-master-fixture', fullName: 'Revision Master', email: 'revision-master@example.test',
    role: 'super_admin', isActive: true, authVersion: 0,
  };
  const ordinaryAdmin = {
    _id: 'revision-admin-fixture', fullName: 'Ordinary Admin', email: 'revision-admin@example.test',
    role: 'admin', isActive: true, authVersion: 0,
    adminAccess: { workspaces: ['astrology-news'], permissions: ['content.astrology-news.read'] },
  };
  const unrelatedNewsAdmin = {
    _id: 'revision-religious-admin-fixture', fullName: 'Religious News Reader', email: 'revision-religious-admin@example.test',
    role: 'admin', isActive: true, authVersion: 0,
    adminAccess: { workspaces: ['religious-news'], permissions: ['content.religious-news.read'] },
  };
  const reader = {
    _id: 'revision-reader-fixture', fullName: 'Revision Reader', email: 'revision-reader@example.test',
    role: 'user', isActive: true, authVersion: 0,
  };
  memoryStore.users.push(master, ordinaryAdmin, unrelatedNewsAdmin, reader);
  await ensureArticleRevisionBaseline(legacyArticle, master);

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
  const unrelatedNewsHeaders = headersFor(unrelatedNewsAdmin);
  const readerHeaders = headersFor(reader);

  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    memoryStore.users = memoryStore.users.filter((user) => ![master, ordinaryAdmin, unrelatedNewsAdmin, reader].includes(user));
    memoryStore.articles = memoryStore.articles.filter((article) => article._id !== legacyArticle._id && article.slug !== 'revision-created-test');
    memoryStore.articleRevisions = memoryStore.articleRevisions.filter((revision) => revision.articleId !== legacyArticle._id && revision.snapshot?.slug !== 'revision-created-test');
    rmSync(directory, { recursive: true, force: true });
  });

  const anonymousHistory = await fetch(`${base}/admin/articles/${legacyArticle._id}/revisions`);
  assert.equal(anonymousHistory.status, 401);
  const ordinaryAdminHistory = await fetch(`${base}/admin/articles/${legacyArticle._id}/revisions`, { headers: adminHeaders });
  assert.equal(ordinaryAdminHistory.status, 200, 'an assigned Astrology News reader can view revisions for that lane');
  assert.ok((await ordinaryAdminHistory.json()).data.length > 0);
  const unrelatedNewsHistory = await fetch(`${base}/admin/articles/${legacyArticle._id}/revisions`, { headers: unrelatedNewsHeaders });
  assert.equal(unrelatedNewsHistory.status, 403, 'a Religious News reader cannot view Astrology News revisions');
  const readerHistory = await fetch(`${base}/admin/articles/${legacyArticle._id}/revisions`, { headers: readerHeaders });
  assert.equal(readerHistory.status, 403, 'ordinary users cannot read editorial snapshots');

  const legacyEdit = await fetch(`${base}/admin/articles/${legacyArticle._id}`, {
    method: 'PATCH', headers: masterHeaders,
    body: JSON.stringify({ title: { en: 'Updated legacy title' }, body: { en: 'Updated legacy content.' } }),
  });
  assert.equal(legacyEdit.status, 200);
  assert.equal((await legacyEdit.json()).data.status, 'draft');

  const legacyArchive = await fetch(`${base}/admin/articles/${legacyArticle._id}/review`, {
    method: 'PATCH', headers: masterHeaders, body: JSON.stringify({ status: 'archived' }),
  });
  assert.equal(legacyArchive.status, 200);

  const legacyDelete = await fetch(`${base}/admin/articles/${legacyArticle._id}`, { method: 'DELETE', headers: masterHeaders });
  assert.equal(legacyDelete.status, 200);
  assert.equal(memoryStore.articles.some((article) => article._id === legacyArticle._id), false);

  const legacyHistoryResponse = await fetch(`${base}/admin/articles/${legacyArticle._id}/revisions`, { headers: masterHeaders });
  assert.equal(legacyHistoryResponse.status, 200, 'revision history remains readable after the article record is deleted');
  const legacyHistory = (await legacyHistoryResponse.json()).data;
  assert.deepEqual(legacyHistory.map((revision) => revision.revisionNumber), [1, 2, 3, 4]);
  assert.deepEqual(legacyHistory.map((revision) => revision.action), ['baseline', 'edited', 'archived', 'deleted']);
  assert.equal(legacyHistory[0].snapshot.title.en, 'Legacy title');
  assert.equal(legacyHistory[0].snapshot.body.en, 'Legacy content before history was enabled.');
  assert.equal(legacyHistory[1].snapshot.title.en, 'Updated legacy title');
  assert.equal(legacyHistory[2].snapshot.status, 'archived');
  assert.equal(legacyHistory[3].snapshot.body.en, 'Updated legacy content.');
  assert.ok(legacyHistory.every((revision) => revision.actorId === master._id && revision.actorRole === 'super_admin'));
  assert.ok(legacyHistory.every((revision) => Number.isFinite(Date.parse(revision.createdAt))));

  const create = await fetch(`${base}/admin/articles`, {
    method: 'POST', headers: masterHeaders,
    body: JSON.stringify({
      slug: 'revision-created-test',
      title: { en: 'Revision creation fixture' },
      summary: { en: 'Temporary test-only summary.' },
      body: { en: 'Original test-only draft body.' },
      contentRights: { basis: 'original', translator: 'Test Author' },
    }),
  });
  assert.equal(create.status, 201, JSON.stringify(await create.clone().json()));
  const createdArticle = (await create.json()).data;
  const createdHistoryResponse = await fetch(`${base}/admin/articles/${createdArticle._id}/revisions`, { headers: masterHeaders });
  assert.equal(createdHistoryResponse.status, 200);
  const createdHistory = (await createdHistoryResponse.json()).data;
  assert.equal(createdHistory.length, 1);
  assert.equal(createdHistory[0].action, 'created');
  assert.equal(createdHistory[0].snapshot.body.en, 'Original test-only draft body.');
  assert.equal(createdHistory[0].actorId, master._id, 'actor attribution comes from the authenticated request');

  const forgedActorUpdate = await fetch(`${base}/admin/articles/${createdArticle._id}`, {
    method: 'PATCH', headers: masterHeaders,
    body: JSON.stringify({ title: { en: 'Forged actor attempt' }, actorId: 'attacker-id' }),
  });
  assert.equal(forgedActorUpdate.status, 400, 'client-supplied revision attribution is rejected by strict article validation');

  const editCreated = await fetch(`${base}/admin/articles/${createdArticle._id}`, {
    method: 'PATCH', headers: masterHeaders,
    body: JSON.stringify({ title: { en: 'Edited test title' }, body: { en: 'Edited test-only body.' } }),
  });
  assert.equal(editCreated.status, 200);
  const finalCreatedHistoryResponse = await fetch(`${base}/admin/articles/${createdArticle._id}/revisions`, { headers: masterHeaders });
  const finalCreatedHistory = (await finalCreatedHistoryResponse.json()).data;
  assert.equal(finalCreatedHistory.length, 2);
  assert.equal(finalCreatedHistory[0].snapshot.body.en, 'Original test-only draft body.', 'earlier snapshots remain unchanged after edits');
  assert.equal(finalCreatedHistory[1].snapshot.body.en, 'Edited test-only body.');

  const missingHistory = await fetch(`${base}/admin/articles/missing-revision-article/revisions`, { headers: masterHeaders });
  assert.equal(missingHistory.status, 404);

  const persisted = new DatabaseSync(databasePath);
  const savedState = JSON.parse(persisted.prepare('SELECT payload FROM application_state WHERE id = 1').get().payload);
  persisted.close();
  assert.equal(savedState._localStateVersion, 19);
  assert.equal(savedState.articles.some((article) => article._id === legacyArticle._id), false, 'the deliberate test deletion affects only its temporary database');
  assert.equal(savedState.articleRevisions.some((revision) => revision.articleId === legacyArticle._id && revision.action === 'deleted'), true);
  assert.equal(savedState.articleRevisions.some((revision) => revision.snapshot?.slug === 'revision-created-test' && revision.action === 'created'), true);
  assert.deepEqual(savedState.homepageModuleOrderRevisions, [], 'the v15 migration adds empty homepage history without fabricating changes');
});
