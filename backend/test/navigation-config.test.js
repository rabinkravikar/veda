import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import app from '../src/app.js';
import { cloneDefaultNavigationStructure, NAVIGATION_ORDER_IDS, upgradeStoredNavigationStructure } from '../src/config/navigation-structure.js';
import { NavigationConfigRevision } from '../src/models/NavigationConfigRevision.model.js';
import { initializeLocalStore, persistLocalStore } from '../src/utils/localStore.js';
import { memoryStore } from '../src/utils/seedData.js';
import { signAccessToken } from '../src/utils/jwt.js';

const preservedArticle = { _id: 'navigation-migration-preserve', slug: 'navigation-migration-preserve', title: { en: 'Preserve this record' } };

const reverseStructure = (structure) => Object.fromEntries(
  Object.entries(structure).map(([key, ids]) => [key, [...ids].reverse()])
);

test('navigation revision schema accepts dynamic Website Page and fixed allowlist entries and rejects unknown links', async () => {
  const structure = cloneDefaultNavigationStructure();
  structure.footerSections[0].itemIds.push('website-page--schema-validation-page');
  const valid = new NavigationConfigRevision({
    revisionNumber: 1,
    structure,
    actorId: 'navigation-schema-master',
    actorRole: 'super_admin',
    createdAt: new Date(),
  });
  await assert.doesNotReject(() => valid.validate());

  const invalidStructure = cloneDefaultNavigationStructure();
  invalidStructure.knowledgeOrder[invalidStructure.knowledgeOrder.indexOf('bhajans')] = 'unknown-link';
  const invalid = new NavigationConfigRevision({
    revisionNumber: 1,
    structure: invalidStructure,
    actorId: 'navigation-schema-master',
    actorRole: 'super_admin',
    createdAt: new Date(),
  });
  await assert.rejects(invalid.validate());
});

test('navigation upgrades preserve custom order when Jyotisha Knowledge or older Bhajans entries are added', () => {
  const withoutJyotisha = Object.fromEntries(Object.entries(cloneDefaultNavigationStructure()).filter(([key]) => key !== 'footerSections'));
  withoutJyotisha.knowledgeOrder = withoutJyotisha.knowledgeOrder.filter((id) => id !== 'jyotisha-knowledge').reverse();
  const expectedCurrentMigration = [...withoutJyotisha.knowledgeOrder];
  expectedCurrentMigration.splice(expectedCurrentMigration.indexOf('vedic-knowledge') + 1, 0, 'jyotisha-knowledge');
  assert.deepEqual(upgradeStoredNavigationStructure(withoutJyotisha).knowledgeOrder, expectedCurrentMigration);

  const olderThanBhajans = Object.fromEntries(Object.entries(cloneDefaultNavigationStructure()).filter(([key]) => key !== 'footerSections'));
  olderThanBhajans.knowledgeOrder = olderThanBhajans.knowledgeOrder.filter((id) => !['bhajans', 'jyotisha-knowledge'].includes(id)).reverse();
  const expectedOlderMigration = [...olderThanBhajans.knowledgeOrder];
  expectedOlderMigration.splice(expectedOlderMigration.indexOf('vedic-knowledge') + 1, 0, 'jyotisha-knowledge');
  expectedOlderMigration.splice(expectedOlderMigration.indexOf('mantras') + 1, 0, 'bhajans');
  assert.deepEqual(upgradeStoredNavigationStructure(olderThanBhajans).knowledgeOrder, expectedOlderMigration);
});

