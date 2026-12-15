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
import { buildBhajanCategoryOptions, buildSacredCategoryOptions, getActiveSacredTaxonomyTopic, sacredCategoryChoices } from '../src/services/content-taxonomy.service.js';

const localized = (en, ne = '', hi = '', sa = '') => ({ en, ne, hi, sa });

test('Bhajan category options include only active leaves in the designated taxonomy branch', () => {
  const nodes = [
    { _id: 'section', level: 'section', slug: 'bhajans', parentId: null },
    { _id: 'subsection', level: 'subsection', slug: 'language-category', parentId: 'section' },
    { _id: 'active', level: 'category', slug: 'regional', parentId: 'subsection', name: localized('Regional Bhajan'), order: 2 },
    { _id: 'duplicate', level: 'category', slug: 'regional-copy', parentId: 'subsection', name: localized('regional bhajan'), order: 3 },
    { _id: 'inactive', level: 'category', slug: 'old', parentId: 'subsection', name: localized('Inactive Bhajan'), isActive: false },
    { _id: 'too-long', level: 'category', slug: 'too-long', parentId: 'subsection', name: localized('x'.repeat(121)) },
    { _id: 'inactive-parent', level: 'subsection', slug: 'inactive-parent', parentId: 'section', isActive: false },
    { _id: 'blocked-child', level: 'category', slug: 'blocked', parentId: 'inactive-parent', name: localized('Blocked Bhajan') },
    { _id: 'other-section', level: 'section', slug: 'other', parentId: null },
    { _id: 'other-subsection', level: 'subsection', slug: 'language-category', parentId: 'other-section' },
    { _id: 'other-category', level: 'category', slug: 'other-language', parentId: 'other-subsection', name: localized('Not a Bhajan category') },
  ];
  assert.deepEqual(buildBhajanCategoryOptions(nodes), [
    { value: 'Regional Bhajan', label: 'Regional Bhajan', taxonomyNodeId: 'active', source: 'taxonomy' },
  ]);
});

