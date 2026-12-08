import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import app from '../src/app.js';
import { memoryStore } from '../src/utils/seedData.js';
import { initializeLocalStore } from '../src/utils/localStore.js';
import { signAccessToken } from '../src/utils/jwt.js';

test('Religious News and Astrology News have immutable Article lanes separate from Jyotisha Knowledge', async (t) => {
  const previousDbPath = process.env.VEDA_LOCAL_DB_PATH;
  const directory = mkdtempSync(path.join(os.tmpdir(), 'veda-news-lanes-'));
  process.env.VEDA_LOCAL_DB_PATH = path.join(directory, 'news.sqlite');
  initializeLocalStore();
  const admin = { _id: 'news-lane-master-fixture', fullName: 'News Lane Master', email: 'news-lane-master@example.test', role: 'super_admin', isActive: true, authVersion: 0, memberships: [] };
  const editor = { _id: 'news-lane-editor-fixture', fullName: 'News Lane Editor', email: 'news-lane-editor@example.test', role: 'content_editor', isActive: true, authVersion: 0, memberships: [] };
  memoryStore.users.push(admin, editor);
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  const base = `http://127.0.0.1:${server.address().port}/api/v1`;
  const headersFor = (user) => ({ authorization: `Bearer ${signAccessToken({ _id: user._id, email: user.email, role: user.role, fullName: user.fullName })}`, 'content-type': 'application/json' });
  const adminHeaders = headersFor(admin);
  const editorHeaders = headersFor(editor);
  const slugs = new Set(['news-lane-religious-fixture', 'news-lane-astrology-fixture', 'news-lane-jyotisha-fixture', 'news-lane-editor-fixture']);
  const ids = new Set();
  const article = (slug, title, newsLane, moduleType = 'blog') => ({
    slug, title: { en: title }, summary: { en: 'Temporary lane-isolation fixture.' },
    body: { en: 'boundarysignal is a temporary test phrase; this is not Jyotisha analysis.' },
    moduleType, ...(newsLane === undefined ? {} : { newsLane }), categoryLabel: 'Test-only editorial content',
    sourceReferences: ['Fixture source; not a real citation.'], contentRights: { basis: 'original', translator: 'Test fixture editor' },
    accessPolicy: { anyOf: ['public'] },
  });
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    memoryStore.users = memoryStore.users.filter((user) => user !== admin && user !== editor);
    memoryStore.articles = memoryStore.articles.filter((item) => !slugs.has(item.slug));
    memoryStore.articleRevisions = memoryStore.articleRevisions.filter((item) => !ids.has(String(item.articleId)) && !slugs.has(item.snapshot?.slug));
    if (previousDbPath === undefined) delete process.env.VEDA_LOCAL_DB_PATH;
    else process.env.VEDA_LOCAL_DB_PATH = previousDbPath;
    rmSync(directory, { recursive: true, force: true });
  });
  const create = async (payload, pathName = '/admin/articles', headers = adminHeaders) => {
    const response = await fetch(`${base}${pathName}`, { method: 'POST', headers, body: JSON.stringify(payload) });
    const body = await response.json();
    if (response.status === 201) ids.add(String(body.data._id));
    return { response, body };
  };

  const religious = await create(article('news-lane-religious-fixture', 'Religious News boundarysignal fixture', 'religious_news'));
  assert.equal(religious.response.status, 201);
  assert.equal(religious.body.data.newsLane, 'religious_news');
  assert.equal(religious.body.data.moduleType, 'blog');
  assert.equal(religious.body.data.status, 'draft');
  const astrology = await create(article('news-lane-astrology-fixture', 'Astrology News boundarysignal fixture', 'astrology_news'));
  assert.equal(astrology.response.status, 201);
  assert.equal(astrology.body.data.newsLane, 'astrology_news');
  assert.equal(astrology.body.data.moduleType, 'blog');
  assert.equal(astrology.body.data.status, 'draft');
  const jyotisha = await create(article('news-lane-jyotisha-fixture', 'Jyotisha Knowledge boundarysignal fixture', undefined, 'astrology_knowledge'));
  assert.equal(jyotisha.response.status, 201);
  assert.equal(jyotisha.body.data.newsLane, null);
  assert.equal(jyotisha.body.data.moduleType, 'astrology_knowledge');
  assert.equal((await create(article('news-lane-invalid', 'Invalid lane', 'unclassified_news'))).response.status, 400);
  assert.equal((await create(article('news-lane-mixed-module', 'Mixed module', 'astrology_news', 'astrology_knowledge'))).response.status, 400);

  const editorDraft = await create(article('news-lane-editor-fixture', 'Editor Astrology News boundarysignal draft', 'astrology_news'), '/knowledge/articles/drafts', editorHeaders);
  assert.equal(editorDraft.response.status, 201);
  assert.equal(editorDraft.body.data.newsLane, 'astrology_news');
  assert.equal(editorDraft.body.data.status, 'draft');
  const editorLaneEdit = await fetch(`${base}/knowledge/articles/drafts/${editorDraft.body.data._id}`, { method: 'PATCH', headers: editorHeaders, body: JSON.stringify({ newsLane: 'religious_news' }) });
  assert.equal(editorLaneEdit.status, 400);
  const editorModuleEdit = await fetch(`${base}/knowledge/articles/drafts/${editorDraft.body.data._id}`, { method: 'PATCH', headers: editorHeaders, body: JSON.stringify({ moduleType: 'astrology_knowledge' }) });
  assert.equal(editorModuleEdit.status, 409);

  for (const draft of [religious.body.data, astrology.body.data, jyotisha.body.data]) {
    const response = await fetch(`${base}/admin/articles/${draft._id}/review`, { method: 'PATCH', headers: adminHeaders, body: JSON.stringify({ status: 'published' }) });
    assert.equal(response.status, 200, JSON.stringify(await response.clone().json()));
  }
  const adminQueue = await fetch(`${base}/admin/articles?newsLane=astrology_news`, { headers: adminHeaders });
  const queueSlugs = (await adminQueue.json()).data.map((item) => item.slug);
  assert.ok(queueSlugs.includes('news-lane-astrology-fixture'));
  assert.ok(queueSlugs.includes('news-lane-editor-fixture'));
  assert.equal(queueSlugs.includes('news-lane-religious-fixture'), false);
  assert.equal(queueSlugs.includes('news-lane-jyotisha-fixture'), false);

  const laneEdit = await fetch(`${base}/admin/articles/${astrology.body.data._id}`, { method: 'PATCH', headers: adminHeaders, body: JSON.stringify({ newsLane: 'religious_news' }) });
  assert.equal(laneEdit.status, 400, 'normal edits cannot move an article between news lanes');
  const moduleEdit = await fetch(`${base}/admin/articles/${astrology.body.data._id}`, { method: 'PATCH', headers: adminHeaders, body: JSON.stringify({ moduleType: 'astrology_knowledge' }) });
  assert.equal(moduleEdit.status, 409, 'Astrology News cannot be reclassified as Jyotisha Knowledge');

  const religiousListResponse = await fetch(`${base}/knowledge/articles?newsLane=religious_news`);
  const astrologyListResponse = await fetch(`${base}/knowledge/articles?newsLane=astrology_news`);
  assert.equal(religiousListResponse.status, 200);
  assert.equal(astrologyListResponse.status, 200);
  const religiousList = (await religiousListResponse.json()).data;
  const astrologyList = (await astrologyListResponse.json()).data;
  assert.deepEqual(religiousList.map((item) => item.slug), ['news-lane-religious-fixture']);
  assert.deepEqual(astrologyList.map((item) => item.slug), ['news-lane-astrology-fixture']);
  assert.equal(astrologyList[0].newsLane, 'astrology_news');
  const blogList = await fetch(`${base}/knowledge/articles?moduleType=blog`);
  const blogSlugs = (await blogList.json()).data.map((item) => item.slug);
  assert.equal(blogSlugs.includes('news-lane-religious-fixture') || blogSlugs.includes('news-lane-astrology-fixture'), false);
  const knowledgeList = await fetch(`${base}/knowledge/articles?moduleType=astrology_knowledge`);
  assert.deepEqual((await knowledgeList.json()).data.map((item) => item.slug), ['news-lane-jyotisha-fixture']);
  assert.equal((await fetch(`${base}/knowledge/articles?newsLane=unclassified_news`)).status, 400);

  const search = async (type) => {
    const response = await fetch(`${base}/search?q=boundarysignal&type=${type}`);
    assert.equal(response.status, 200);
    return (await response.json()).data.results;
  };
  const religiousResults = await search('religious_news');
  const astrologyResults = await search('astrology_news');
  assert.deepEqual(religiousResults.map((item) => item.slug), ['news-lane-religious-fixture']);
  assert.deepEqual(astrologyResults.map((item) => item.slug), ['news-lane-astrology-fixture']);
  assert.equal(astrologyResults[0].category, 'astrology_news');
  assert.deepEqual((await search('astrology_knowledge')).map((item) => item.slug), ['news-lane-jyotisha-fixture']);
  const blogResults = await search('blog');
  assert.equal(blogResults.some((item) => ['news-lane-religious-fixture', 'news-lane-astrology-fixture'].includes(item.slug)), false);

  const historyResponse = await fetch(`${base}/admin/articles/${astrology.body.data._id}/revisions`, { headers: adminHeaders });
  assert.equal(historyResponse.status, 200);
  const history = (await historyResponse.json()).data;
  assert.equal(history[0].snapshot.newsLane, 'astrology_news');
});
