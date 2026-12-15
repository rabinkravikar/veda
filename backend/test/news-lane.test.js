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
  const taxonomyNodes = [
    ['news-tax-astro-root', 'section', 'astrology', null],
    ['news-tax-astro-subsection', 'subsection', 'transits', 'news-tax-astro-root'],
    ['news-tax-astro-category', 'category', 'graha', 'news-tax-astro-subsection'],
    ['news-tax-astro-subcategory', 'subcategory', 'jupiter', 'news-tax-astro-category'],
    ['news-tax-astro-topic', 'topic', 'transit-updates', 'news-tax-astro-subcategory'],
    ['news-tax-other-root', 'section', 'vedic-knowledge', null],
    ['news-tax-other-subsection', 'subsection', 'philosophy', 'news-tax-other-root'],
    ['news-tax-other-category', 'category', 'vedanta', 'news-tax-other-subsection'],
    ['news-tax-other-subcategory', 'subcategory', 'upanishads', 'news-tax-other-category'],
    ['news-tax-other-topic', 'topic', 'isha-upanishad', 'news-tax-other-subcategory'],
  ].map(([id, level, slug, parentId]) => ({ _id: id, level, slug, parentId, isActive: true, name: { en: slug } }));
  memoryStore.contentTaxonomyNodes.push(...taxonomyNodes);
  const admin = { _id: 'news-lane-master-fixture', fullName: 'News Lane Master', email: 'news-lane-master@example.test', role: 'super_admin', isActive: true, authVersion: 0, memberships: [] };
  const editor = { _id: 'news-lane-editor-fixture', fullName: 'News Lane Editor', email: 'news-lane-editor@example.test', role: 'content_editor', isActive: true, authVersion: 0, memberships: [], adminAccess: { workspaces: ['astrology-news'], permissions: ['content.astrology-news.read', 'content.astrology-news.create', 'content.astrology-news.edit'] } };
  const unassignedEditor = { _id: 'news-lane-unassigned-editor-fixture', fullName: 'Unassigned News Editor', email: 'news-lane-unassigned@example.test', role: 'content_editor', isActive: true, authVersion: 0, memberships: [] };
  memoryStore.users.push(admin, editor, unassignedEditor);
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  const base = `http://127.0.0.1:${server.address().port}/api/v1`;
  const headersFor = (user) => ({ authorization: `Bearer ${signAccessToken({ _id: user._id, email: user.email, role: user.role, fullName: user.fullName })}`, 'content-type': 'application/json' });
  const adminHeaders = headersFor(admin);
  const editorHeaders = headersFor(editor);
  const unassignedHeaders = headersFor(unassignedEditor);
  const slugs = new Set(['news-lane-religious-fixture', 'news-lane-astrology-fixture', 'news-lane-jyotisha-fixture', 'news-lane-jivan-fixture', 'news-lane-jivan-restricted-fixture', 'news-lane-jivan-no-citation-fixture', 'news-lane-jivan-place-no-citation-fixture', 'news-lane-profile-on-blog-fixture', 'news-lane-editor-fixture', 'news-lane-unassigned-fixture', 'news-lane-cross-scope-fixture', 'news-lane-invalid-date', 'news-lane-astrology-cross-branch-fixture']);
  const ids = new Set();
  const article = (slug, title, newsLane, moduleType = 'blog', publicationDate = '') => ({
    slug, title: { en: title }, description: { en: `${title} public description` }, summary: { en: 'Temporary lane-isolation fixture.' }, notes: `${title} private editorial notes`,
    body: { en: 'boundarysignal is a temporary test phrase; this is not Jyotisha analysis.' },
    moduleType, ...(newsLane === undefined ? {} : { newsLane }),
    ...(moduleType === 'astrology_knowledge' ? { jyotishaType: 'general', jyotishaDetails: {} } : {}),
    categoryLabel: 'Test-only editorial content',
    ...(publicationDate ? { publicationDate } : {}),
    sourceReferences: ['Fixture source; not a real citation.'], contentRights: { basis: 'original', translator: 'Test fixture editor' },
    accessPolicy: { anyOf: ['public'] },
  });
  const jivanProfileFixture = {
    displayName: { en: 'uniquesaintneedle test fixture' },
    alternateNames: { en: 'alternatenamefixture' },
    biography: { en: 'biographybodyneedle test-only text; not a real saint biography.' },
    tradition: { en: 'traditionfixture' },
    lineage: { en: 'lineagefixture' },
    birth: { date: 'fixture-only approximate period', place: { en: 'birthplacefixture' }, sourceReferences: ['Synthetic test citation: birth record fixture.'] },
    death: { date: 'fixture-only later period', place: { en: 'deathplacefixture' }, sourceReferences: ['Synthetic test citation: death record fixture.'] },
  };
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    memoryStore.users = memoryStore.users.filter((user) => user !== admin && user !== editor && user !== unassignedEditor);
    memoryStore.articles = memoryStore.articles.filter((item) => !slugs.has(item.slug));
    memoryStore.articleRevisions = memoryStore.articleRevisions.filter((item) => !ids.has(String(item.articleId)) && !slugs.has(item.snapshot?.slug));
    memoryStore.contentTaxonomyNodes = memoryStore.contentTaxonomyNodes.filter((node) => !taxonomyNodes.includes(node));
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
  assert.equal(religious.body.data.description.en, 'Religious News boundarysignal fixture public description');
  assert.equal(religious.body.data.notes, 'Religious News boundarysignal fixture private editorial notes');
  const invalidPublicationDate = await create(article('news-lane-invalid-date', 'Invalid publication date fixture', 'religious_news', 'blog', '2026-02-30'));
  assert.equal(invalidPublicationDate.response.status, 400, 'date-only fields reject impossible calendar dates');
  const invalidDateEdit = await fetch(`${base}/admin/articles/${religious.body.data._id}`, { method: 'PATCH', headers: adminHeaders, body: JSON.stringify({ publicationDate: '2026-02-30' }) });
  assert.equal(invalidDateEdit.status, 400, 'article updates validate publication dates too');
  const publicationDateEdit = await fetch(`${base}/admin/articles/${religious.body.data._id}`, { method: 'PATCH', headers: adminHeaders, body: JSON.stringify({ publicationDate: '2026-12-07', description: { en: 'publicnewsdescriptionneedle for religious news' }, notes: 'privateeditorialnotesneedle — internal only' }) });
  assert.equal(publicationDateEdit.status, 200);
  const religiousAfterEdit = (await publicationDateEdit.json()).data;
  assert.equal(religiousAfterEdit.publicationDate, '2026-12-07');
  assert.equal(religiousAfterEdit.description.en, 'publicnewsdescriptionneedle for religious news');
  assert.equal(religiousAfterEdit.notes, 'privateeditorialnotesneedle — internal only');
  const jivanPayload = article('news-lane-jivan-fixture', 'Jivan Darshan profile boundarysignal fixture', undefined, 'jivan_darshan');
  jivanPayload.jivanDarshanProfile = jivanProfileFixture;
  const jivan = await create(jivanPayload);
  assert.equal(jivan.response.status, 201);
  assert.equal(jivan.body.data.moduleType, 'jivan_darshan');
  assert.equal(jivan.body.data.newsLane, null);
  assert.equal(jivan.body.data.status, 'draft');
  assert.equal((await fetch(`${base}/knowledge/articles/${jivan.body.data.slug}`)).status, 404, 'a new Jivan Darshan record is private until publication');
  assert.deepEqual((await fetch(`${base}/search?q=uniquesaintneedle&type=jivan_darshan`).then((response) => response.json())).data.results, [], 'draft profile facts are not searchable');
  const profileEdit = await fetch(`${base}/admin/articles/${jivan.body.data._id}`, { method: 'PATCH', headers: adminHeaders, body: JSON.stringify({ jivanDarshanProfile: { ...jivanProfileFixture, biography: { en: 'updatedbiographyneedle test-only text.' } } }) });
  assert.equal(profileEdit.status, 200, JSON.stringify(await profileEdit.clone().json()));
  assert.equal((await profileEdit.json()).data.jivanDarshanProfile.biography.en, 'updatedbiographyneedle test-only text.');
  const noDateCitation = article('news-lane-jivan-no-citation-fixture', 'Jivan profile date without claim citation fixture', undefined, 'jivan_darshan');
  noDateCitation.jivanDarshanProfile = { displayName: { en: 'test profile' }, birth: { date: 'fixture date without citation', sourceReferences: [] } };
  assert.equal((await create(noDateCitation)).response.status, 400, 'a supplied birth date or period requires its own citation');
  const noPlaceCitation = article('news-lane-jivan-place-no-citation-fixture', 'Jivan profile place without claim citation fixture', undefined, 'jivan_darshan');
  noPlaceCitation.jivanDarshanProfile = { displayName: { en: 'test profile' }, death: { place: { en: 'uncitedplacefixture' }, sourceReferences: [] } };
  assert.equal((await create(noPlaceCitation)).response.status, 400, 'a supplied birth/death place requires its own citation');
  const profileOnBlog = article('news-lane-profile-on-blog-fixture', 'Profile fields on a non-Jivan article fixture', undefined, 'blog');
  profileOnBlog.jivanDarshanProfile = { displayName: { en: 'wrong module fixture' } };
  assert.equal((await create(profileOnBlog)).response.status, 400, 'structured saint fields cannot be stored outside Jivan Darshan');
  const restrictedProfilePayload = article('news-lane-jivan-restricted-fixture', 'Restricted Jivan fixture without profile terms in title', undefined, 'jivan_darshan');
  restrictedProfilePayload.knowledgeDetails = { practiceClassification: 'initiation_restricted' };
  restrictedProfilePayload.jivanDarshanProfile = { displayName: { en: 'restrictedprofileprivateneedle' }, biography: { en: 'restrictedbiographyprivateneedle' } };
  const restrictedJivan = await create(restrictedProfilePayload);
  assert.equal(restrictedJivan.response.status, 201);
  const astrology = await create({ ...article('news-lane-astrology-fixture', 'Astrology News boundarysignal fixture', 'astrology_news'), taxonomyTopicId: 'news-tax-astro-topic' });
  assert.equal(astrology.response.status, 201);
  assert.equal(astrology.body.data.newsLane, 'astrology_news');
  assert.equal(astrology.body.data.moduleType, 'blog');
  assert.equal(astrology.body.data.status, 'draft');
  assert.equal(astrology.body.data.contentPath.section, 'astrology');
  const crossBranchAdminEdit = await fetch(`${base}/admin/articles/${astrology.body.data._id}`, { method: 'PATCH', headers: adminHeaders, body: JSON.stringify({ taxonomyTopicId: 'news-tax-other-topic' }) });
  assert.equal(crossBranchAdminEdit.status, 403, 'Astrology News edits cannot use an unrelated taxonomy topic');
  const jyotishaPayload = article('news-lane-jyotisha-fixture', 'Jyotisha Knowledge boundarysignal fixture', undefined, 'astrology_knowledge');
  jyotishaPayload.description = { en: 'restricteddescriptionneedle must stay private' };
  jyotishaPayload.knowledgeDetails = { practiceClassification: 'initiation_restricted' };
  const jyotisha = await create(jyotishaPayload);
  assert.equal(jyotisha.response.status, 201);
  assert.equal(jyotisha.body.data.newsLane, null);
  assert.equal(jyotisha.body.data.moduleType, 'astrology_knowledge');
  assert.equal((await create(article('news-lane-invalid', 'Invalid lane', 'unclassified_news'))).response.status, 400);
  assert.equal((await create(article('news-lane-mixed-module', 'Mixed module', 'astrology_news', 'astrology_knowledge'))).response.status, 400);

  const unassignedCreate = await create(article('news-lane-unassigned-fixture', 'Unassigned Astrology News boundarysignal draft', 'astrology_news'), '/knowledge/articles/drafts', unassignedHeaders);
  assert.equal(unassignedCreate.response.status, 403, 'a generic editor without an assigned workspace cannot create a news draft');
  const crossLaneCreate = await create(article('news-lane-cross-scope-fixture', 'Wrong lane boundarysignal draft', 'religious_news'), '/knowledge/articles/drafts', editorHeaders);
  assert.equal(crossLaneCreate.response.status, 403, 'an Astrology News assignment cannot create a Religious News draft');
  const editorDraft = await create(article('news-lane-editor-fixture', 'Editor Astrology News boundarysignal draft', 'astrology_news'), '/knowledge/articles/drafts', editorHeaders);
  assert.equal(editorDraft.response.status, 201);
  assert.equal(editorDraft.body.data.newsLane, 'astrology_news');
  assert.equal(editorDraft.body.data.status, 'draft');
  const editorCrossBranchCreate = await create({ ...article('news-lane-astrology-cross-branch-fixture', 'Astrology News cross-branch fixture', 'astrology_news'), taxonomyTopicId: 'news-tax-other-topic' }, '/knowledge/articles/drafts', editorHeaders);
  assert.equal(editorCrossBranchCreate.response.status, 403, 'Astrology News-only contributors cannot create under another taxonomy root');
  const editorLaneEdit = await fetch(`${base}/knowledge/articles/drafts/${editorDraft.body.data._id}`, { method: 'PATCH', headers: editorHeaders, body: JSON.stringify({ newsLane: 'religious_news' }) });
  assert.equal(editorLaneEdit.status, 400);
  const editorModuleEdit = await fetch(`${base}/knowledge/articles/drafts/${editorDraft.body.data._id}`, { method: 'PATCH', headers: editorHeaders, body: JSON.stringify({ moduleType: 'astrology_knowledge' }) });
  assert.equal(editorModuleEdit.status, 409);
  editor.adminAccess = { workspaces: [], permissions: [] };
  const revokedDraftEdit = await fetch(`${base}/knowledge/articles/drafts/${editorDraft.body.data._id}`, { method: 'PATCH', headers: editorHeaders, body: JSON.stringify({ summary: { en: 'Permission was revoked.' } }) });
  assert.equal(revokedDraftEdit.status, 403, 'revoked lane access immediately blocks editing an existing private draft');
  const revokedDraftList = await fetch(`${base}/knowledge/articles/drafts/mine`, { headers: editorHeaders });
  assert.deepEqual((await revokedDraftList.json()).data, [], 'revoked lane access hides the assigned-user draft list');
  editor.adminAccess = { workspaces: ['astrology-news'], permissions: ['content.astrology-news.read', 'content.astrology-news.create', 'content.astrology-news.edit'] };

  const directPublish = await fetch(`${base}/admin/articles/${religious.body.data._id}/review`, { method: 'PATCH', headers: adminHeaders, body: JSON.stringify({ status: 'published' }) });
  assert.equal(directPublish.status, 409, 'even a Super Admin must use the separate approval and publication workflow');
  assert.equal(memoryStore.articles.find((item) => item._id === religious.body.data._id).status, 'draft');
  assert.equal((await fetch(`${base}/knowledge/articles/${religious.body.data.slug}`)).status, 404, 'a rejected direct publish keeps the draft private');

  for (const draft of [religious.body.data, astrology.body.data, jyotisha.body.data, jivan.body.data, restrictedJivan.body.data]) {
    const approved = await fetch(`${base}/admin/articles/${draft._id}/approve`, { method: 'PATCH', headers: adminHeaders, body: '{}' });
    assert.equal(approved.status, 200, JSON.stringify(await approved.clone().json()));
    assert.equal((await approved.json()).data.status, 'approved');
    assert.equal((await fetch(`${base}/knowledge/articles/${draft.slug}`)).status, 404, 'an approved article remains private until publication');
    const published = await fetch(`${base}/admin/articles/${draft._id}/publish`, { method: 'PATCH', headers: adminHeaders, body: '{}' });
    assert.equal(published.status, 200, JSON.stringify(await published.clone().json()));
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
  const jivanListResponse = await fetch(`${base}/knowledge/articles?moduleType=jivan_darshan`);
  assert.equal(religiousListResponse.status, 200);
  assert.equal(astrologyListResponse.status, 200);
  assert.equal(jivanListResponse.status, 200);
  const religiousList = (await religiousListResponse.json()).data;
  const astrologyList = (await astrologyListResponse.json()).data;
  const jivanList = (await jivanListResponse.json()).data;
  assert.deepEqual(religiousList.map((item) => item.slug), ['news-lane-religious-fixture']);
  assert.deepEqual(astrologyList.map((item) => item.slug), ['news-lane-astrology-fixture']);
  assert.deepEqual(new Set(jivanList.map((item) => item.slug)), new Set(['news-lane-jivan-fixture', 'news-lane-jivan-restricted-fixture']));
  assert.equal(jivanList[0].moduleType, 'jivan_darshan');
  assert.equal(Object.hasOwn(jivanList[0], 'notes'), false, 'public Jivan Darshan list omits private notes');
  const publicJivan = jivanList.find((item) => item.slug === 'news-lane-jivan-fixture');
  const restrictedJivanPublic = jivanList.find((item) => item.slug === 'news-lane-jivan-restricted-fixture');
  assert.equal(publicJivan.jivanDarshanProfile.displayName.en, 'uniquesaintneedle test fixture');
  assert.equal(publicJivan.jivanDarshanProfile.biography.en, 'updatedbiographyneedle test-only text.');
  assert.deepEqual(publicJivan.jivanDarshanProfile.birth.sourceReferences, ['Synthetic test citation: birth record fixture.']);
  assert.equal(Object.hasOwn(restrictedJivanPublic, 'jivanDarshanProfile'), false, 'initiation-restricted profile details are omitted from public projections');
  assert.equal(religiousList[0].publicationDate, '2026-12-07', 'public News delivery preserves an editor-selected date');
  assert.equal(religiousList[0].description.en, 'publicnewsdescriptionneedle for religious news');
  assert.equal(Object.hasOwn(religiousList[0], 'notes'), false, 'public News list omits private notes');
  assert.equal(astrologyList[0].publicationDate, new Date().toISOString().slice(0, 10), 'News without a selected date receives the publication day');
  assert.equal(astrologyList[0].newsLane, 'astrology_news');
  const religiousDetail = await fetch(`${base}/knowledge/articles/${religious.body.data.slug}`);
  assert.equal(religiousDetail.status, 200);
  const religiousDetailBody = (await religiousDetail.json()).data;
  assert.equal(religiousDetailBody.description.en, 'publicnewsdescriptionneedle for religious news');
  assert.equal(Object.hasOwn(religiousDetailBody, 'notes'), false, 'public News detail omits private notes');
  const jivanDetail = await fetch(`${base}/knowledge/articles/${jivan.body.data.slug}`);
  assert.equal(jivanDetail.status, 200);
  const jivanDetailBody = (await jivanDetail.json()).data;
  assert.equal(jivanDetailBody.moduleType, 'jivan_darshan');
  assert.equal(jivanDetailBody.jivanDarshanProfile.death.place.en, 'deathplacefixture');
  assert.deepEqual(jivanDetailBody.jivanDarshanProfile.death.sourceReferences, ['Synthetic test citation: death record fixture.']);
  assert.equal(Object.hasOwn(jivanDetailBody, 'notes'), false, 'public profile detail omits private notes');
  assert.equal(Object.hasOwn(jivanDetailBody, 'contentRights'), false, 'public profile detail omits internal rights records');
  assert.equal(Object.hasOwn(jivanDetailBody, 'coverImageRights'), false, 'public profile detail omits internal media-rights records');
  const restrictedJivanDetail = await fetch(`${base}/knowledge/articles/${restrictedJivan.body.data.slug}`);
  assert.equal(restrictedJivanDetail.status, 200);
  assert.equal(Object.hasOwn((await restrictedJivanDetail.json()).data, 'jivanDarshanProfile'), false);
  const blogList = await fetch(`${base}/knowledge/articles?moduleType=blog`);
  const blogSlugs = (await blogList.json()).data.map((item) => item.slug);
  assert.equal(['news-lane-religious-fixture', 'news-lane-astrology-fixture', 'news-lane-jivan-fixture'].some((slug) => blogSlugs.includes(slug)), false);
  const knowledgeList = (await fetch(`${base}/knowledge/articles?moduleType=astrology_knowledge`).then((response) => response.json())).data;
  assert.deepEqual(knowledgeList.map((item) => item.slug), ['news-lane-jyotisha-fixture']);
  assert.equal(Object.values(knowledgeList[0].description || {}).some(Boolean), false, 'initiation-restricted descriptions are not delivered publicly');
  assert.equal(Object.hasOwn(knowledgeList[0], 'notes'), false);
  assert.equal((await fetch(`${base}/knowledge/articles?newsLane=unclassified_news`)).status, 400);

  const search = async (type, query = 'boundarysignal') => {
    const response = await fetch(`${base}/search?q=${encodeURIComponent(query)}&type=${type}`);
    assert.equal(response.status, 200);
    return (await response.json()).data.results;
  };
  const religiousResults = await search('religious_news');
  const astrologyResults = await search('astrology_news');
  const jivanResults = await search('jivan_darshan');
  assert.deepEqual(religiousResults.map((item) => item.slug), ['news-lane-religious-fixture']);
  assert.deepEqual(astrologyResults.map((item) => item.slug), ['news-lane-astrology-fixture']);
  assert.deepEqual(jivanResults.map((item) => item.slug), ['news-lane-jivan-fixture']);
  assert.equal(jivanResults[0].category, 'jivan_darshan');
  const profileSearch = await search('jivan_darshan', 'uniquesaintneedle');
  assert.equal(profileSearch.length, 1, 'published saint display names are searchable');
  assert.equal(profileSearch[0].slug, 'news-lane-jivan-fixture');
  assert.equal(profileSearch[0].subtitle.en, 'uniquesaintneedle test fixture');
  assert.match((await search('jivan_darshan', 'birthplacefixture'))[0].excerpt, /biography|test-only/i);
  assert.deepEqual(await search('jivan_darshan', 'restrictedprofileprivateneedle'), [], 'initiation-restricted saint profile terms are not searchable');
  assert.deepEqual(await search('jivan_darshan', 'restrictedbiographyprivateneedle'), [], 'initiation-restricted saint biography terms are not searchable');
  assert.equal(astrologyResults[0].category, 'astrology_news');
  assert.equal(Object.hasOwn(astrologyResults[0], 'notes'), false, 'public search omits private notes');
  assert.equal((await search('religious_news', 'publicnewsdescriptionneedle'))[0].description.en, 'publicnewsdescriptionneedle for religious news', 'public descriptions are searchable');
  assert.deepEqual(await search('religious_news', 'privateeditorialnotesneedle'), [], 'private notes are not indexed for public search');
  const jyotishaResults = await search('astrology_knowledge');
  assert.deepEqual(jyotishaResults.map((item) => item.slug), ['news-lane-jyotisha-fixture']);
  assert.equal(Object.hasOwn(jyotishaResults[0], 'description'), false, 'restricted descriptions do not appear in public search results');
  assert.deepEqual(await search('astrology_knowledge', 'restricteddescriptionneedle'), [], 'restricted descriptions are not searchable');
  const blogResults = await search('blog');
  assert.equal(blogResults.some((item) => ['news-lane-religious-fixture', 'news-lane-astrology-fixture'].includes(item.slug)), false);

  const historyResponse = await fetch(`${base}/admin/articles/${astrology.body.data._id}/revisions`, { headers: adminHeaders });
  assert.equal(historyResponse.status, 200);
  const history = (await historyResponse.json()).data;
  assert.equal(history[0].snapshot.newsLane, 'astrology_news');
  const jivanHistory = await fetch(`${base}/admin/articles/${jivan.body.data._id}/revisions`, { headers: adminHeaders });
  assert.equal(jivanHistory.status, 200);
  const jivanRevisions = (await jivanHistory.json()).data;
  assert.ok(jivanRevisions.some((revision) => revision.snapshot?.jivanDarshanProfile?.displayName?.en === 'uniquesaintneedle test fixture'), 'Jivan profile fields are retained in revision snapshots');
});