test('Mantra and Puja category options are active and workspace-scoped while retaining legacy values', () => {
  const nodes = [
    { _id: 'm-section', level: 'section', slug: 'mantras', parentId: null, isActive: true },
    { _id: 'm-sub', level: 'subsection', slug: 'types', parentId: 'm-section', isActive: true },
    { _id: 'm-cat', level: 'category', parentId: 'm-sub', name: { en: 'Managed Stotra' }, isActive: true },
    { _id: 'off', level: 'category', parentId: 'm-sub', name: { en: 'Inactive' }, isActive: false },
    { _id: 'p-section', level: 'section', slug: 'puja-procedures', parentId: null, isActive: true },
    { _id: 'p-sub', level: 'subsection', slug: 'types', parentId: 'p-section', isActive: true },
    { _id: 'p-cat', level: 'category', parentId: 'p-sub', name: { en: 'Home Ceremony' }, isActive: true },
  ];
  assert.deepEqual(buildSacredCategoryOptions(nodes, 'mantras').map((item) => item.value), ['Managed Stotra']);
  assert.ok(sacredCategoryChoices(nodes, 'mantras').some((item) => item.value === 'Vedic Mantras'));
  assert.ok(!sacredCategoryChoices(nodes, 'mantras').some((item) => item.value === 'Home Ceremony'));
});
test('Master Admin manages the unlimited localized taxonomy and articles enforce combined access server-side', async (t) => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'veda-taxonomy-api-'));
  const databasePath = path.join(directory, 'taxonomy.sqlite');
  const priorDatabasePath = process.env.VEDA_LOCAL_DB_PATH;
  process.env.VEDA_LOCAL_DB_PATH = databasePath;
  initializeLocalStore();

  const superAdmin = {
    _id: 'taxonomy-master-fixture', fullName: 'Taxonomy Master Admin', email: 'taxonomy-master@example.test',
    role: 'super_admin', passwordHash: 'test-only-not-a-real-secret', memberships: [],
  };
  const admin = {
    _id: 'taxonomy-admin-fixture', fullName: 'Taxonomy Admin', email: 'taxonomy-admin@example.test',
    role: 'admin', passwordHash: 'test-only-not-a-real-secret', memberships: [],
  };
  const astrologer = {
    _id: 'taxonomy-astrologer-fixture', fullName: 'Taxonomy Astrologer', email: 'taxonomy-astrologer@example.test',
    role: 'astrologer', isActive: true, passwordHash: 'test-only-not-a-real-secret', memberships: [],
    adminAccess: { workspaces: ['astrology-taxonomy'], permissions: ['content.astrology-taxonomy.manage'] },
  };
  const reader = {
    _id: 'taxonomy-reader-fixture', fullName: 'Ordinary Reader', email: 'taxonomy-reader@example.test',
    role: 'user', passwordHash: 'test-only-not-a-real-secret', memberships: [],
  };
  const sanghaReader = {
    _id: 'taxonomy-sangha-fixture', fullName: 'Sangha Reader', email: 'taxonomy-sangha@example.test',
    role: 'user', passwordHash: 'test-only-not-a-real-secret', memberships: [],
  };
  const membership = {
    _id: 'taxonomy-sangha-membership-fixture', user: sanghaReader._id, planSlug: 'sangha-monthly',
    status: 'active', paymentStatus: 'paid', expiresAt: new Date(Date.now() + 30 * 86400000).toISOString(),
  };
  memoryStore.users.push(superAdmin, admin, astrologer, reader, sanghaReader);
  memoryStore.memberships.push(membership);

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
  const superHeaders = headersFor(superAdmin);
  const adminHeaders = headersFor(admin);
  const astrologyHeaders = headersFor(astrologer);
  const readerHeaders = headersFor(reader);
  const sanghaHeaders = headersFor(sanghaReader);
  const createdIds = [];
  const createNode = async (data) => {
    const response = await fetch(`${base}/admin/taxonomy`, { method: 'POST', headers: superHeaders, body: JSON.stringify(data) });
    const payload = await response.json();
    if (response.ok) createdIds.push(String(payload.data._id));
    return { response, payload };
  };
  const createAstrologyNode = async (data) => {
    const response = await fetch(`${base}/admin/taxonomy/astrology`, { method: 'POST', headers: astrologyHeaders, body: JSON.stringify(data) });
    const payload = await response.json();
    if (response.ok) createdIds.push(String(payload.data._id));
    return { response, payload };
  };

  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    memoryStore.users = memoryStore.users.filter((user) => ![superAdmin, admin, astrologer, reader, sanghaReader].includes(user));
    memoryStore.memberships = memoryStore.memberships.filter((item) => item !== membership);
    memoryStore.contentTaxonomyNodes = memoryStore.contentTaxonomyNodes.filter((node) => !createdIds.includes(String(node._id)));
    memoryStore.articles = memoryStore.articles.filter((article) => article.slug !== 'taxonomy-sangha-or-purchase-fixture');
    memoryStore.scriptures = memoryStore.scriptures.filter((item) => item.slug !== 'taxonomy-link-scripture');
    memoryStore.mantras = memoryStore.mantras.filter((item) => item.slug !== 'taxonomy-link-mantra');
    memoryStore.bhajans = memoryStore.bhajans.filter((item) => item.slug !== 'taxonomy-link-bhajan');
    memoryStore.pujas = memoryStore.pujas.filter((item) => item.slug !== 'taxonomy-link-puja');
    memoryStore.shlokas = memoryStore.shlokas.filter((item) => item.scriptureSlug !== 'taxonomy-link-scripture');
    if (priorDatabasePath === undefined) delete process.env.VEDA_LOCAL_DB_PATH;
    else process.env.VEDA_LOCAL_DB_PATH = priorDatabasePath;
    rmSync(directory, { recursive: true, force: true });
  });

  assert.equal((await fetch(`${base}/admin/taxonomy`)).status, 401, 'anonymous callers cannot read the admin taxonomy');
  assert.equal((await fetch(`${base}/admin/taxonomy`, { headers: readerHeaders })).status, 403, 'ordinary users cannot read or manage the admin taxonomy');
  assert.equal((await fetch(`${base}/admin/taxonomy`, { headers: adminHeaders })).status, 403, 'taxonomy management is restricted to Master Admin');
  assert.equal((await fetch(`${base}/admin/taxonomy`, { headers: superHeaders })).status, 200);
  assert.equal((await fetch(`${base}/admin/taxonomy/astrology`, { headers: adminHeaders })).status, 403, 'an unassigned admin cannot enter the Astrology taxonomy workspace');

  const firstSection = await createNode({
    slug: 'knowledge-main', level: 'section', parentId: null,
    name: localized('Vedic Knowledge', 'वैदिक ज्ञान', 'वैदिक ज्ञान', 'वैदिकज्ञानम्'),
    description: localized('Reviewed learning materials.'),
  });
  assert.equal(firstSection.response.status, 201);
  const sectionId = String(firstSection.payload.data._id);
  const secondSection = await createNode({
    slug: 'community-main', level: 'section', parentId: null,
    name: localized('Community', 'समुदाय'),
  });
  assert.equal(secondSection.response.status, 201);

  const invalidLevelParent = await createNode({
    slug: 'invalid-child', level: 'category', parentId: sectionId, name: localized('Invalid child'),
  });
  assert.equal(invalidLevelParent.response.status, 400, 'a category cannot skip the subsection level');
  const duplicateSibling = await createNode({
    slug: 'knowledge-main', level: 'section', parentId: null, name: localized('Duplicate root'),
  });
  assert.equal(duplicateSibling.response.status, 409, 'sibling slugs are unique');

  const subsection = await createNode({ slug: 'philosophy', level: 'subsection', parentId: sectionId, name: localized('Philosophy', 'दर्शन') });
  assert.equal(subsection.response.status, 201);
  const category = await createNode({ slug: 'vedanta', level: 'category', parentId: subsection.payload.data._id, name: localized('Vedanta', 'वेदान्त') });
  assert.equal(category.response.status, 201);
  const subcategory = await createNode({ slug: 'upanishads', level: 'subcategory', parentId: category.payload.data._id, name: localized('Upanishads', 'उपनिषद्') });
  assert.equal(subcategory.response.status, 201);
  const subcategoryId = String(subcategory.payload.data._id);
  const topic = await createNode({ slug: 'isha-upanishad', level: 'topic', parentId: subcategory.payload.data._id, name: localized('Isha Upanishad', 'ईशावास्योपनिषद्') });
  assert.equal(topic.response.status, 201);
  const topicId = String(topic.payload.data._id);
  const topicIdsByKind = {};
  for (const [kind, slug, label] of [
    ['scripture', 'scripture-link-topic', 'Scripture link topic'],
    ['mantra', 'mantra-link-topic', 'Mantra link topic'],
    ['bhajan', 'bhajan-link-topic', 'Bhajan link topic'],
    ['puja', 'puja-link-topic', 'Puja link topic'],
    ['shloka', 'shloka-link-topic', 'Shloka link topic'],
  ]) {
    const result = await createNode({ slug, level: 'topic', parentId: subcategoryId, name: localized(label) });
    assert.equal(result.response.status, 201);
    topicIdsByKind[kind] = String(result.payload.data._id);
  }

  const bhajanSection = await createNode({ slug: 'bhajans', level: 'section', parentId: null, name: localized('Bhajans') });
  assert.equal(bhajanSection.response.status, 201);
  const bhajanCategorySubsection = await createNode({ slug: 'language-category', level: 'subsection', parentId: bhajanSection.payload.data._id, name: localized('Language / category') });
  assert.equal(bhajanCategorySubsection.response.status, 201);
  const bhajanCategoryNode = await createNode({ slug: 'maithili-bhajan', level: 'category', parentId: bhajanCategorySubsection.payload.data._id, name: localized('Maithili Bhajan', 'मैथिली भजन') });
  assert.equal(bhajanCategoryNode.response.status, 201);

  const astrologyRoot = await createAstrologyNode({ slug: 'astrology', level: 'section', parentId: null, name: localized('Astrology') });
  assert.equal(astrologyRoot.response.status, 201, JSON.stringify(astrologyRoot.payload));
  const astrologyRootId = String(astrologyRoot.payload.data._id);
  const astrologySubsection = await createAstrologyNode({ slug: 'jyotisha-topics', level: 'subsection', parentId: astrologyRootId, name: localized('Jyotisha topics') });
  assert.equal(astrologySubsection.response.status, 201, JSON.stringify(astrologySubsection.payload));
  const astrologyCategory = await createAstrologyNode({ slug: 'graha', level: 'category', parentId: astrologySubsection.payload.data._id, name: localized('Graha') });
  assert.equal(astrologyCategory.response.status, 201, JSON.stringify(astrologyCategory.payload));
  const astrologySubcategory = await createAstrologyNode({ slug: 'graha-varga', level: 'subcategory', parentId: astrologyCategory.payload.data._id, name: localized('Graha divisions') });
  assert.equal(astrologySubcategory.response.status, 201, JSON.stringify(astrologySubcategory.payload));
  const astrologyTopic = await createAstrologyNode({ slug: 'planetary-transits', level: 'topic', parentId: astrologySubcategory.payload.data._id, name: localized('Planetary transits') });
  assert.equal(astrologyTopic.response.status, 201, JSON.stringify(astrologyTopic.payload));
  const astrologyTopicId = String(astrologyTopic.payload.data._id);
  const scopedNodesResponse = await fetch(`${base}/admin/taxonomy/astrology`, { headers: astrologyHeaders });
  assert.equal(scopedNodesResponse.status, 200);
  const scopedNodes = (await scopedNodesResponse.json()).data;
  assert.deepEqual(scopedNodes.map((node) => node.slug).sort(), ['astrology', 'graha', 'graha-varga', 'jyotisha-topics', 'planetary-transits']);
  assert.equal((await fetch(`${base}/admin/taxonomy`, { headers: astrologyHeaders })).status, 403, 'Astrology taxonomy access does not expose the full taxonomy');

  const crossBranchCreate = await createAstrologyNode({ slug: 'cross-branch-category', level: 'category', parentId: bhajanCategorySubsection.payload.data._id, name: localized('Should be blocked') });
  assert.equal(crossBranchCreate.response.status, 403, 'an Astrology grant cannot create beneath the Bhajan branch');
  const crossBranchEdit = await fetch(`${base}/admin/taxonomy/astrology/${encodeURIComponent(String(bhajanSection.payload.data._id))}`, {
    method: 'PATCH', headers: astrologyHeaders, body: JSON.stringify({ name: localized('Unauthorized change') }),
  });
  assert.equal(crossBranchEdit.status, 403, 'an Astrology grant cannot edit the Bhajan section');
  const crossBranchDelete = await fetch(`${base}/admin/taxonomy/astrology/${encodeURIComponent(String(bhajanSection.payload.data._id))}`, { method: 'DELETE', headers: astrologyHeaders });
  assert.equal(crossBranchDelete.status, 403, 'an Astrology grant cannot delete the Bhajan section');
  const rootMoveAttempt = await fetch(`${base}/admin/taxonomy/astrology/${encodeURIComponent(astrologyRootId)}`, {
    method: 'PATCH', headers: astrologyHeaders, body: JSON.stringify({ slug: 'bhajans' }),
  });
  assert.equal(rootMoveAttempt.status, 403, 'an Astrology root cannot be renamed into another taxonomy branch');
  const crossBranchReorder = await fetch(`${base}/admin/taxonomy/astrology/reorder`, {
    method: 'PATCH', headers: astrologyHeaders,
    body: JSON.stringify({ level: 'section', parentId: null, orderedIds: [String(bhajanSection.payload.data._id)] }),
  });
  assert.equal(crossBranchReorder.status, 400, 'Astrology root reordering cannot include unrelated section IDs');
  const scopedReorder = await fetch(`${base}/admin/taxonomy/astrology/reorder`, {
    method: 'PATCH', headers: astrologyHeaders,
    body: JSON.stringify({ level: 'section', parentId: null, orderedIds: [astrologyRootId] }),
  });
  assert.equal(scopedReorder.status, 200, await scopedReorder.clone().text());

  const bhajanCategoriesResponse = await fetch(`${base}/admin/sacred/bhajan-categories`, { headers: superHeaders });
  assert.equal(bhajanCategoriesResponse.status, 200);
  const bhajanCategories = (await bhajanCategoriesResponse.json()).data;
  assert.deepEqual(bhajanCategories.filter((item) => item.source === 'standard').map((item) => item.value), ['Nepali Bhajan', 'Hindi Bhajan', 'Other Bhajan']);
  assert.ok(bhajanCategories.some((item) => item.value === 'Maithili Bhajan' && item.source === 'taxonomy'));
  const publicBhajanCategoriesResponse = await fetch(`${base}/scriptures/bhajan-categories`);
  assert.equal(publicBhajanCategoriesResponse.status, 200);
  const publicBhajanCategories = (await publicBhajanCategoriesResponse.json()).data;
  assert.deepEqual(publicBhajanCategories.map((item) => item.value), ['Nepali Bhajan', 'Hindi Bhajan', 'Other Bhajan', 'Maithili Bhajan'], 'public categories include a newly managed label before a Bhajan is published under it');
  assert.deepEqual(publicBhajanCategories[3], { value: 'Maithili Bhajan', label: 'Maithili Bhajan' }, 'public options expose labels without taxonomy administration metadata');
  const deniedBhajanCategories = await fetch(`${base}/admin/sacred/bhajan-categories`, { headers: adminHeaders });
  assert.equal(deniedBhajanCategories.status, 403, 'category options require an existing Bhajan or sacred-content permission');

  const sacredTopicOptions = await fetch(`${base}/admin/sacred/taxonomy-topics/mantras`, { headers: superHeaders });
  assert.equal(sacredTopicOptions.status, 200);
  const sacredTopics = (await sacredTopicOptions.json()).data;
  assert.ok(sacredTopics.some((item) => item._id === topicIdsByKind.mantra));
  assert.ok(!sacredTopics.some((item) => item._id === astrologyTopicId), 'Astrology branch topics are not offered in sacred-content selectors');
  const retainedLegacyLink = await getActiveSacredTaxonomyTopic(astrologyTopicId, { taxonomyTopicId: astrologyTopicId });
  assert.equal(retainedLegacyLink.contentPath.topic, 'Planetary transits', 'an exact existing legacy link remains valid for non-topic edits');
  const deniedTopicOptions = await fetch(`${base}/admin/sacred/taxonomy-topics/mantras`, { headers: adminHeaders });
  assert.equal(deniedTopicOptions.status, 403, 'topic options require a workspace permission');

  const reorder = await fetch(`${base}/admin/taxonomy/reorder`, {
    method: 'PATCH', headers: superHeaders,
    body: JSON.stringify({ level: 'section', parentId: null, orderedIds: [secondSection.payload.data._id, firstSection.payload.data._id, bhajanSection.payload.data._id, astrologyRootId] }),
  });
  assert.equal(reorder.status, 200, 'Master Admin can reorder root sections');
  const orderedSections = (await reorder.json()).data;
  assert.deepEqual(orderedSections.map((node) => node.slug), ['community-main', 'knowledge-main', 'bhajans', 'astrology']);
  assert.deepEqual(orderedSections.map((node) => node.order), [0, 1, 2, 3]);

  const incompleteReorder = await fetch(`${base}/admin/taxonomy/reorder`, {
    method: 'PATCH', headers: superHeaders,
    body: JSON.stringify({ level: 'section', parentId: null, orderedIds: [firstSection.payload.data._id] }),
  });
  assert.equal(incompleteReorder.status, 400, 'reorder requests must include every sibling exactly once');

  const translatedEdit = await fetch(`${base}/admin/taxonomy/${encodeURIComponent(topicId)}`, {
    method: 'PATCH', headers: superHeaders,
    body: JSON.stringify({ name: localized('Isha Upanishad (updated)', 'ईशावास्योपनिषद् (परिमार्जित)', 'ईशावास्योपनिषद्', 'ईशावास्योपनिषत्') }),
  });
  assert.equal(translatedEdit.status, 200);
  assert.equal((await translatedEdit.json()).data.name.ne, 'ईशावास्योपनिषद् (परिमार्जित)');

  const protectedDelete = await fetch(`${base}/admin/taxonomy/${encodeURIComponent(sectionId)}`, { method: 'DELETE', headers: superHeaders });
  assert.equal(protectedDelete.status, 409, 'parents with descendants cannot be deleted');

  const article = {
    slug: 'taxonomy-sangha-or-purchase-fixture',
    title: localized('Taxonomy entitlement fixture', 'वर्गीकरण पहुँच परीक्षण'),
    summary: localized('A temporary fixture for backend entitlement testing.'),
    body: localized('Test-only article content. This is not a scripture or scholarly claim.'),
    moduleType: 'vedic_knowledge',
    sourceReferences: ['Temporary test fixture; not a real citation.'],
    contentRights: { basis: 'original', translator: 'Taxonomy test author' },
    taxonomyTopicId: topicId,
    accessPolicy: { anyOf: ['individual_purchase', 'sangha'] },
  };
  const createArticle = await fetch(`${base}/admin/articles`, { method: 'POST', headers: superHeaders, body: JSON.stringify(article) });
  assert.equal(createArticle.status, 201);
  const createdArticle = (await createArticle.json()).data;
  assert.equal(createdArticle.taxonomyTopicId, topicId);
  assert.deepEqual(createdArticle.contentPath, {
    section: 'Vedic Knowledge', subsection: 'Philosophy', category: 'Vedanta',
    subcategory: 'Upanishads', topic: 'Isha Upanishad (updated)',
  }, 'article path is derived from the current taxonomy, not arbitrary submitted labels');

  const clearArticleTopic = await fetch(`${base}/admin/articles/${encodeURIComponent(createdArticle._id)}`, {
    method: 'PATCH', headers: superHeaders, body: JSON.stringify({ taxonomyTopicId: '' }),
  });
  assert.equal(clearArticleTopic.status, 200);
  const unlinkedArticle = (await clearArticleTopic.json()).data;
  assert.equal(unlinkedArticle.taxonomyTopicId, '');
  assert.equal(Object.values(unlinkedArticle.contentPath || {}).some(Boolean), false, 'unlinking a topic clears its derived content path');

  const relinkArticleTopic = await fetch(`${base}/knowledge/articles/drafts/${encodeURIComponent(createdArticle._id)}`, {
    method: 'PATCH', headers: superHeaders, body: JSON.stringify({ taxonomyTopicId: topicId }),
  });
  assert.equal(relinkArticleTopic.status, 200);
  assert.deepEqual((await relinkArticleTopic.json()).data.contentPath, createdArticle.contentPath, 'relinking derives the complete path again');

  const approval = await fetch(`${base}/admin/articles/${encodeURIComponent(createdArticle._id)}/approve`, {
    method: 'PATCH', headers: superHeaders, body: '{}',
  });
  assert.equal(approval.status, 200, await approval.clone().text());
  assert.equal((await approval.json()).data.status, 'approved');
  const publish = await fetch(`${base}/admin/articles/${encodeURIComponent(createdArticle._id)}/publish`, {
    method: 'PATCH', headers: superHeaders, body: '{}',
  });
  assert.equal(publish.status, 200, 'the fixture article has the rights and source fields required by publication review');

  const createLinkedSacred = async (collection, body) => {
    const response = await fetch(`${base}/admin/sacred/${collection}`, { method: 'POST', headers: superHeaders, body: JSON.stringify(body) });
    return { response, payload: await response.json() };
  };
  const linkedSacred = {};
  const createdScripture = await createLinkedSacred('scriptures', {
    slug: 'taxonomy-link-scripture', title: localized('Taxonomy link Scripture'), contributor: '  Scripture fixture editor  ', taxonomyTopicId: topicIdsByKind.scripture,
    tradition: 'Shruti', classification: 'Other', description: localized('Temporary taxonomy integration fixture.'),
    chapters: [{ number: 1, title: localized('Fixture chapter'), versesCount: 1 }],
  });
  assert.equal(createdScripture.response.status, 201, createdScripture.payload.message);
  linkedSacred.scripture = createdScripture.payload.data;
  assert.equal(linkedSacred.scripture.taxonomyTopicId, topicIdsByKind.scripture);
  assert.equal(linkedSacred.scripture.contributor, 'Scripture fixture editor', 'contributor names are trimmed and persisted');
  assert.deepEqual(linkedSacred.scripture.contentPath, { section: 'Vedic Knowledge', subsection: 'Philosophy', category: 'Vedanta', subcategory: 'Upanishads', topic: 'Scripture link topic' });

  const invalidTopicMantra = await createLinkedSacred('mantras', { slug: 'taxonomy-invalid-topic-mantra', title: localized('Invalid taxonomy fixture'), category: 'Vedic Mantras', deity: 'Test', taxonomyTopicId: 'missing-topic' });
  assert.equal(invalidTopicMantra.response.status, 400, 'a client cannot create a sacred link to a missing or incomplete topic');
  const spoofedPathMantra = await createLinkedSacred('mantras', { slug: 'taxonomy-spoofed-path-mantra', title: localized('Spoofed path fixture'), category: 'Vedic Mantras', deity: 'Test', taxonomyTopicId: topicIdsByKind.mantra, contentPath: { topic: 'Client supplied label' } });
  assert.equal(spoofedPathMantra.response.status, 400, 'clients cannot submit a taxonomy contentPath');
  const oversizedContributor = await createLinkedSacred('mantras', { slug: 'taxonomy-long-contributor', title: localized('Long contributor fixture'), category: 'Vedic Mantras', deity: 'Test', contributor: 'x'.repeat(301) });
  assert.equal(oversizedContributor.response.status, 400, 'contributor credits are bounded to 300 characters');

  const createdMantra = await createLinkedSacred('mantras', { slug: 'taxonomy-link-mantra', title: localized('Taxonomy link Mantra'), category: 'Vedic Mantras', deity: 'Test deity', contributor: 'Mantra fixture editor', taxonomyTopicId: topicIdsByKind.mantra });
  assert.equal(createdMantra.response.status, 201, createdMantra.payload.message);
  linkedSacred.mantra = createdMantra.payload.data;
  assert.equal(linkedSacred.mantra.contributor, 'Mantra fixture editor');
  const createdBhajan = await createLinkedSacred('bhajans', { slug: 'taxonomy-link-bhajan', title: localized('Taxonomy link Bhajan'), deity: 'Test deity', contributor: 'Bhajan fixture editor', bhajanType: 'Kirtan', bhajanCategory: 'Nepali Bhajan', taxonomyTopicId: topicIdsByKind.bhajan });
  assert.equal(createdBhajan.response.status, 201, createdBhajan.payload.message);
  linkedSacred.bhajan = createdBhajan.payload.data;
  assert.equal(linkedSacred.bhajan.bhajanCategory, 'Nepali Bhajan');
  assert.equal(linkedSacred.bhajan.contributor, 'Bhajan fixture editor');
  assert.equal(linkedSacred.bhajan.contentPath.topic, 'Bhajan link topic');
  const crossBranchBhajanCreate = await createLinkedSacred('bhajans', { slug: 'taxonomy-cross-branch-bhajan', title: localized('Blocked cross-branch fixture'), deity: 'Test deity', bhajanType: 'Kirtan', bhajanCategory: 'Nepali Bhajan', taxonomyTopicId: astrologyTopicId });
  assert.equal(crossBranchBhajanCreate.response.status, 403, 'a sacred record cannot be created with an Astrology-only topic');
  const crossBranchBhajanUpdate = await fetch(`${base}/admin/sacred/bhajans/${encodeURIComponent(linkedSacred.bhajan._id)}`, { method: 'PATCH', headers: superHeaders, body: JSON.stringify({ taxonomyTopicId: astrologyTopicId }) });
  assert.equal(crossBranchBhajanUpdate.status, 403, 'a sacred record cannot be moved into the Astrology taxonomy branch');
  const bhajanAfterRejectedUpdate = await fetch(`${base}/admin/sacred/bhajans?search=taxonomy-link-bhajan`, { headers: superHeaders });
  assert.equal(bhajanAfterRejectedUpdate.status, 200);
  const savedBhajanAfterRejectedUpdate = (await bhajanAfterRejectedUpdate.json()).data.find((item) => String(item._id) === String(linkedSacred.bhajan._id));
  assert.equal(savedBhajanAfterRejectedUpdate?.taxonomyTopicId, topicIdsByKind.bhajan, 'a rejected assignment leaves the stored taxonomy link unchanged');
  const createdPuja = await createLinkedSacred('puja-procedures', { slug: 'taxonomy-link-puja', title: localized('Taxonomy link Puja'), category: 'Daily Puja', deity: 'Test deity', contributor: 'Puja fixture editor', taxonomyTopicId: topicIdsByKind.puja });
  assert.equal(createdPuja.response.status, 201, createdPuja.payload.message);
  linkedSacred.puja = createdPuja.payload.data;
  assert.equal(linkedSacred.puja.contributor, 'Puja fixture editor');
  const createdShloka = await createLinkedSacred('shlokas', { scriptureSlug: 'taxonomy-link-scripture', chapterNumber: 1, verseNumber: 1, contributor: 'Shloka fixture editor', taxonomyTopicId: topicIdsByKind.shloka });
  assert.equal(createdShloka.response.status, 201, createdShloka.payload.message);
  linkedSacred.shloka = createdShloka.payload.data;
  assert.equal(linkedSacred.shloka.contributor, 'Shloka fixture editor');

  const collectionByKind = { scripture: 'scriptures', mantra: 'mantras', bhajan: 'bhajans', puja: 'puja-procedures', shloka: 'shlokas' };
  for (const kind of Object.keys(collectionByKind)) {
    const deleteLinkedTopic = await fetch(`${base}/admin/taxonomy/${encodeURIComponent(topicIdsByKind[kind])}`, { method: 'DELETE', headers: superHeaders });
    assert.equal(deleteLinkedTopic.status, 409, `${kind} links must protect their taxonomy topic from deletion`);
  }
  const clearBhajanTopic = await fetch(`${base}/admin/sacred/bhajans/${encodeURIComponent(linkedSacred.bhajan._id)}`, { method: 'PATCH', headers: superHeaders, body: JSON.stringify({ taxonomyTopicId: '' }) });
  assert.equal(clearBhajanTopic.status, 200);
  const unlinkedBhajan = (await clearBhajanTopic.json()).data;
  assert.equal(unlinkedBhajan.taxonomyTopicId, '');
  assert.equal(unlinkedBhajan.contentPath, undefined);
  assert.equal(unlinkedBhajan.bhajanCategory, 'Nepali Bhajan', 'removing a managed-topic link must not rewrite the existing language category');
  const deleteUnlinkedBhajanTopic = await fetch(`${base}/admin/taxonomy/${encodeURIComponent(topicIdsByKind.bhajan)}`, { method: 'DELETE', headers: superHeaders });
  assert.equal(deleteUnlinkedBhajanTopic.status, 200, 'an empty taxonomy topic can be deleted after its sacred link is removed');

  const deniedDetail = await fetch(`${base}/knowledge/articles/${article.slug}`, { headers: readerHeaders });
  assert.equal(deniedDetail.status, 404, 'ordinary readers cannot access a Sangha OR purchase article');
  const deniedList = await fetch(`${base}/knowledge/articles?taxonomyTopicId=${encodeURIComponent(topicId)}`, { headers: readerHeaders });
  assert.equal((await deniedList.json()).data.some((item) => item.slug === article.slug), false, 'filtered lists also enforce access on the backend');

  const grantedDetail = await fetch(`${base}/knowledge/articles/${article.slug}`, { headers: sanghaHeaders });
  assert.equal(grantedDetail.status, 200, 'active Sangha membership satisfies the OR policy although purchase entitlement is not configured');
  const deliveredArticle = (await grantedDetail.json()).data;
  assert.deepEqual(deliveredArticle.taxonomyPath.map((node) => node.level), ['section', 'subsection', 'category', 'subcategory', 'topic']);
  assert.equal(deliveredArticle.taxonomyPath[0].name.ne, 'वैदिक ज्ञान');
  assert.equal(deliveredArticle.contentPath.topic, 'Isha Upanishad (updated)');
  const grantedList = await fetch(`${base}/knowledge/articles?taxonomyTopicId=${encodeURIComponent(topicId)}`, { headers: sanghaHeaders });
  assert.equal((await grantedList.json()).data.some((item) => item.slug === article.slug), true);

  const linkedTopicDelete = await fetch(`${base}/admin/taxonomy/${encodeURIComponent(topicId)}`, { method: 'DELETE', headers: superHeaders });
  assert.equal(linkedTopicDelete.status, 409, 'taxonomy nodes linked to content cannot be deleted');

  const database = new DatabaseSync(databasePath);
  const snapshot = JSON.parse(database.prepare('SELECT payload FROM application_state WHERE id = 1').get().payload);
  database.close();
  assert.equal(snapshot.contentTaxonomyNodes.length, 18, 'the temporary SQLite state persists Astrology, Bhajan, and the remaining hierarchy nodes');
  assert.equal(snapshot.articles.find((item) => item.slug === article.slug).taxonomyTopicId, topicId);
  assert.equal(snapshot.scriptures.find((item) => item.slug === 'taxonomy-link-scripture').taxonomyTopicId, topicIdsByKind.scripture);
  assert.equal(snapshot.scriptures.find((item) => item.slug === 'taxonomy-link-scripture').contributor, 'Scripture fixture editor');
  assert.equal(snapshot.mantras.find((item) => item.slug === 'taxonomy-link-mantra').contentPath.topic, 'Mantra link topic');
  assert.equal(snapshot.mantras.find((item) => item.slug === 'taxonomy-link-mantra').contributor, 'Mantra fixture editor');
  assert.equal(snapshot.bhajans.find((item) => item.slug === 'taxonomy-link-bhajan').bhajanCategory, 'Nepali Bhajan');
  assert.equal(snapshot.bhajans.find((item) => item.slug === 'taxonomy-link-bhajan').contributor, 'Bhajan fixture editor');
  assert.equal(snapshot.bhajans.find((item) => item.slug === 'taxonomy-link-bhajan').taxonomyTopicId, '');
  assert.equal(snapshot.pujas.find((item) => item.slug === 'taxonomy-link-puja').taxonomyTopicId, topicIdsByKind.puja);
  assert.equal(snapshot.pujas.find((item) => item.slug === 'taxonomy-link-puja').contributor, 'Puja fixture editor');
  assert.equal(snapshot.shlokas.find((item) => item.scriptureSlug === 'taxonomy-link-scripture').taxonomyTopicId, topicIdsByKind.shloka);
  assert.equal(snapshot.shlokas.find((item) => item.scriptureSlug === 'taxonomy-link-scripture').contributor, 'Shloka fixture editor');
});
