import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import app from '../src/app.js';
import { assertValidMongoArticleDraftId } from '../src/controllers/knowledge.controller.js';
import { initializeLocalStore } from '../src/utils/localStore.js';
import { memoryStore } from '../src/utils/seedData.js';
import { signAccessToken } from '../src/utils/jwt.js';

test('Mongo draft IDs are rejected as client errors before a cast query', () => {
  assert.throws(() => assertValidMongoArticleDraftId('not-an-object-id'), (error) => error.statusCode === 400 && /Invalid article draft ID/.test(error.message));
  assert.doesNotThrow(() => assertValidMongoArticleDraftId('507f1f77bcf86cd799439011'));
});

test('content editors can create and edit only their own private article drafts', async (t) => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'veda-editorial-api-'));
  process.env.VEDA_LOCAL_DB_PATH = path.join(directory, 'editorial.sqlite');
  initializeLocalStore();
  const taxonomyNodes = [
    ['editorial-tax-astro-root', 'section', 'astrology', null],
    ['editorial-tax-astro-subsection', 'subsection', 'jyotisha-topics', 'editorial-tax-astro-root'],
    ['editorial-tax-astro-category', 'category', 'graha', 'editorial-tax-astro-subsection'],
    ['editorial-tax-astro-subcategory', 'subcategory', 'planetary-knowledge', 'editorial-tax-astro-category'],
    ['editorial-tax-astro-topic', 'topic', 'jupiter', 'editorial-tax-astro-subcategory'],
    ['editorial-tax-other-root', 'section', 'vedic-knowledge', null],
    ['editorial-tax-other-subsection', 'subsection', 'philosophy', 'editorial-tax-other-root'],
    ['editorial-tax-other-category', 'category', 'vedanta', 'editorial-tax-other-subsection'],
    ['editorial-tax-other-subcategory', 'subcategory', 'upanishads', 'editorial-tax-other-category'],
    ['editorial-tax-other-topic', 'topic', 'isha-upanishad', 'editorial-tax-other-subcategory'],
  ].map(([id, level, slug, parentId]) => ({ _id: id, level, slug, parentId, isActive: true, name: { en: slug } }));
  memoryStore.contentTaxonomyNodes.push(...taxonomyNodes);
  const users = [
    { _id: 'editorial-editor-a', fullName: 'Editor A', email: 'editor-a@example.test', role: 'content_editor', isActive: true, adminAccess: { workspaces: ['articles'], permissions: ['content.articles.read', 'content.articles.create', 'content.articles.edit'] } },
    { _id: 'editorial-editor-b', fullName: 'Editor B', email: 'editor-b@example.test', role: 'vedic_scholar', isActive: true },
    { _id: 'editorial-reader', fullName: 'Reader', email: 'reader@example.test', role: 'user', isActive: true },
    { _id: 'editorial-admin', fullName: 'Administrator', email: 'admin@example.test', role: 'admin', isActive: true },
    { _id: 'editorial-astrologer', fullName: 'Astrologer Editor', email: 'astrologer-editor@example.test', role: 'astrologer', isActive: true, adminAccess: { workspaces: ['astrology-knowledge'], permissions: ['content.astrology-knowledge.read', 'content.astrology-knowledge.create', 'content.astrology-knowledge.edit'] } },
  ];
  memoryStore.users.push(...users);
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  const base = `http://127.0.0.1:${server.address().port}/api/v1`;
  const headers = (user) => ({ authorization: `Bearer ${signAccessToken({ _id: user._id, email: user.email, role: user.role, fullName: user.fullName })}`, 'content-type': 'application/json' });
  const article = {
    slug: 'owned-editorial-draft', title: { en: 'Owned Draft', ne: 'सुरक्षित लेख', hi: 'सुरक्षित लेख', sa: 'रक्षितलेखः' },
    summary: { en: 'Private draft summary.', ne: 'निजी सारांश।', hi: 'निजी सारांश।', sa: 'गोप्यसारांशः।' },
    body: { en: 'Private draft body.', ne: 'निजी लेख।', hi: 'निजी लेख।', sa: 'गोप्यलेखः।' },
    moduleType: 'blog', tags: [], readingTimeMinutes: 3, accessPolicy: { anyOf: ['public'] },
  };
  const astrologyDraft = { ...article, slug: 'owned-astrology-knowledge-draft', moduleType: 'astrology_knowledge', jyotishaType: 'general', taxonomyTopicId: 'editorial-tax-astro-topic' };
  const publishedByEditor = { _id: 'editorial-published-owned', slug: 'editorial-published-owned', author: users[0]._id, status: 'published', title: { en: 'Previously published article' } };
  const archivedByEditor = { _id: 'editorial-archived-owned', slug: 'editorial-archived-owned', author: users[0]._id, status: 'archived', title: { en: 'Archived article' } };
  memoryStore.articles.push(publishedByEditor, archivedByEditor);
  let createdId;
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    memoryStore.users = memoryStore.users.filter((user) => !users.includes(user));
    memoryStore.articles = memoryStore.articles.filter((item) => ![article.slug, astrologyDraft.slug, publishedByEditor.slug, archivedByEditor.slug].includes(item.slug));
    memoryStore.contentTaxonomyNodes = memoryStore.contentTaxonomyNodes.filter((node) => !taxonomyNodes.includes(node));
    rmSync(directory, { recursive: true, force: true });
  });

  const denied = await fetch(`${base}/knowledge/articles/drafts`, { method: 'POST', headers: headers(users[2]), body: JSON.stringify(article) });
  assert.equal(denied.status, 403);
  const deniedUnassignedEditor = await fetch(`${base}/knowledge/articles/drafts`, { method: 'POST', headers: headers(users[1]), body: JSON.stringify({ ...article, slug: 'unassigned-editor-draft' }) });
  assert.equal(deniedUnassignedEditor.status, 403, 'a generic editorial role without an explicit workspace assignment cannot create drafts');
  const created = await fetch(`${base}/knowledge/articles/drafts`, { method: 'POST', headers: headers(users[0]), body: JSON.stringify(article) });
  assert.equal(created.status, 201);
  const draft = (await created.json()).data;
  createdId = draft._id;
  assert.equal(draft.author, users[0]._id);
  assert.equal(draft.status, 'draft');
  assert.equal(draft.title.ne, 'सुरक्षित लेख');
  assert.equal(draft.title.hi, 'सुरक्षित लेख');
  assert.equal(draft.title.sa, 'रक्षितलेखः');
  assert.equal(draft.summary.sa, 'गोप्यसारांशः।');
  assert.equal(draft.body.ne, 'निजी लेख।');

  const ownList = await fetch(`${base}/knowledge/articles/drafts/mine`, { headers: headers(users[0]) });
  const ownDrafts = (await ownList.json()).data;
  assert.equal(ownDrafts.some((item) => item._id === createdId), true);
  assert.equal(ownDrafts.some((item) => item._id === publishedByEditor._id || item._id === archivedByEditor._id), false);
  const otherList = await fetch(`${base}/knowledge/articles/drafts/mine`, { headers: headers(users[1]) });
  assert.equal((await otherList.json()).data.length, 0);
  const crossEdit = await fetch(`${base}/knowledge/articles/drafts/${createdId}`, { method: 'PATCH', headers: headers(users[1]), body: JSON.stringify({ summary: { en: 'Attempted cross-account edit.' } }) });
  assert.equal(crossEdit.status, 404);
  const ownEdit = await fetch(`${base}/knowledge/articles/drafts/${createdId}`, { method: 'PATCH', headers: headers(users[0]), body: JSON.stringify({ summary: { en: 'Updated private draft.' } }) });
  assert.equal(ownEdit.status, 200);
  assert.equal((await ownEdit.json()).data.status, 'draft');
  users[0].adminAccess = { workspaces: [], permissions: [] };
  const revokedEdit = await fetch(`${base}/knowledge/articles/drafts/${createdId}`, { method: 'PATCH', headers: headers(users[0]), body: JSON.stringify({ summary: { en: 'Edit after revocation.' } }) });
  assert.equal(revokedEdit.status, 403, 'revoking the editor assignment blocks edits to an existing owned draft');
  const hiddenAfterRevocation = await fetch(`${base}/knowledge/articles/drafts/mine`, { headers: headers(users[0]) });
  assert.deepEqual((await hiddenAfterRevocation.json()).data, [], 'revoked workspace access hides the editor draft list');
  users[0].adminAccess = { workspaces: ['articles'], permissions: ['content.articles.read', 'content.articles.create', 'content.articles.edit'] };
  const editorPublish = await fetch(`${base}/admin/articles/${createdId}/review`, { method: 'PATCH', headers: headers(users[0]), body: JSON.stringify({ status: 'published' }) });
  assert.equal(editorPublish.status, 403);
  const stillPrivate = await fetch(`${base}/knowledge/articles/${article.slug}`);
  assert.equal(stillPrivate.status, 404);
  const astrologerCreated = await fetch(`${base}/knowledge/articles/drafts`, { method: 'POST', headers: headers(users[4]), body: JSON.stringify(astrologyDraft) });
  assert.equal(astrologerCreated.status, 201, await astrologerCreated.clone().text());
  const astrologerDraft = (await astrologerCreated.json()).data;
  const astrologerDraftId = astrologerDraft._id;
  assert.equal(astrologerDraft.contentPath.section, 'astrology', 'the assigned Astrology topic supplies its canonical branch path');
  const crossBranchAstrologerCreate = await fetch(`${base}/knowledge/articles/drafts`, {
    method: 'POST', headers: headers(users[4]),
    body: JSON.stringify({ ...astrologyDraft, slug: 'owned-astrology-cross-branch', taxonomyTopicId: 'editorial-tax-other-topic' }),
  });
  assert.equal(crossBranchAstrologerCreate.status, 403, 'an Astrology-only contributor cannot create a draft under an unrelated taxonomy root');
  const crossBranchAstrologerEdit = await fetch(`${base}/knowledge/articles/drafts/${astrologerDraftId}`, {
    method: 'PATCH', headers: headers(users[4]), body: JSON.stringify({ taxonomyTopicId: 'editorial-tax-other-topic' }),
  });
  assert.equal(crossBranchAstrologerEdit.status, 403, 'an Astrology-only contributor cannot move a draft into another taxonomy branch');
  const astrologerDrafts = await fetch(`${base}/knowledge/articles/drafts/mine`, { headers: headers(users[4]) });
  assert.ok((await astrologerDrafts.json()).data.some((item) => item._id === astrologerDraftId), 'assigned Jyotisha workspace can list its own draft');
  const deniedGeneralDraft = await fetch(`${base}/knowledge/articles/drafts`, { method: 'POST', headers: headers(users[4]), body: JSON.stringify({ ...article, slug: 'unassigned-general-draft' }) });
  assert.equal(deniedGeneralDraft.status, 403, 'the Jyotisha assignment cannot create a general article draft');
  const astrologerEdit = await fetch(`${base}/knowledge/articles/drafts/${astrologerDraftId}`, { method: 'PATCH', headers: headers(users[4]), body: JSON.stringify({ summary: { en: 'Updated by assigned astrologer.' } }) });
  assert.equal(astrologerEdit.status, 200, 'assigned Jyotisha workspace can edit its own draft');
  assert.ok(createdId);
});
