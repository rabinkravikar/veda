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


test('administrator CMS drafts, review, publication, access rules, hierarchy edits, and persistence work end to end', async (t) => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'veda-cms-api-'));
  const databasePath = path.join(directory, 'cms.sqlite');
  process.env.VEDA_LOCAL_DB_PATH = databasePath;
  initializeLocalStore();
  const taxonomyNodes = [
    ['cms-tax-astro-root', 'section', 'astrology', null],
    ['cms-tax-astro-subsection', 'subsection', 'jyotisha-topics', 'cms-tax-astro-root'],
    ['cms-tax-astro-category', 'category', 'graha', 'cms-tax-astro-subsection'],
    ['cms-tax-astro-subcategory', 'subcategory', 'planetary-knowledge', 'cms-tax-astro-category'],
    ['cms-tax-astro-topic', 'topic', 'jupiter', 'cms-tax-astro-subcategory'],
    ['cms-tax-vedic-root', 'section', 'vedic-knowledge', null],
    ['cms-tax-vedic-subsection', 'subsection', 'philosophy', 'cms-tax-vedic-root'],
    ['cms-tax-vedic-category', 'category', 'vedanta', 'cms-tax-vedic-subsection'],
    ['cms-tax-vedic-subcategory', 'subcategory', 'upanishads', 'cms-tax-vedic-category'],
    ['cms-tax-vedic-topic', 'topic', 'isha-upanishad', 'cms-tax-vedic-subcategory'],
  ].map(([id, level, slug, parentId]) => ({ _id: id, level, slug, parentId, isActive: true, name: { en: slug } }));
  memoryStore.contentTaxonomyNodes.push(...taxonomyNodes);

  const admin = {
    _id: 'cms-admin-fixture', fullName: 'CMS Administrator', email: 'cms-admin@example.test',
    role: 'admin', passwordHash: 'test-only-not-a-real-secret', memberships: [],
    adminAccess: { permissions: ['content.articles.read', 'content.articles.create', 'content.articles.edit', 'content.articles.review', 'content.articles.approve', 'content.articles.publish', 'content.articles.delete', 'content.astrology-knowledge.read', 'content.astrology-knowledge.create', 'content.astrology-knowledge.edit', 'content.astrology-knowledge.review', 'content.astrology-knowledge.approve', 'content.astrology-knowledge.publish', 'content.astrology-knowledge.delete'], workspaces: ['articles', 'astrology-knowledge'] },
  };
  const editor = {
    _id: 'cms-editor-fixture', fullName: 'CMS Editor', email: 'cms-editor@example.test',
    role: 'content_editor', passwordHash: 'test-only-not-a-real-secret', memberships: [],
    adminAccess: { permissions: ['content.articles.read', 'content.articles.edit'], workspaces: ['articles'] },
  };
  const reader = {
    _id: 'cms-reader-fixture', fullName: 'CMS Reader', email: 'cms-reader@example.test',
    role: 'user', passwordHash: 'test-only-not-a-real-secret', memberships: [],
  };
  const sanghaReader = {
    _id: 'cms-sangha-reader-fixture', fullName: 'Sangha Reader', email: 'cms-sangha-reader@example.test',
    role: 'user', passwordHash: 'test-only-not-a-real-secret', memberships: [],
  };
  const sanghaMembership = {
    _id: 'cms-sangha-membership-fixture', user: sanghaReader._id, planSlug: 'sangha-monthly',
    status: 'active', paymentStatus: 'paid', expiresAt: new Date(Date.now() + 30 * 86400000).toISOString(),
  };
  memoryStore.users.push(admin, editor, reader, sanghaReader);
  memoryStore.memberships.push(sanghaMembership);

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
  const adminHeaders = headersFor(admin);
  const editorHeaders = headersFor(editor);
  const readerHeaders = headersFor(reader);
  const sanghaHeaders = headersFor(sanghaReader);
  const approveAndPublish = async (articleId) => {
    const approved = await fetch(`${base}/admin/articles/${articleId}/approve`, { method: 'PATCH', headers: adminHeaders, body: '{}' });
    assert.equal(approved.status, 200, await approved.clone().text());
    return fetch(`${base}/admin/articles/${articleId}/publish`, { method: 'PATCH', headers: adminHeaders, body: '{}' });
  };
  const baseArticle = {
    slug: 'cms-regression-article',
    title: { en: 'CMS Regression Article', ne: 'सिएमएस परीक्षण लेख' },
    subtitle: { en: 'A private-to-public workflow', ne: 'निजीबाट सार्वजनिक कार्यप्रवाह' },
    summary: { en: 'A temporary integration-test summary.' },
    body: { en: 'Temporary test content; not scripture.' },
    bodyFormat: 'markdown',
    sourceReferences: ['Fixture bibliography source; not a real citation.'],
    contentRights: { basis: 'original', translator: 'CMS fixture editor' },
    moduleType: 'vedic_knowledge',
    categoryLabel: 'Test category',
    contentPath: { section: 'Veda', subsection: 'Study', topic: 'Draft topic' },
    knowledgeDetails: {
      historicalBackground: { en: 'Reviewed fixture history, not an external claim.' },
      scripturalSources: ['Fixture source reference'],
      references: ['Fixture bibliography item'],
      practiceClassification: 'scholarly',
      media: { imageUrl: '/images/test-knowledge.svg', imageRights: { basis: 'original', translator: 'CMS fixture editor', permissionReference: 'internal-image-permission' }, pdfUrl: '/api/v1/assets/articles/test-pdf-asset', pdfRights: { basis: 'original', translator: 'CMS fixture editor', permissionReference: 'internal-pdf-permission' } },
      course: { title: 'Test course', format: 'course', lessons: [{ id: 'lesson-1', title: 'Lesson one', videoUrl: 'https://example.test/lesson.mp4', videoRights: { basis: 'original', translator: 'CMS fixture editor', permissionReference: 'internal-video-permission' } }] },
    },
    tags: ['temporary-test'],
    readingTimeMinutes: 4,
    coverImage: '/images/test-cover.svg',
    coverImageRights: { basis: 'original', translator: 'CMS fixture editor' },
    accessPolicy: { anyOf: ['public'] },
    seo: { title: 'CMS test article', description: 'Temporary SEO description', keywords: ['cms', 'test'] },
  };
  const jyotishaArticle = {
    ...baseArticle,
    slug: 'cms-jyotisha-knowledge',
    title: { en: 'Jyotisha editorial fixture', ne: 'ज्योतिष सम्पादकीय परीक्षण' },
    summary: { en: 'A source-cited editorial test fixture.', ne: 'स्रोतसहितको सम्पादकीय परीक्षण सामग्री।' },
    body: { en: 'Test-only study content; not a chart calculation or prediction.', ne: 'परीक्षणका लागि अध्ययन सामग्री; कुण्डली गणना वा भविष्यवाणी होइन।' },
    moduleType: 'astrology_knowledge',
    jyotishaType: 'planet',
    jyotishaDetails: { subjectName: 'Jupiter' },
    taxonomyTopicId: 'cms-tax-astro-topic',
    categoryLabel: 'Jyotisha study',
    contentPath: { section: 'Jyotisha', topic: 'Editorial sources' },
    sourceReferences: ['Test fixture reference only; not a real citation.'],
  };

  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    memoryStore.users = memoryStore.users.filter((user) => ![admin, editor, reader, sanghaReader].includes(user));
    memoryStore.memberships = memoryStore.memberships.filter((item) => item !== sanghaMembership);
    memoryStore.articles = memoryStore.articles.filter((article) => ![baseArticle.slug, jyotishaArticle.slug, 'cms-module-switch-taxonomy', 'cms-jyotisha-restricted', 'cms-premium-article', 'cms-sangha-course-test', 'cms-restricted-tantra-test', 'cms-unverified-assets', 'cms-cover-rights-rotation', 'cms-exact-rashi-mesha-public', 'cms-exact-rashi-mesha-sangha', 'cms-exact-rashi-prefix', 'cms-exact-house-1', 'cms-exact-house-2', 'cms-exact-nakshatra-ashwini', 'cms-exact-pada-2', 'cms-exact-divisional-d9'].includes(article.slug));
    memoryStore.contentTaxonomyNodes = memoryStore.contentTaxonomyNodes.filter((node) => !taxonomyNodes.includes(node));
    rmSync(directory, { recursive: true, force: true });
  });

  const noAuthCreate = await fetch(`${base}/admin/articles`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(baseArticle),
  });
  assert.equal(noAuthCreate.status, 401);

  const editorialCreate = await fetch(`${base}/admin/articles`, {
    method: 'POST', headers: editorHeaders, body: JSON.stringify(baseArticle),
  });
  assert.equal(editorialCreate.status, 403);

  const unsupportedBodyFormat = await fetch(`${base}/admin/articles`, { method: 'POST', headers: adminHeaders, body: JSON.stringify({ ...baseArticle, slug: 'cms-unsupported-body-format', bodyFormat: 'html' }) });
  assert.equal(unsupportedBodyFormat.status, 400, 'only plain text and the safe Markdown format are accepted');

  const obsoletePublicCreate = await fetch(`${base}/knowledge/articles`, {
    method: 'POST', headers: adminHeaders, body: JSON.stringify(baseArticle),
  });
  assert.equal(obsoletePublicCreate.status, 404);

  const create = await fetch(`${base}/admin/articles`, {
    method: 'POST', headers: adminHeaders, body: JSON.stringify(baseArticle),
  });
  assert.equal(create.status, 201);
  const created = (await create.json()).data;
  assert.equal(created.status, 'draft');
  assert.equal(created.slug, 'cms-regression-article');
  assert.equal(created.bodyFormat, 'markdown');
  assert.equal(created.createdBy, admin._id, 'creator identity comes from the authenticated account');
  assert.equal(created.editedBy, admin._id, 'the initial content editor is recorded separately from the contributor');
  assert.equal(created.contentPath.section, 'Veda');
  assert.equal(created.subtitle.ne, 'निजीबाट सार्वजनिक कार्यप्रवाह');
  assert.equal(created.knowledgeDetails.historicalBackground.en, baseArticle.knowledgeDetails.historicalBackground.en);

  const duplicate = await fetch(`${base}/admin/articles`, {
    method: 'POST', headers: adminHeaders,
    body: JSON.stringify({ ...baseArticle, title: { en: 'Different title' } }),
  });
  assert.equal(duplicate.status, 409);

  const unpublishedDetail = await fetch(`${base}/knowledge/articles/${baseArticle.slug}`);
  assert.equal(unpublishedDetail.status, 404);

  const publish = await approveAndPublish(created._id);
  assert.equal(publish.status, 200);
  const published = (await publish.json()).data;
  assert.equal(published.status, 'published');
  assert.equal(published.reviewedBy, admin._id);

  const publicDetail = await fetch(`${base}/knowledge/articles/${baseArticle.slug}`);
  assert.equal(publicDetail.status, 200);
  const publicArticle = (await publicDetail.json()).data;
  assert.equal(publicArticle.bodyFormat, 'markdown', 'public delivery exposes the validated format');
  const assertRightsMetadataHidden = (article) => {
    assert.equal('contentRights' in article, false);
    assert.equal('coverImageRights' in article, false);
    assert.deepEqual(Object.keys(article.seo).sort(), ['canonicalPath', 'description', 'indexable', 'keywords', 'title']);
    assert.equal(article.seo.indexable, true);
    assert.equal('createdBy' in article, false);
    assert.equal('editedBy' in article, false);
    assert.equal(typeof article.reviewedBy, 'boolean');
    assert.equal(article.knowledgeDetails.media.imageUrl, '/images/test-knowledge.svg');
    assert.equal(article.knowledgeDetails.media.pdfUrl, baseArticle.knowledgeDetails.media.pdfUrl);
    assert.equal('imageRights' in article.knowledgeDetails.media, false);
    assert.equal('pdfRights' in article.knowledgeDetails.media, false);
    assert.equal('videoRights' in article.knowledgeDetails.course.lessons[0], false);
    assert.equal(article.coverImage, baseArticle.coverImage);
  };
  assert.equal(publicArticle.body.en, baseArticle.body.en);
  assertRightsMetadataHidden(publicArticle);

  const untypedJyotishaArticle = { ...jyotishaArticle, slug: 'cms-jyotisha-untyped' };
  delete untypedJyotishaArticle.jyotishaType;
  delete untypedJyotishaArticle.jyotishaDetails;
  const untypedJyotisha = await fetch(`${base}/admin/articles`, { method: 'POST', headers: adminHeaders, body: JSON.stringify(untypedJyotishaArticle) });
  assert.equal(untypedJyotisha.status, 400, 'Astrology Knowledge requires an explicit record type');
  const invalidHouse = await fetch(`${base}/admin/articles`, { method: 'POST', headers: adminHeaders, body: JSON.stringify({ ...jyotishaArticle, slug: 'cms-jyotisha-invalid-house', jyotishaType: 'house', jyotishaDetails: { houseNumber: 13 } }) });
  assert.equal(invalidHouse.status, 400, 'house numbers outside 1–12 are rejected');
  const jyotishaCreate = await fetch(`${base}/admin/articles`, { method: 'POST', headers: adminHeaders, body: JSON.stringify(jyotishaArticle) });
  assert.equal(jyotishaCreate.status, 201, 'Master Admin CMS accepts the new editorial module type');
  const jyotishaDraft = (await jyotishaCreate.json()).data;
  assert.equal(jyotishaDraft.moduleType, 'astrology_knowledge');
  assert.equal(jyotishaDraft.jyotishaType, 'planet');
  assert.equal(jyotishaDraft.jyotishaDetails.subjectName, 'Jupiter');
  assert.equal(jyotishaDraft.contentPath.section, 'astrology', 'Astrology article paths are derived from the assigned Astrology topic');
  assert.equal(jyotishaDraft.status, 'draft');
  const crossBranchJyotishaCreate = await fetch(`${base}/admin/articles`, {
    method: 'POST', headers: adminHeaders,
    body: JSON.stringify({ ...jyotishaArticle, slug: 'cms-jyotisha-cross-branch-create', taxonomyTopicId: 'cms-tax-vedic-topic' }),
  });
  assert.equal(crossBranchJyotishaCreate.status, 403, 'Astrology article creation cannot assign a non-Astrology taxonomy topic');
  const crossBranchJyotishaEdit = await fetch(`${base}/admin/articles/${jyotishaDraft._id}`, {
    method: 'PATCH', headers: adminHeaders, body: JSON.stringify({ taxonomyTopicId: 'cms-tax-vedic-topic' }),
  });
  assert.equal(crossBranchJyotishaEdit.status, 403, 'Astrology article edits cannot move the record into another taxonomy branch');
  const moduleSwitchCreate = await fetch(`${base}/admin/articles`, {
    method: 'POST', headers: adminHeaders,
    body: JSON.stringify({ ...baseArticle, slug: 'cms-module-switch-taxonomy', taxonomyTopicId: 'cms-tax-vedic-topic' }),
  });
  assert.equal(moduleSwitchCreate.status, 201);
  const moduleSwitchArticle = (await moduleSwitchCreate.json()).data;
  const moduleSwitchToAstrology = await fetch(`${base}/admin/articles/${moduleSwitchArticle._id}`, {
    method: 'PATCH', headers: adminHeaders,
    body: JSON.stringify({ moduleType: 'astrology_knowledge', jyotishaType: 'planet', jyotishaDetails: { subjectName: 'Jupiter' } }),
  });
  assert.equal(moduleSwitchToAstrology.status, 403, 'switching a record into Astrology cannot retain an unrelated taxonomy topic');
  const jyotishaHistoryResponse = await fetch(`${base}/admin/articles/${jyotishaDraft._id}/revisions`, { headers: adminHeaders });
  assert.equal(jyotishaHistoryResponse.status, 200);
  const jyotishaHistory = (await jyotishaHistoryResponse.json()).data;
  assert.equal(jyotishaHistory[0].snapshot.jyotishaType, 'planet');
  assert.equal(jyotishaHistory[0].snapshot.jyotishaDetails.subjectName, 'Jupiter');
  assert.equal((await fetch(`${base}/knowledge/articles/${jyotishaArticle.slug}`)).status, 404, 'the Jyotisha draft remains private');
  const unpublishedJyotishaSearch = await fetch(`${base}/search?q=Jyotisha%20editorial%20fixture&type=astrology_knowledge`);
  assert.deepEqual((await unpublishedJyotishaSearch.json()).data.results, [], 'unpublished Jyotisha drafts are not searchable');
  const jyotishaPublish = await approveAndPublish(jyotishaDraft._id);
  assert.equal(jyotishaPublish.status, 200);
  const jyotishaListResponse = await fetch(`${base}/knowledge/articles?moduleType=astrology_knowledge`);
  assert.equal(jyotishaListResponse.status, 200);
  const jyotishaPublicEntry = (await jyotishaListResponse.json()).data.find((item) => item.slug === jyotishaArticle.slug);
  assert.ok(jyotishaPublicEntry, 'the reviewed entry appears in its public module catalogue');
  assert.equal(jyotishaPublicEntry.title.ne, jyotishaArticle.title.ne, 'localized Nepali article fields survive the public projection');
  assert.equal(jyotishaPublicEntry.jyotishaType, 'planet');
  assert.equal(jyotishaPublicEntry.jyotishaDetails.subjectName, 'Jupiter');
  const planetFilter = await fetch(`${base}/knowledge/articles?moduleType=astrology_knowledge&jyotishaType=planet`);
  assert.ok((await planetFilter.json()).data.some((item) => item.slug === jyotishaArticle.slug), 'the public list filters records by typed Jyotisha category');
  const houseFilter = await fetch(`${base}/knowledge/articles?moduleType=astrology_knowledge&jyotishaType=house`);
  assert.ok(!(await houseFilter.json()).data.some((item) => item.slug === jyotishaArticle.slug), 'a different record type does not appear in the filtered list');
  assert.equal((await fetch(`${base}/knowledge/articles?jyotishaType=unsupported`)).status, 400, 'unsupported public type filters are rejected');
  const publishJyotishaFixture = async (slug, jyotishaType, jyotishaDetails, accessPolicy = { anyOf: ['public'] }) => {
    const response = await fetch(`${base}/admin/articles`, {
      method: 'POST', headers: adminHeaders,
      body: JSON.stringify({
        ...jyotishaArticle,
        slug,
        title: { en: `Test-only ${jyotishaType} ${slug}` },
        jyotishaType,
        jyotishaDetails,
        accessPolicy,
      }),
    });
    assert.equal(response.status, 201, await response.clone().text());
    const draft = (await response.json()).data;
    const publishResponse = await approveAndPublish(draft._id);
    assert.equal(publishResponse.status, 200, await publishResponse.clone().text());
  };
  await publishJyotishaFixture('cms-exact-rashi-mesha-public', 'rashi', { subjectName: 'Mesha' });
  await publishJyotishaFixture('cms-exact-rashi-mesha-sangha', 'rashi', { subjectName: 'Mesha' }, { anyOf: ['sangha'] });
  await publishJyotishaFixture('cms-exact-rashi-prefix', 'rashi', { subjectName: 'Mesha Rising' });
  await publishJyotishaFixture('cms-exact-house-1', 'house', { houseNumber: 1 });
  await publishJyotishaFixture('cms-exact-house-2', 'house', { houseNumber: 2 });
  await publishJyotishaFixture('cms-exact-nakshatra-ashwini', 'nakshatra', { subjectName: 'Ashwini' });
  await publishJyotishaFixture('cms-exact-pada-2', 'pada', { subjectName: 'Ashwini', padaNumber: 2 });
  await publishJyotishaFixture('cms-exact-divisional-d9', 'divisional_chart', { vargaNumber: 9 });
  const rashiExactQuery = new URLSearchParams({ moduleType: 'astrology_knowledge', jyotishaType: 'rashi', jyotishaSubjectName: 'MESHA' });
  const publicRashiExact = await fetch(`${base}/knowledge/articles?${rashiExactQuery}`);
  assert.equal(publicRashiExact.status, 200);
  const publicRashiSlugs = (await publicRashiExact.json()).data.map((item) => item.slug);
  assert.ok(publicRashiSlugs.includes('cms-exact-rashi-mesha-public'), 'typed Rashi records are publishable and match subject names case-insensitively');
  assert.equal(publicRashiSlugs.includes('cms-exact-rashi-mesha-sangha'), false, 'exact filters preserve membership access filtering');
  assert.equal(publicRashiSlugs.includes('cms-exact-rashi-prefix'), false, 'subject filters use exact equality rather than partial matches');
  const sanghaRashiExact = await fetch(`${base}/knowledge/articles?${rashiExactQuery}`, { headers: sanghaHeaders });
  assert.ok((await sanghaRashiExact.json()).data.some((item) => item.slug === 'cms-exact-rashi-mesha-sangha'), 'eligible members receive exact matching Sangha content');
  const exactFilter = async (params) => {
    const response = await fetch(`${base}/knowledge/articles?${new URLSearchParams({ moduleType: 'astrology_knowledge', ...params })}`);
    assert.equal(response.status, 200);
    return (await response.json()).data;
  };
  assert.ok((await exactFilter({ jyotishaType: 'house', jyotishaHouseNumber: '1' })).some((item) => item.slug === 'cms-exact-house-1'));
  assert.equal((await exactFilter({ jyotishaType: 'house', jyotishaHouseNumber: '1' })).some((item) => item.slug === 'cms-exact-house-2'), false, 'house number filters match exact integers');
  assert.ok((await exactFilter({ jyotishaType: 'nakshatra', jyotishaSubjectName: 'Ashwini' })).some((item) => item.slug === 'cms-exact-nakshatra-ashwini'));
  assert.ok((await exactFilter({ jyotishaType: 'pada', jyotishaSubjectName: 'Ashwini', jyotishaPadaNumber: '2' })).some((item) => item.slug === 'cms-exact-pada-2'));
  assert.ok((await exactFilter({ jyotishaType: 'divisional_chart', jyotishaVargaNumber: '9' })).some((item) => item.slug === 'cms-exact-divisional-d9'));
  assert.equal((await fetch(`${base}/knowledge/articles?jyotishaType=rashi&jyotishaSubjectName=Mesha`)).status, 400, 'exact filters require Astrology Knowledge module context');
  assert.equal((await fetch(`${base}/knowledge/articles?moduleType=astrology_knowledge&jyotishaSubjectName=Mesha`)).status, 400, 'exact filters require an explicit record type');
  assert.equal((await fetch(`${base}/knowledge/articles?moduleType=astrology_knowledge&jyotishaType=planet&jyotishaHouseNumber=1`)).status, 400, 'filter fields must match the selected record type');
  assert.equal((await fetch(`${base}/knowledge/articles?moduleType=astrology_knowledge&jyotishaType=house&jyotishaHouseNumber=13`)).status, 400, 'house filters reject values outside 1–12');
  assert.equal((await fetch(`${base}/knowledge/articles?moduleType=astrology_knowledge&jyotishaType=pada&jyotishaPadaNumber=5`)).status, 400, 'Pada filters reject values outside 1–4');
  assert.equal((await fetch(`${base}/knowledge/articles?moduleType=astrology_knowledge&jyotishaType=divisional_chart&jyotishaVargaNumber=61`)).status, 400, 'Varga filters reject values outside 1–60');
  assert.equal((await fetch(`${base}/knowledge/articles?moduleType=astrology_knowledge&jyotishaType=rashi&jyotishaSubjectName=`)).status, 400, 'blank exact subject filters are rejected');
  const jyotishaSearch = await fetch(`${base}/search?q=Jyotisha%20editorial%20fixture&type=astrology_knowledge`);
  const jyotishaSearchResult = (await jyotishaSearch.json()).data.results.find((item) => item.slug === jyotishaArticle.slug);
  assert.ok(jyotishaSearchResult, 'published Jyotisha knowledge is searchable by its module filter');
  assert.equal(jyotishaSearchResult.category, 'astrology_knowledge');
  const jyotishaMetadataSearch = await fetch(`${base}/search?q=Jupiter&type=astrology_knowledge`);
  assert.ok((await jyotishaMetadataSearch.json()).data.results.some((item) => item.slug === jyotishaArticle.slug), 'public search can find a published record by its typed subject name');
  const restrictedJyotishaArticle = {
    ...jyotishaArticle,
    slug: 'cms-jyotisha-restricted',
    title: { en: 'Restricted Jyotisha metadata fixture' },
    summary: { en: 'Restricted summary must stay hidden.' },
    body: { en: 'Restricted body must stay hidden.' },
    jyotishaDetails: { subjectName: 'Private jyotisha metadata needle' },
    knowledgeDetails: { ...jyotishaArticle.knowledgeDetails, practiceClassification: 'initiation_restricted' },
  };
  const restrictedJyotishaCreate = await fetch(`${base}/admin/articles`, { method: 'POST', headers: adminHeaders, body: JSON.stringify(restrictedJyotishaArticle) });
  assert.equal(restrictedJyotishaCreate.status, 201);
  const restrictedJyotishaDraft = (await restrictedJyotishaCreate.json()).data;
  assert.equal((await approveAndPublish(restrictedJyotishaDraft._id)).status, 200);
  const restrictedJyotishaDetail = await fetch(`${base}/knowledge/articles/${restrictedJyotishaArticle.slug}`);
  const restrictedJyotishaPublic = (await restrictedJyotishaDetail.json()).data;
  assert.equal(restrictedJyotishaPublic.body.en, '', 'initiation-restricted article body remains hidden');
  assert.equal('jyotishaDetails' in restrictedJyotishaPublic, false, 'private typed subject details are not included in restricted public responses');
  const hiddenJyotishaMetadataSearch = await fetch(`${base}/search?q=Private%20jyotisha%20metadata%20needle&type=astrology_knowledge`);
  assert.ok(!(await hiddenJyotishaMetadataSearch.json()).data.results.some((item) => item.slug === restrictedJyotishaArticle.slug), 'restricted Jyotisha metadata is not searchable');
  const publicList = await fetch(`${base}/knowledge/articles?moduleType=vedic_knowledge`);
  assert.equal(publicList.status, 200);
  const listedArticles = (await publicList.json()).data;
  const listedArticle = listedArticles.find((article) => article.slug === baseArticle.slug);
  assert.ok(listedArticle);
  assertRightsMetadataHidden(listedArticle);

  const unverifiedAssetBody = {
    ...baseArticle,
    slug: 'cms-unverified-assets',
    coverImage: 'https://example.test/unverified-cover.jpg',
    coverImageRights: { basis: 'unknown' },
    knowledgeDetails: {
      media: { imageUrl: 'https://example.test/unverified-image.jpg' },
      course: { lessons: [{ id: 'asset-lesson', title: 'Asset lesson', videoUrl: 'https://example.test/unverified-video.mp4' }] },
    },
  };
  const unverifiedAssetCreate = await fetch(`${base}/admin/articles`, { method: 'POST', headers: adminHeaders, body: JSON.stringify(unverifiedAssetBody) });
  assert.equal(unverifiedAssetCreate.status, 201);
  const unverifiedAssetDraft = (await unverifiedAssetCreate.json()).data;
  const unverifiedAssetApproval = await fetch(`${base}/admin/articles/${unverifiedAssetDraft._id}/approve`, { method: 'PATCH', headers: adminHeaders, body: '{}' });
  assert.equal(unverifiedAssetApproval.status, 200, 'editorial approval remains separate from media publication checks');
  const unverifiedAssetPublish = await fetch(`${base}/admin/articles/${unverifiedAssetDraft._id}/publish`, { method: 'PATCH', headers: adminHeaders, body: '{}' });
  assert.equal(unverifiedAssetPublish.status, 409, 'cover, embedded, and lesson media without complete rights must not publish');

  const rightsRotationCreate = await fetch(`${base}/admin/articles`, {
    method: 'POST', headers: adminHeaders,
    body: JSON.stringify({ ...baseArticle, slug: 'cms-cover-rights-rotation', coverImage: '/images/first-cover.jpg' }),
  });
  assert.equal(rightsRotationCreate.status, 201);
  const rightsRotationDraft = (await rightsRotationCreate.json()).data;
  const rightsRotationEdit = await fetch(`${base}/admin/articles/${rightsRotationDraft._id}`, {
    method: 'PATCH', headers: adminHeaders,
    body: JSON.stringify({ coverImage: '/images/replacement-cover.jpg', coverImageRights: { basis: 'unknown' } }),
  });
  assert.equal(rightsRotationEdit.status, 200);
  assert.equal((await rightsRotationEdit.json()).data.coverImageRights.basis, 'unknown');
  const rightsRotationPublish = await approveAndPublish(rightsRotationDraft._id);
  assert.equal(rightsRotationPublish.status, 409, 'replacing a cover image with unknown rights must require a fresh rights declaration');

  const partialEdit = await fetch(`${base}/admin/articles/${created._id}`, {
    method: 'PATCH', headers: editorHeaders, body: JSON.stringify({ contentPath: { topic: 'Edited topic' } }),
  });
  assert.equal(partialEdit.status, 200);
  const edited = (await partialEdit.json()).data;
  assert.equal(edited.status, 'draft');
  assert.equal(edited.createdBy, admin._id, 'later editors cannot replace the original creator identity');
  assert.equal(edited.editedBy, editor._id, 'the authenticated editing account is recorded');
  assert.equal(edited.reviewedBy, '');
  assert.equal(edited.contentPath.section, 'Veda');
  assert.equal(edited.contentPath.subsection, 'Study');
  assert.equal(edited.contentPath.topic, 'Edited topic');
  assert.equal(edited.knowledgeDetails.historicalBackground.en, baseArticle.knowledgeDetails.historicalBackground.en);
  const attributionListResponse = await fetch(`${base}/admin/articles?search=${encodeURIComponent(baseArticle.slug)}`, { headers: adminHeaders });
  assert.equal(attributionListResponse.status, 200);
  const attributionList = (await attributionListResponse.json()).data.find((article) => article._id === created._id);
  assert.deepEqual(attributionList.createdBy, { _id: admin._id, fullName: admin.fullName, email: admin.email });
  assert.deepEqual(attributionList.editedBy, { _id: editor._id, fullName: editor.fullName, email: editor.email });
  const attributionHistoryResponse = await fetch(`${base}/admin/articles/${created._id}/revisions`, { headers: adminHeaders });
  const attributionHistory = (await attributionHistoryResponse.json()).data;
  assert.equal(attributionHistory[0].snapshot.bodyFormat, 'markdown');
  assert.equal(attributionHistory.at(-1).snapshot.bodyFormat, 'markdown');
  assert.equal(attributionHistory.at(-1).snapshot.createdBy, admin._id);
  assert.equal(attributionHistory.at(-1).snapshot.editedBy, editor._id);
  const privateAfterEdit = await fetch(`${base}/knowledge/articles/${baseArticle.slug}`);
  assert.equal(privateAfterEdit.status, 404);

  const republish = await approveAndPublish(created._id);
  assert.equal(republish.status, 200);

  const premiumCreate = await fetch(`${base}/admin/articles`, {
    method: 'POST', headers: adminHeaders,
    body: JSON.stringify({ ...baseArticle, slug: 'cms-premium-article', accessPolicy: { anyOf: ['premium'] } }),
  });
  assert.equal(premiumCreate.status, 201);
  const premiumDraft = (await premiumCreate.json()).data;
  const premiumPublish = await approveAndPublish(premiumDraft._id);
  assert.equal(premiumPublish.status, 200);
  const premiumReaderDetail = await fetch(`${base}/knowledge/articles/cms-premium-article`, { headers: readerHeaders });
  assert.equal(premiumReaderDetail.status, 404);
  const premiumAdminDetail = await fetch(`${base}/knowledge/articles/cms-premium-article`, { headers: adminHeaders });
  assert.equal(premiumAdminDetail.status, 200);

  const courseBody = {
    ...baseArticle,
    slug: 'cms-sangha-course-test',
    moduleType: 'yoga_meditation',
    contentPath: { section: 'Yoga & Dhyana', subsection: 'Dhyana', topic: 'Guided session' },
    accessPolicy: { anyOf: ['sangha'] },
    knowledgeDetails: {
      introduction: { en: 'A test-only course introduction.' },
      detailedExplanation: { en: 'A test-only explanation.' },
      instructions: { en: 'A test-only instruction, not a practice recommendation.' },
      benefits: { en: 'No health claim; test data only.' },
      limitations: { en: 'Test limitation.' },
      precautions: { en: 'Test precaution.' },
      references: ['Test fixture reference only.'],
      practiceClassification: 'scholarly',
      course: {
        title: 'Test-only guided session', format: 'guided_session',
        lessons: [{ id: 'lesson-1', title: 'Test lesson', summary: 'No playable media is configured.', durationMinutes: 5, references: ['Test source'] }],
      },
    },
  };
  const courseCreate = await fetch(`${base}/admin/articles`, { method: 'POST', headers: adminHeaders, body: JSON.stringify(courseBody) });
  assert.equal(courseCreate.status, 201);
  const courseDraft = (await courseCreate.json()).data;
  const coursePublish = await approveAndPublish(courseDraft._id);
  assert.equal(coursePublish.status, 200);
  const courseDenied = await fetch(`${base}/users/course-progress/${courseBody.slug}`, { headers: readerHeaders });
  assert.equal(courseDenied.status, 403, 'a free account cannot read progress for a Sangha-only course');
  const emptyProgress = await fetch(`${base}/users/course-progress/${courseBody.slug}`, { headers: sanghaHeaders });
  assert.equal(emptyProgress.status, 200);
  assert.deepEqual((await emptyProgress.json()).data.completedLessons, []);
  const invalidProgress = await fetch(`${base}/users/course-progress/${courseBody.slug}`, {
    method: 'PUT', headers: sanghaHeaders, body: JSON.stringify({ completedLessons: ['not-a-course-lesson'] }),
  });
  assert.equal(invalidProgress.status, 400, 'progress cannot name an unpublished or unknown lesson');
  const progressSave = await fetch(`${base}/users/course-progress/${courseBody.slug}`, {
    method: 'PUT', headers: sanghaHeaders, body: JSON.stringify({ completedLessons: ['lesson-1'] }),
  });
  assert.equal(progressSave.status, 200);
  assert.deepEqual((await progressSave.json()).data.completedLessons, ['lesson-1']);
  const progressReload = await fetch(`${base}/users/course-progress/${courseBody.slug}`, { headers: sanghaHeaders });
  assert.deepEqual((await progressReload.json()).data.completedLessons, ['lesson-1']);

  const restrictedBody = {
    ...baseArticle,
    slug: 'cms-restricted-tantra-test',
    moduleType: 'tantra_agama',
    summary: { en: 'PRIVATE INITIATION TEST SECRET in summary' },
    body: { en: 'PRIVATE INITIATION TEST SECRET in article body' },
    tags: ['private-secret-tag'],
    sourceReferences: ['private-secret-source-reference'],
    seo: { title: 'private-secret-seo-title', description: 'private-secret-seo-description' },
    accessPolicy: { anyOf: ['public'], allowedUserIds: ['private-secret-user-id'], price: 999, currency: 'AED' },
    coverImage: 'https://example.test/private-initiation-cover.jpg',
    coverImageRights: { basis: 'original', translator: 'CMS fixture editor' },
    knowledgeDetails: {
      practiceClassification: 'initiation_restricted',
      historicalBackground: { en: 'Public scholarly context for a test fixture.' },
      philosophicalFoundations: { en: 'Public philosophical context for a test fixture.' },
      scripturalSources: ['Public source reference for a fixture.'],
      references: ['Public citation for a fixture.'],
      instructions: { en: 'PRIVATE INITIATION TEST SECRET in instructions' },
      benefits: { en: 'PRIVATE INITIATION TEST SECRET in claimed benefits' },
      limitations: { en: 'PRIVATE INITIATION TEST SECRET in limitations' },
      precautions: { en: 'PRIVATE INITIATION TEST SECRET in precautions' },
      mantras: ['PRIVATE INITIATION TEST SECRET mantra topic'],
      yantras: ['PRIVATE INITIATION TEST SECRET yantra topic'],
      rituals: ['PRIVATE INITIATION TEST SECRET ritual topic'],
      deitySystems: ['PRIVATE INITIATION TEST SECRET deity system'],
      upasana: { en: 'PRIVATE INITIATION TEST SECRET in upasana' },
      sampradaya: { en: 'PRIVATE INITIATION TEST SECRET in sampradaya' },
      guruShishya: { en: 'PRIVATE INITIATION TEST SECRET in guru-shishya details' },
      sanskritTerms: [{ term: 'restricted-term', meaning: { en: 'PRIVATE INITIATION TEST SECRET' } }],
      media: {
        imageUrl: 'https://example.test/private-initiation-image.jpg',
        imageRights: { basis: 'original', translator: 'CMS fixture editor' },
        videoUrl: 'https://example.test/private-initiation-video.mp4',
        videoRights: { basis: 'original', translator: 'CMS fixture editor' },
        audioUrl: 'https://example.test/private-initiation-audio.mp3',
        audioRights: { basis: 'original', translator: 'CMS fixture editor' },
      },
      course: {
        title: 'PRIVATE INITIATION TEST SECRET course',
        format: 'course',
        lessons: [{ id: 'restricted-lesson', title: 'PRIVATE INITIATION TEST SECRET lesson', summary: 'PRIVATE INITIATION TEST SECRET lesson summary', durationMinutes: 2, videoUrl: 'https://example.test/private-lesson.mp4', videoRights: { basis: 'original', translator: 'CMS fixture editor' }, audioUrl: 'https://example.test/private-lesson.mp3', audioRights: { basis: 'original', translator: 'CMS fixture editor' } }],
      },
    },
  };
  const restrictedCreate = await fetch(`${base}/admin/articles`, { method: 'POST', headers: adminHeaders, body: JSON.stringify(restrictedBody) });
  assert.equal(restrictedCreate.status, 201);
  const restrictedDraft = (await restrictedCreate.json()).data;
  const restrictedPublish = await approveAndPublish(restrictedDraft._id);
  assert.equal(restrictedPublish.status, 200);
  const restrictedDetail = await fetch(`${base}/knowledge/articles/${restrictedBody.slug}`);
  assert.equal(restrictedDetail.status, 200);
  const publicDetailEntry = (await restrictedDetail.json()).data;
  const restrictedList = await fetch(`${base}/knowledge/articles?moduleType=tantra_agama`);
  assert.equal(restrictedList.status, 200);
  const publicListEntry = (await restrictedList.json()).data.find((item) => item.slug === restrictedBody.slug);
  assert.ok(publicListEntry, 'the initiation-restricted article remains discoverable in the public catalogue');
  for (const publicEntry of [publicDetailEntry, publicListEntry]) {
    assert.equal(publicEntry.body.en, '');
    assert.equal(publicEntry.summary.en, '');
    assert.equal(publicEntry.subtitle.en, '');
    assert.equal('coverImage' in publicEntry, false);
    assert.equal('coverImageRights' in publicEntry, false);
    assert.equal('seo' in publicEntry, false);
    assert.equal('tags' in publicEntry, false);
    assert.equal('sourceReferences' in publicEntry, false);
    assert.equal('author' in publicEntry, false);
    assert.deepEqual(publicEntry.accessPolicy, { anyOf: ['public'] }, 'restricted public responses must not expose allowed user IDs or private pricing fields');
    assert.equal(publicEntry.knowledgeDetails.historicalBackground.en, restrictedBody.knowledgeDetails.historicalBackground.en);
    assert.equal(publicEntry.knowledgeDetails.philosophicalFoundations.en, restrictedBody.knowledgeDetails.philosophicalFoundations.en);
    assert.equal('instructions' in publicEntry.knowledgeDetails, false);
    assert.equal('benefits' in publicEntry.knowledgeDetails, false);
    assert.equal('limitations' in publicEntry.knowledgeDetails, false);
    assert.equal('precautions' in publicEntry.knowledgeDetails, false);
    assert.equal('mantras' in publicEntry.knowledgeDetails, false);
    assert.equal('yantras' in publicEntry.knowledgeDetails, false);
    assert.equal('rituals' in publicEntry.knowledgeDetails, false);
    assert.equal('deitySystems' in publicEntry.knowledgeDetails, false);
    assert.equal('upasana' in publicEntry.knowledgeDetails, false);
    assert.equal('sampradaya' in publicEntry.knowledgeDetails, false);
    assert.equal('guruShishya' in publicEntry.knowledgeDetails, false);
    assert.equal('sanskritTerms' in publicEntry.knowledgeDetails, false);
    assert.equal('media' in publicEntry.knowledgeDetails, false);
    assert.equal('course' in publicEntry.knowledgeDetails, false);
    assert.equal(JSON.stringify(publicEntry).includes('PRIVATE INITIATION TEST SECRET'), false);
    assert.equal(JSON.stringify(publicEntry).includes('private-initiation-'), false);
  }
  const restrictedSecretSearch = await fetch(`${base}/knowledge/articles?moduleType=tantra_agama&q=PRIVATE%20INITIATION%20TEST%20SECRET`);
  assert.equal((await restrictedSecretSearch.json()).data.some((item) => item.slug === restrictedBody.slug), false);
  const hiddenMetadataSearch = await fetch(`${base}/search?q=PRIVATE%20INITIATION%20TEST%20SECRET&type=article`);
  const hiddenMetadataResults = (await hiddenMetadataSearch.json()).data.results;
  assert.equal(hiddenMetadataResults.some((item) => item.slug === restrictedBody.slug), false, 'global search must not match hidden article body, metadata, or SEO');
  assert.equal(JSON.stringify(hiddenMetadataResults).includes('PRIVATE INITIATION TEST SECRET'), false, 'search excerpts must not leak restricted article text');
  const hiddenTagSearch = await fetch(`${base}/search?q=private-secret-tag&type=article`);
  assert.equal((await hiddenTagSearch.json()).data.results.some((item) => item.slug === restrictedBody.slug), false, 'global search must not match tags omitted from restricted article responses');
  const hiddenTagFilter = await fetch(`${base}/knowledge/articles?tag=private-secret-tag`);
  assert.equal((await hiddenTagFilter.json()).data.some((item) => item.slug === restrictedBody.slug), false, 'public tag filters must not reveal restricted-only metadata');
  const hiddenTagQuery = await fetch(`${base}/knowledge/articles?q=private-secret-tag`);
  assert.equal((await hiddenTagQuery.json()).data.some((item) => item.slug === restrictedBody.slug), false, 'public article query must not match hidden restricted tags');
  const publicContextSearch = await fetch(`${base}/search?q=Public%20scholarly%20context&type=article`);
  const publicContextResults = (await publicContextSearch.json()).data.results;
  const publicContextMatch = publicContextResults.find((item) => item.slug === restrictedBody.slug);
  assert.ok(publicContextMatch, 'search should still match public scholarly context');
  assert.equal(publicContextMatch.excerpt.includes('Public scholarly context'), true, 'restricted search excerpts should use only public context');

  const finalPublicList = await fetch(`${base}/knowledge/articles`);
  const listed = (await finalPublicList.json()).data;
  assert.equal(listed.some((article) => article.slug === baseArticle.slug), true);
  assert.equal(listed.some((article) => article.slug === 'cms-premium-article'), false);

  const database = new DatabaseSync(databasePath);
  const snapshot = JSON.parse(database.prepare('SELECT payload FROM application_state WHERE id = 1').get().payload);
  database.close();
  const saved = snapshot.articles.find((article) => article.slug === baseArticle.slug);
  assert.equal(saved.status, 'published');
  assert.equal(saved.contentPath.section, 'Veda');
  assert.equal(saved.contentPath.topic, 'Edited topic');
  assert.equal(snapshot.articles.some((article) => article.slug === 'cms-premium-article'), true);
  const savedCourse = snapshot.articles.find((article) => article.slug === courseBody.slug);
  assert.equal(savedCourse.knowledgeDetails.course.lessons[0].id, 'lesson-1');
  const savedProgress = snapshot.users.find((user) => user._id === sanghaReader._id).courseProgress[0];
  assert.deepEqual(savedProgress.completedLessons, ['lesson-1']);
});
