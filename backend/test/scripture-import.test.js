import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import app from '../src/app.js';
import { memoryStore } from '../src/utils/seedData.js';
import { initializeLocalStore, persistLocalStore } from '../src/utils/localStore.js';
import { signAccessToken } from './helpers/auth.js';

const api = '/api/v1';
const importEndpoint = '/admin/scripture-imports/bhagavad-gita-sanskrit';
const packagePath = fileURLToPath(new URL('../../tools/scripture-import/bhagavad-gita-sanskrit/bhagavad-gita-sanskrit.draft.json', import.meta.url));
const packageRaw = readFileSync(packagePath, 'utf8');
const packageData = JSON.parse(packageRaw);
const packageSha256 = createHash('sha256').update(packageRaw, 'utf8').digest('hex');

test('pinned Bhagavad Gita Sanskrit import is traceable, unpublished, idempotent, and Master Admin-only', async (t) => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'veda-gita-import-'));
  const databasePath = path.join(directory, 'scripture-import.sqlite');
  const oldDatabasePath = process.env.VEDA_LOCAL_DB_PATH;
  process.env.VEDA_LOCAL_DB_PATH = databasePath;
  initializeLocalStore();

  const saved = Object.fromEntries(['scriptures', 'shlokas', 'users', 'memberships', 'membershipPlans'].map((key) => [key, memoryStore[key]]));
  for (const key of Object.keys(saved)) memoryStore[key] = [];
  persistLocalStore();

  const master = { _id: 'gita-import-master', email: 'gita-master@example.test', fullName: 'Gita Master', role: 'super_admin' };
  const ordinaryAdmin = { _id: 'gita-import-admin', email: 'gita-admin@example.test', fullName: 'Ordinary Admin', role: 'admin' };
  const reader = { _id: 'gita-import-reader', email: 'gita-reader@example.test', fullName: 'Reader', role: 'user' };
  memoryStore.users = [master, ordinaryAdmin, reader];
  persistLocalStore();

  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  const base = `http://127.0.0.1:${server.address().port}${api}`;
  const headersFor = (user) => ({
    authorization: `Bearer ${signAccessToken({ _id: user._id, email: user.email, role: user.role, fullName: user.fullName })}`,
    'content-type': 'application/json',
  });
  const masterHeaders = headersFor(master);
  const adminHeaders = headersFor(ordinaryAdmin);
  const readerHeaders = headersFor(reader);
  const request = (endpoint, method = 'GET', headers = {}, body) => fetch(`${base}${endpoint}`, {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    for (const [key, value] of Object.entries(saved)) memoryStore[key] = value;
    if (oldDatabasePath === undefined) delete process.env.VEDA_LOCAL_DB_PATH;
    else process.env.VEDA_LOCAL_DB_PATH = oldDatabasePath;
    rmSync(directory, { recursive: true, force: true });
  });

  assert.equal((await request(importEndpoint, 'POST', { 'content-type': 'application/json' }, { confirm: true })).status, 401, 'authentication is required');
  assert.equal((await request(importEndpoint, 'POST', adminHeaders, { confirm: true })).status, 403, 'an ordinary admin cannot import');
  assert.equal((await request(importEndpoint, 'POST', readerHeaders, { confirm: true })).status, 403, 'an ordinary user cannot import');
  assert.equal((await request(importEndpoint, 'POST', masterHeaders, { confirm: false })).status, 400, 'confirmation must be explicit');
  assert.equal((await request(importEndpoint, 'POST', masterHeaders, { confirm: true, path: '/tmp/untrusted.json', attribution: 'browser supplied' })).status, 400, 'paths and source metadata are not accepted from clients');
  assert.deepEqual(memoryStore.scriptures, []);
  assert.deepEqual(memoryStore.shlokas, []);

  const conflictingScripture = {
    _id: 'preexisting-gita-record', slug: 'bhagavad-gita', title: { en: 'Existing record to preserve' },
    tradition: 'Smriti', classification: 'BhagavadGita', description: { en: 'Pre-existing fixture, not source content.' },
    chapters: [], sourceReferences: [], status: 'draft', accessPolicy: { anyOf: ['public'] }, reviewedBy: null, publishedAt: null,
  };
  memoryStore.scriptures.push(conflictingScripture);
  persistLocalStore();
  const beforeConflict = JSON.stringify({ scriptures: memoryStore.scriptures, shlokas: memoryStore.shlokas });
  const conflictResponse = await request(importEndpoint, 'POST', masterHeaders, { confirm: true });
  assert.equal(conflictResponse.status, 409, await conflictResponse.clone().text());
  assert.equal(JSON.stringify({ scriptures: memoryStore.scriptures, shlokas: memoryStore.shlokas }), beforeConflict, 'conflicting records must remain untouched');

  memoryStore.scriptures = [];
  memoryStore.shlokas = [];
  persistLocalStore();
  const importResponse = await request(importEndpoint, 'POST', masterHeaders, { confirm: true });
  assert.equal(importResponse.status, 201);
  const importBody = await importResponse.json();
  const importResult = importBody.data;
  assert.equal(importResult.result, 'imported');
  assert.equal(importResult.scripturesCreated, 1);
  assert.equal(importResult.chaptersInScripture, 18);
  assert.equal(importResult.versesCreated, 700);
  assert.equal(importResult.versesAlreadyPresent, 0);
  assert.equal(importResult.packageSha256, packageSha256);
  assert.equal(importResult.status, 'draft');
  assert.equal(importResult.publiclyVisible, false);
  assert.equal(importResult.reviewStatus, 'requires_master_admin_review');
  assert.equal(importResult.attribution, 'Sanskrit Wikisource contributors');
  assert.equal(importResult.license, 'CC-BY-SA-4.0');

  const scripture = memoryStore.scriptures.find((item) => item.slug === 'bhagavad-gita');
  const importedVerses = memoryStore.shlokas.filter((item) => item.scriptureSlug === 'bhagavad-gita');
  assert.ok(scripture);
  assert.equal(scripture.status, 'draft');
  assert.equal(scripture.reviewedBy, null);
  assert.equal(scripture.publishedAt, null);
  assert.equal(scripture.rightsReview.status, 'pending');
  assert.equal(scripture.rightsReview.reviewerId, '');
  assert.equal(scripture.rightsReview.reviewedAt, null);
  assert.equal(scripture.rightsReview.history[0].eventType, 'created');
  assert.equal(scripture.rightsReview.history[0].actorId, master._id);
  assert.equal(scripture.chapters.length, 18);
  assert.equal(importedVerses.length, 700);
  assert.equal(scripture.totalChapters, 18);
  assert.equal(scripture.totalVerses, 700);
  assert.equal(scripture.importProvenance.packageSha256, packageSha256);
  assert.equal(scripture.importProvenance.attribution, packageData.attribution);
  assert.equal(scripture.importProvenance.license.spdxId, packageData.license.spdxId);
  assert.equal(scripture.importProvenance.license.additionalConditionsNotice, packageData.license.additionalConditionsNotice);
  assert.equal(scripture.importProvenance.packageReviewStatus, 'requires_master_admin_review');
  assert.equal(scripture.chapters[0].sourceProvenance.sourceRevisionId, packageData.chapters[0].sourceReference.sourceRevisionId);
  assert.equal(scripture.chapters[0].sourceProvenance.attribution, packageData.chapters[0].attribution);

  const expectedVerses = new Map(packageData.chapters.flatMap((chapter) => chapter.verses.map((verse) => [`${verse.chapterNumber}:${verse.verseNumber}`, verse])));
  for (const verse of importedVerses) {
    const source = expectedVerses.get(`${verse.chapterNumber}:${verse.verseNumber}`);
    assert.ok(source, `verse ${verse.chapterNumber}:${verse.verseNumber} must map to the pinned package`);
    assert.equal(verse.sanskritDevanagari, source.textDevanagari);
    assert.equal(verse.sourceOrder, source.sourceOrder);
    assert.equal(verse.sourceNumbering, source.sourceNumbering);
    assert.equal(verse.sourceProvenance.sourceRevisionId, source.sourceReference.sourceRevisionId);
    assert.equal(verse.sourceProvenance.sourceRevisionTimestamp, source.sourceReference.sourceRevisionTimestamp);
    assert.equal(verse.sourceProvenance.sourceUrl, source.sourceReference.sourceUrl);
    assert.equal(verse.sourceProvenance.attribution, source.attribution);
    assert.equal(verse.sourceProvenance.licenseSpdxId, source.license.spdxId);
    assert.equal(verse.sourceProvenance.licenseUrl, source.license.url);
    assert.equal(verse.sourceProvenance.licenseAdditionalConditionsNotice, source.license.additionalConditionsNotice);
    assert.equal(verse.sourceProvenance.packageReviewStatus, 'requires_master_admin_review');
    assert.equal(verse.status, 'draft');
    assert.equal(verse.reviewedBy, null);
    assert.equal(verse.publishedAt, null);
    assert.equal(verse.rightsReview.status, 'pending');
    assert.equal(verse.rightsReview.reviewerId, '');
    assert.equal(verse.rightsReview.reviewedAt, null);
    assert.equal(verse.rightsReview.history[0].eventType, 'created');
    assert.equal(verse.rightsReview.history[0].actorId, master._id);
    assert.equal(verse.sanskritRights.basis, 'unknown');
    assert.equal(verse.transliterationIAST, '');
    assert.equal(verse.transliterationRights.basis, 'unknown');
    assert.equal(verse.padachheda, '');
    assert.equal(verse.wordByWordMeaning.length, 0);
    assert.deepEqual(verse.translation, {});
    assert.equal(verse.translationRights.basis, 'unknown');
    assert.deepEqual(verse.bhavartha, {});
    assert.equal(verse.bhavarthaRights.basis, 'unknown');
    assert.deepEqual(verse.commentary, {});
    assert.equal(verse.commentaryRights.basis, 'unknown');
    assert.equal(verse.traditionalCommentaries.length, 0);
  }

  const publicScriptureList = await request('/scriptures');
  assert.equal(publicScriptureList.status, 200);
  assert.deepEqual((await publicScriptureList.json()).data, [], 'draft Scripture must not appear in public lists');
  assert.equal((await request('/scriptures/bhagavad-gita')).status, 404, 'draft Scripture details must be hidden');
  const publicVerseList = await request('/scriptures/shlokas');
  assert.equal(publicVerseList.status, 200);
  assert.deepEqual((await publicVerseList.json()).data, [], 'draft verses must not appear in public verse lists');

  const publishAttempt = await request(`/admin/sacred/scriptures/${encodeURIComponent(scripture._id)}/review`, 'PATCH', masterHeaders, { status: 'published' });
  assert.equal(publishAttempt.status, 409, 'the current CMS must not bypass the pending item-level rights review');
  assert.equal(memoryStore.scriptures.find((item) => item._id === scripture._id).status, 'draft');

  const scriptureProvenanceBeforeEdit = JSON.stringify(scripture.importProvenance);
  const chapterProvenanceBeforeEdit = JSON.stringify(scripture.chapters.map((chapter) => chapter.sourceProvenance));
  const scriptureEdit = await request(`/admin/sacred/scriptures/${encodeURIComponent(scripture._id)}`, 'PATCH', masterHeaders, { description: { en: 'Admin note: Sanskrit source text only; no translation or commentary.' } });
  assert.equal(scriptureEdit.status, 200);
  assert.equal(JSON.stringify(scripture.importProvenance), scriptureProvenanceBeforeEdit, 'ordinary Scripture edits must preserve immutable import metadata');
  assert.equal(JSON.stringify(scripture.chapters.map((chapter) => chapter.sourceProvenance)), chapterProvenanceBeforeEdit, 'ordinary Scripture edits must preserve chapter source revisions');

  const firstVerse = importedVerses[0];
  const verseProvenanceBeforeEdit = JSON.stringify(firstVerse.sourceProvenance);
  const verseEdit = await request(`/admin/sacred/shlokas/${encodeURIComponent(firstVerse._id)}`, 'PATCH', masterHeaders, { tags: ['admin-reviewed-source'] });
  assert.equal(verseEdit.status, 200);
  assert.equal(JSON.stringify(firstVerse.sourceProvenance), verseProvenanceBeforeEdit, 'ordinary verse edits must preserve source provenance');

  const beforeRepeat = JSON.stringify({ scriptures: memoryStore.scriptures, shlokas: memoryStore.shlokas });
  const repeatResponse = await request(importEndpoint, 'POST', masterHeaders, { confirm: true });
  assert.equal(repeatResponse.status, 200);
  const repeatResult = (await repeatResponse.json()).data;
  assert.equal(repeatResult.result, 'already_imported');
  assert.equal(repeatResult.scripturesCreated, 0);
  assert.equal(repeatResult.versesCreated, 0);
  assert.equal(repeatResult.versesAlreadyPresent, 700);
  assert.equal(repeatResult.status, 'draft');
  assert.equal(repeatResult.publiclyVisible, false);
  assert.equal(JSON.stringify({ scriptures: memoryStore.scriptures, shlokas: memoryStore.shlokas }), beforeRepeat, 'a repeated import must not change records');

  const database = new DatabaseSync(databasePath);
  const persistedSnapshot = JSON.parse(database.prepare('SELECT payload FROM application_state WHERE id = 1').get().payload);
  database.close();
  assert.equal(persistedSnapshot.scriptures.filter((item) => item.slug === 'bhagavad-gita').length, 1);
  assert.equal(persistedSnapshot.shlokas.filter((item) => item.scriptureSlug === 'bhagavad-gita').length, 700);
  assert.equal(persistedSnapshot.scriptures.find((item) => item.slug === 'bhagavad-gita').importProvenance.packageSha256, packageSha256);
});