test('navigation config is code-allowlisted, public-sanitized, Master-Admin-only, revisioned, and migrated without data loss', async (t) => {
  const originalDbPath = process.env.VEDA_LOCAL_DB_PATH;
  const directory = mkdtempSync(path.join(os.tmpdir(), 'veda-navigation-config-'));
  const databasePath = path.join(directory, 'navigation.sqlite');
  process.env.VEDA_LOCAL_DB_PATH = databasePath;

  const oldDatabase = new DatabaseSync(databasePath);
  oldDatabase.exec('CREATE TABLE application_state (id INTEGER PRIMARY KEY CHECK (id = 1), payload TEXT NOT NULL, updated_at TEXT NOT NULL)');
  oldDatabase.prepare('INSERT INTO application_state (id, payload, updated_at) VALUES (1, ?, ?)')
    .run(JSON.stringify({ _localStateVersion: 15, articles: [preservedArticle] }), new Date().toISOString());
  oldDatabase.close();

  initializeLocalStore();
  assert.deepEqual(memoryStore.navigationConfigRevisions, [], 'migration starts with an empty history and does not fabricate a menu change');
  assert.ok(memoryStore.articles.some((article) => article._id === preservedArticle._id), 'existing content remains intact');
  const publicPage = { _id: 'navigation-page-public', slug: 'navigation-test-page', title: { en: 'Navigation test page', ne: 'नेभिगेसन परीक्षण पृष्ठ', hi: 'नेविगेशन परीक्षण पृष्ठ', sa: 'दिग्दर्शन-परीक्षण-पृष्ठम्' }, moduleType: 'website_page', status: 'published', author: 'page-author', reviewedBy: 'page-reviewer', accessPolicy: { anyOf: ['public'] } };
  const privatePage = { _id: 'navigation-page-private', slug: 'navigation-private-page', title: { en: 'Private page' }, moduleType: 'website_page', status: 'published', author: 'page-author', reviewedBy: 'page-reviewer', accessPolicy: { anyOf: ['premium'] } };
  const draftPage = { _id: 'navigation-page-draft', slug: 'navigation-draft-page', title: { en: 'Draft page' }, moduleType: 'website_page', status: 'draft', author: 'page-author', reviewedBy: 'page-reviewer', accessPolicy: { anyOf: ['public'] } };
  memoryStore.articles.push(publicPage, privatePage, draftPage);
  const malformedLegacyRevision = { revisionNumber: 'bad-number', structure: { headerOrder: ['javascript:alert(1)'] }, actorId: '', actorRole: 'admin', createdAt: 'not-a-date' };
  memoryStore.navigationConfigRevisions.push(malformedLegacyRevision);

  const master = { _id: 'navigation-master-fixture', fullName: 'Navigation Master', email: 'navigation-master@example.test', role: 'super_admin', isActive: true, authVersion: 0 };
  const ordinaryAdmin = { _id: 'navigation-admin-fixture', fullName: 'Navigation Admin', email: 'navigation-admin@example.test', role: 'admin', isActive: true, authVersion: 0 };
  const reader = { _id: 'navigation-reader-fixture', fullName: 'Navigation Reader', email: 'navigation-reader@example.test', role: 'user', isActive: true, authVersion: 0 };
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

  const publicInitial = await fetch(`${base}/navigation/config`);
  assert.equal(publicInitial.status, 200);
  const publicInitialBody = (await publicInitial.json()).data;
  assert.deepEqual(publicInitialBody.structure, cloneDefaultNavigationStructure());
  assert.deepEqual(publicInitialBody.websitePages, [{ id: 'website-page--navigation-test-page', slug: publicPage.slug, title: publicPage.title }], 'only published, reviewed, publicly accessible pages are menu candidates');
  assert.deepEqual(Object.keys(publicInitialBody), ['structure', 'websitePages'], 'public data excludes actors and revision history');

  assert.equal((await fetch(`${base}/admin/navigation/config`)).status, 401);
  assert.equal((await fetch(`${base}/admin/navigation/config`, { headers: adminHeaders })).status, 403);
  assert.equal((await fetch(`${base}/admin/navigation/config`, { headers: readerHeaders })).status, 403);
  const adminRead = await fetch(`${base}/admin/navigation/config`, { headers: masterHeaders });
  assert.equal(adminRead.status, 200);
  const initialAdminData = (await adminRead.json()).data;
  assert.deepEqual(initialAdminData.structure, cloneDefaultNavigationStructure());
  assert.deepEqual(initialAdminData.history, [], 'malformed stored history is retained but never exposed');

  const reversed = reverseStructure(cloneDefaultNavigationStructure());
  reversed.footerSections = [
    { id: 'custom-sanctuary', title: { en: 'Custom Sanctuary', ne: 'विशेष आध्यात्मिक मञ्च', hi: 'विशेष आध्यात्मिक केंद्र', sa: 'विशिष्टः आध्यात्मिकाश्रयः' }, itemIds: ['religion-news', 'jivan-darshan', 'articles', 'website-page--navigation-test-page'] },
    { id: 'custom-community', title: { en: 'Custom Community', ne: 'विशेष समुदाय', hi: 'विशेष समुदाय', sa: 'विशिष्टः समुदायः' }, itemIds: ['contact', 'sign-in'] },
  ];
  const invalidStructures = [
    { ...reversed, headerOrder: reversed.headerOrder.slice(1) },
    { ...reversed, headerOrder: [...reversed.headerOrder.slice(1), 'unknown-route'] },
    { ...reversed, headerOrder: [reversed.headerOrder[0], ...reversed.headerOrder.slice(1, -1), reversed.headerOrder[0]] },
    { ...reversed, knowledgeOrder: [...reversed.knowledgeOrder.slice(1), 'javascript:alert(1)'] },
    { ...reversed, href: 'https://untrusted.example/path' },
    { ...reversed, footerSections: [] },
    { ...reversed, footerSections: [{ ...reversed.footerSections[0], itemIds: ['https://untrusted.example/path'] }] },
    { ...reversed, footerSections: [reversed.footerSections[0], { ...reversed.footerSections[1], itemIds: [reversed.footerSections[0].itemIds[0]] }, ...reversed.footerSections.slice(2)] },
    { ...reversed, footerSections: [reversed.footerSections[0], { ...reversed.footerSections[1], id: reversed.footerSections[0].id }, ...reversed.footerSections.slice(2)] },
    { ...reversed, footerSections: [{ ...reversed.footerSections[0], title: { en: reversed.footerSections[0].title.en } }, ...reversed.footerSections.slice(1)] },
  ];
  for (const structure of invalidStructures) {
    const invalid = await fetch(`${base}/admin/navigation/config`, {
      method: 'PATCH', headers: masterHeaders, body: JSON.stringify({ structure }),
    });
    assert.equal(invalid.status, 400, 'partial, duplicate, unknown, and arbitrary link structures are rejected');
  }
  const missingPageStructure = structuredClone(reversed);
  missingPageStructure.footerSections[0].itemIds[3] = 'website-page--not-a-published-page';
  const missingPage = await fetch(`${base}/admin/navigation/config`, {
    method: 'PATCH', headers: masterHeaders, body: JSON.stringify({ structure: missingPageStructure }),
  });
  assert.equal(missingPage.status, 400, 'new page links must resolve to a currently published, publicly accessible Website Page');
  const forged = await fetch(`${base}/admin/navigation/config`, {
    method: 'PATCH', headers: masterHeaders, body: JSON.stringify({ structure: reversed, actorId: 'forged', actorRole: 'super_admin', revisionNumber: 99 }),
  });
  assert.equal(forged.status, 400, 'client-supplied audit fields are rejected');
  const deniedWrite = await fetch(`${base}/admin/navigation/config`, {
    method: 'PATCH', headers: adminHeaders, body: JSON.stringify({ structure: reversed }),
  });
  assert.equal(deniedWrite.status, 403);

  const saved = await fetch(`${base}/admin/navigation/config`, {
    method: 'PATCH', headers: masterHeaders, body: JSON.stringify({ structure: reversed }),
  });
  assert.equal(saved.status, 200);
  const savedData = (await saved.json()).data;
  assert.deepEqual(savedData.structure, reversed);
  assert.equal(savedData.revision.revisionNumber, 1);
  assert.equal(savedData.revision.actorId, master._id);
  assert.equal(savedData.revision.actorRole, 'super_admin');
  assert.ok(Number.isFinite(Date.parse(savedData.revision.createdAt)));

  const publicUpdated = await fetch(`${base}/navigation/config`);
  const publicUpdatedBody = (await publicUpdated.json()).data;
  assert.deepEqual(publicUpdatedBody.structure, reversed);
  assert.deepEqual(publicUpdatedBody.structure.footerSections, reversed.footerSections, 'saved footer titles, ordering, and allowlisted links are immediately available to the public Footer');
  assert.deepEqual(publicUpdatedBody.websitePages, [{ id: 'website-page--navigation-test-page', slug: publicPage.slug, title: publicPage.title }]);
  assert.deepEqual(Object.keys(publicUpdatedBody), ['structure', 'websitePages'], 'public output cannot expose change-history metadata');

  const historyResponse = await fetch(`${base}/admin/navigation/config`, { headers: masterHeaders });
  const historyData = (await historyResponse.json()).data;
  assert.equal(historyData.history.length, 1);
  assert.deepEqual(historyData.history[0].structure, reversed);
  assert.equal(historyData.history[0].actorId, master._id);

  const unchanged = await fetch(`${base}/admin/navigation/config`, {
    method: 'PATCH', headers: masterHeaders, body: JSON.stringify({ structure: reversed }),
  });
  assert.equal(unchanged.status, 200);
  assert.equal((await unchanged.json()).data.revision.revisionNumber, 1, 'unchanged saves do not create false revisions');

  memoryStore.articles = memoryStore.articles.filter((article) => ![publicPage, privatePage, draftPage].includes(article));
  persistLocalStore();
  const publicWithoutPage = await fetch(`${base}/navigation/config`);
  const publicWithoutPageData = (await publicWithoutPage.json()).data;
  assert.deepEqual(publicWithoutPageData.websitePages, []);
  assert.ok(!JSON.stringify(publicWithoutPageData.structure).includes('navigation-test-page'), 'stale page slugs are not exposed to the public after the page stops qualifying');

  const database = new DatabaseSync(databasePath);
  const persisted = JSON.parse(database.prepare('SELECT payload FROM application_state WHERE id = 1').get().payload);
  database.close();
  assert.equal(persisted._localStateVersion, 23);
  assert.deepEqual(persisted.articles, [preservedArticle], 'migration and config changes preserve existing content');
  assert.equal(persisted.navigationConfigRevisions.length, 2, 'malformed history is not destructively rewritten');
  const savedRevision = persisted.navigationConfigRevisions.find((revision) => revision.revisionNumber === 1);
  assert.ok(savedRevision);
  assert.deepEqual(savedRevision.structure, reversed);
  assert.deepEqual(persisted.navigationConfigRevisions.find((revision) => revision.revisionNumber === 'bad-number'), malformedLegacyRevision);
  const restartedLocalStore = await import(`../src/utils/localStore.js?restart=${Date.now()}`);
  restartedLocalStore.initializeLocalStore();
  const restoredRevision = memoryStore.navigationConfigRevisions.find((revision) => revision.revisionNumber === 1);
  assert.deepEqual(restoredRevision.structure, reversed, 'the saved order survives a fresh local-store initialization');
  assert.ok(memoryStore.articles.some((article) => article._id === preservedArticle._id), 'restart also preserves pre-existing article data');

  const currentDefaults = cloneDefaultNavigationStructure();
  const legacyOrder = {
    headerOrder: [...currentDefaults.headerOrder],
    knowledgeOrder: currentDefaults.knowledgeOrder.filter((id) => !['jyotisha-knowledge', 'bhajans', 'religion-news', 'jivan-darshan', 'astrology-news'].includes(id)).reverse(),
    servicesOrder: [...currentDefaults.servicesOrder],
    sidebarOrder: [...currentDefaults.sidebarOrder],
  };
  const legacyRevision = {
    revisionNumber: 2,
    structure: legacyOrder,
    actorId: master._id,
    actorRole: 'super_admin',
    createdAt: new Date().toISOString(),
  };
  memoryStore.navigationConfigRevisions.push(legacyRevision);
  const migratedLegacyPublic = await fetch(`${base}/navigation/config`);
  assert.equal(migratedLegacyPublic.status, 200);
  const expectedLegacyOrder = [...legacyOrder.knowledgeOrder];
  expectedLegacyOrder.splice(expectedLegacyOrder.indexOf('vedic-knowledge') + 1, 0, 'jyotisha-knowledge');
  expectedLegacyOrder.splice(expectedLegacyOrder.indexOf('mantras') + 1, 0, 'bhajans');
  expectedLegacyOrder.splice(expectedLegacyOrder.indexOf('articles') + 1, 0, 'religion-news');
  expectedLegacyOrder.splice(expectedLegacyOrder.indexOf('religion-news') + 1, 0, 'jivan-darshan');
  expectedLegacyOrder.splice(expectedLegacyOrder.indexOf('jivan-darshan') + 1, 0, 'astrology-news');
  const migratedLegacyStructure = (await migratedLegacyPublic.json()).data.structure;
  assert.deepEqual(migratedLegacyStructure.knowledgeOrder, expectedLegacyOrder, 'new pages are inserted beside related links without resetting the prior custom order');
  assert.deepEqual(migratedLegacyStructure.footerSections, cloneDefaultNavigationStructure().footerSections, 'legacy revisions gain default footer groups without dropping their existing navigation order');
  const noOpLegacySave = await fetch(`${base}/admin/navigation/config`, {
    method: 'PATCH', headers: masterHeaders, body: JSON.stringify({ structure: { ...legacyOrder, knowledgeOrder: expectedLegacyOrder, footerSections: migratedLegacyStructure.footerSections } }),
  });
  assert.equal(noOpLegacySave.status, 200);
  assert.equal((await noOpLegacySave.json()).data.revision.revisionNumber, 2, 'saving the upgraded equivalent does not create a false revision');
  assert.deepEqual(Object.keys(reversed), [...Object.keys(NAVIGATION_ORDER_IDS), 'footerSections']);
});
