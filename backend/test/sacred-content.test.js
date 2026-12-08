import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import app from '../src/app.js';
import { memoryStore } from '../src/utils/seedData.js';
import { initializeLocalStore, persistLocalStore } from '../src/utils/localStore.js';
import { signAccessToken } from './helpers/auth.js';

const api = '/api/v1';
const sacredAdmin = '/admin/sacred';
const future = new Date(Date.now() + 30 * 86400000).toISOString();

const completeMantra = (slug, accessTier = 'public') => ({
  slug,
  title: { en: `Reviewed ${slug}` },
  category: 'Vedic Mantras',
  deity: 'Test deity',
  rishi: '',
  chandas: '',
  tradition: 'Vedic',
  sanskritText: 'Verified Sanskrit test text',
  sanskritRights: { basis: 'original', translator: 'Test fixture editor' },
  transliterationIAST: 'verified saṃskṛta parīkṣā pāṭha',
  transliterationRights: { basis: 'original', translator: 'Test fixture editor' },
  meaning: { en: 'Test-only meaning, not scriptural content.' },
  meaningRights: { basis: 'original', translator: 'Test fixture editor' },
  viniyoga: {},
  viniyogaRights: { basis: 'unknown' },
  nyasa: {},
  nyasaRights: { basis: 'unknown' },
  traditionalReferences: ['Test fixture reference; not a real source'],
  japaInstructions: { en: 'Test-only instruction for API regression coverage.' },
  japaInstructionsRights: { basis: 'original', translator: 'Test fixture editor' },
  relatedPractices: [],
  recommendedCount: 108,
  initiationStatus: 'not_required',
  initiationNote: {},
  accessPolicy: { anyOf: [accessTier] },
});

const completePuja = (slug, accessTier = 'public') => ({
  slug,
  title: { en: `Reviewed ${slug}` },
  category: 'Daily Puja',
  deity: 'Test deity',
  occasion: 'Test fixture only',
  durationMinutes: 10,
  difficultyLevel: 'Beginner',
  overview: { en: 'Test-only introduction.' },
  samagriList: [{ item: { en: 'Test-only item' }, quantity: '1', isOptional: false }],
  preparation: { en: 'Test-only preparation.' },
  sankalpa: { en: 'Test-only Sankalpa.' },
  mantras: [{ sanskritText: 'Verified test-only mantra text', reference: 'Test fixture reference', rights: { basis: 'original', translator: 'Test fixture editor' } }],
  steps: [{ stepNumber: 1, title: { en: 'Test step' }, sanskritMantra: 'Test-only step mantra', mantraRights: { basis: 'original', translator: 'Test fixture editor' }, instruction: { en: 'Test-only instruction.' } }],
  relevantShlokas: [],
  closingProcedures: { en: 'Test-only closing.' },
  scripturalReferences: ['Test fixture reference; not a real source'],
  procedureRights: { basis: 'original', translator: 'Test fixture editor' },
  pdfUrl: '',
  pdfRights: { basis: 'unknown' },
  vidhiNotes: {},
  initiationStatus: 'not_required',
  initiationNote: {},
  accessPolicy: { anyOf: [accessTier] },
});

test('sacred-content CMS gates drafts, enforces Master Admin and paid tiers, and persists reviewed records', async (t) => {
  assert.deepEqual(memoryStore.mantras, [], 'runtime Mantra collection must not load demo seeds');
  assert.deepEqual(memoryStore.shlokas, [], 'runtime Shloka collection must not load demo seeds');
  assert.deepEqual(memoryStore.pujas, [], 'runtime Puja collection must not load demo seeds');

  const directory = mkdtempSync(path.join(os.tmpdir(), 'veda-sacred-cms-'));
  const databasePath = path.join(directory, 'sacred.sqlite');
  const oldDatabasePath = process.env.VEDA_LOCAL_DB_PATH;
  const saved = Object.fromEntries(['users', 'memberships', 'membershipPlans', 'scriptures', 'mantras', 'shlokas', 'pujas'].map((key) => [key, memoryStore[key]]));
  process.env.VEDA_LOCAL_DB_PATH = databasePath;
  initializeLocalStore();
  for (const key of Object.keys(saved)) memoryStore[key] = [];

  const admin = { _id: 'sacred-master-admin', email: 'sacred-master@example.test', fullName: 'Sacred Master', role: 'super_admin' };
  const ordinaryAdmin = { _id: 'sacred-ordinary-admin', email: 'sacred-admin@example.test', fullName: 'Regular Admin', role: 'admin' };
  const reader = { _id: 'sacred-free-reader', email: 'sacred-reader@example.test', fullName: 'Free Reader', role: 'user' };
  const premiumReader = { _id: 'sacred-premium-reader', email: 'sacred-premium@example.test', fullName: 'Paid Reader', role: 'user' };
  const sanghaReader = { _id: 'sacred-sangha-reader', email: 'sacred-sangha@example.test', fullName: 'Sangha Reader', role: 'user' };
  memoryStore.users = [admin, ordinaryAdmin, reader, premiumReader, sanghaReader];
  memoryStore.memberships = [
    { _id: 'sacred-premium-membership', user: premiumReader._id, planSlug: 'premium-monthly', status: 'active', paymentStatus: 'paid', expiresAt: future },
    { _id: 'sacred-sangha-membership', user: sanghaReader._id, planSlug: 'sangha-monthly', status: 'active', paymentStatus: 'paid', expiresAt: future },
  ];
  memoryStore.scriptures = [];
  persistLocalStore();

  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  const base = `http://127.0.0.1:${server.address().port}${api}`;
  const authHeaders = (user) => ({
    authorization: `Bearer ${signAccessToken({ _id: user._id, email: user.email, role: user.role, fullName: user.fullName })}`,
    'content-type': 'application/json',
  });
  const masterHeaders = authHeaders(admin);
  const regularAdminHeaders = authHeaders(ordinaryAdmin);
  const readerHeaders = authHeaders(reader);
  const premiumHeaders = authHeaders(premiumReader);
  const sanghaHeaders = authHeaders(sanghaReader);
  const request = (url, method, headers, body) => fetch(`${base}${url}`, {
    method,
    headers: headers || {},
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    for (const [key, value] of Object.entries(saved)) memoryStore[key] = value;
    if (oldDatabasePath === undefined) delete process.env.VEDA_LOCAL_DB_PATH;
    else process.env.VEDA_LOCAL_DB_PATH = oldDatabasePath;
    rmSync(directory, { recursive: true, force: true });
  });

  for (const url of ['/scriptures', '/scriptures/mantras', '/scriptures/shlokas', '/pujas']) {
    const response = await request(url, 'GET');
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).data, [], `${url} must start with an honest empty collection`);
  }

  const missingAuth = await request(`${sacredAdmin}/mantras`, 'GET');
  assert.equal(missingAuth.status, 401);
  const ordinaryAdminDenied = await request(`${sacredAdmin}/mantras`, 'GET', regularAdminHeaders);
  assert.equal(ordinaryAdminDenied.status, 403);
  const ordinaryAdminCreateDenied = await request(`${sacredAdmin}/mantras`, 'POST', regularAdminHeaders, completeMantra('role-blocked'));
  assert.equal(ordinaryAdminCreateDenied.status, 403);

  const draftResponse = await request(`${sacredAdmin}/mantras`, 'POST', masterHeaders, {
    slug: 'private-sacred-draft', title: { en: 'Private draft' }, category: 'Vedic Mantras', deity: 'Test deity',
  });
  assert.equal(draftResponse.status, 201);
  const draft = (await draftResponse.json()).data;
  assert.equal(draft.status, 'draft');
  const privateMantraList = await request('/scriptures/mantras', 'GET');
  assert.equal((await privateMantraList.json()).data.some((item) => item.slug === draft.slug), false);
  const prematurePublish = await request(`${sacredAdmin}/mantras/${draft._id}/review`, 'PATCH', masterHeaders, { status: 'published' });
  assert.equal(prematurePublish.status, 409);

  const finishedDraft = await request(`${sacredAdmin}/mantras/${draft._id}`, 'PATCH', masterHeaders, completeMantra(draft.slug));
  assert.equal(finishedDraft.status, 200);
  const publishedDraft = await request(`${sacredAdmin}/mantras/${draft._id}/review`, 'PATCH', masterHeaders, { status: 'published' });
  assert.equal(publishedDraft.status, 200);
  assert.equal((await publishedDraft.json()).data.status, 'published');

  const rightsUnknownResponse = await request(`${sacredAdmin}/mantras`, 'POST', masterHeaders, {
    ...completeMantra('rights-unknown-mantra'), sanskritRights: { basis: 'unknown' },
  });
  assert.equal(rightsUnknownResponse.status, 201);
  const rightsUnknown = (await rightsUnknownResponse.json()).data;
  const rightsUnknownPublish = await request(`${sacredAdmin}/mantras/${rightsUnknown._id}/review`, 'PATCH', masterHeaders, { status: 'published' });
  assert.equal(rightsUnknownPublish.status, 409, 'a mantra with undocumented text rights must remain a draft');

  const undocumentedMantraAudio = await request(`${sacredAdmin}/mantras`, 'POST', masterHeaders, {
    ...completeMantra('rights-unknown-mantra-audio'), audioPronunciationUrl: 'https://example.test/mantra-audio.mp3',
  });
  assert.equal(undocumentedMantraAudio.status, 201);
  const undocumentedMantraAudioDraft = (await undocumentedMantraAudio.json()).data;
  assert.equal((await request(`${sacredAdmin}/mantras/${undocumentedMantraAudioDraft._id}/review`, 'PATCH', masterHeaders, { status: 'published' })).status, 409, 'Mantra audio without complete rights must remain private');

  const mantraList = async (headers) => (await (await request('/scriptures/mantras', 'GET', headers)).json()).data;
  const createdMantras = [];
  for (const [slug, tier] of [['tier-free', 'public'], ['tier-paid', 'premium'], ['tier-sangha', 'sangha']]) {
    const created = await request(`${sacredAdmin}/mantras`, 'POST', masterHeaders, completeMantra(slug, tier));
    assert.equal(created.status, 201);
    const record = (await created.json()).data;
    const review = await request(`${sacredAdmin}/mantras/${record._id}/review`, 'PATCH', masterHeaders, { status: 'published' });
    assert.equal(review.status, 200);
    createdMantras.push(record);
  }
  const missingRestrictedAllowlist = await request(`${sacredAdmin}/mantras`, 'POST', masterHeaders, completeMantra('restricted-without-allowlist', 'restricted'));
  assert.equal(missingRestrictedAllowlist.status, 400);
  const mixedRestrictedPolicy = await request(`${sacredAdmin}/mantras`, 'POST', masterHeaders, {
    ...completeMantra('mixed-restricted-policy'), accessPolicy: { anyOf: ['public', 'restricted'], allowedUserIds: [reader._id] },
  });
  assert.equal(mixedRestrictedPolicy.status, 400);
  const restrictedMantraResponse = await request(`${sacredAdmin}/mantras`, 'POST', masterHeaders, {
    ...completeMantra('allowlisted-mantra'), accessPolicy: { anyOf: ['restricted'], allowedUserIds: [reader._id] },
  });
  assert.equal(restrictedMantraResponse.status, 201);
  const restrictedMantra = (await restrictedMantraResponse.json()).data;
  assert.equal((await request(`${sacredAdmin}/mantras/${restrictedMantra._id}/review`, 'PATCH', masterHeaders, { status: 'published' })).status, 200);
  assert.equal((await mantraList()).some((item) => item.slug === restrictedMantra.slug), false);
  assert.equal((await mantraList(readerHeaders)).some((item) => item.slug === restrictedMantra.slug), true);
  const editPublished = await request(`${sacredAdmin}/mantras/${createdMantras[0]._id}`, 'PATCH', masterHeaders, { meaning: { en: 'Reviewed edit for regression testing.' } });
  assert.equal(editPublished.status, 200);
  assert.equal((await editPublished.json()).data.status, 'draft', 'editing a published Mantra must return it to a private draft');
  assert.equal((await mantraList(readerHeaders)).some((item) => item.slug === 'tier-free'), false);
  const republishEdited = await request(`${sacredAdmin}/mantras/${createdMantras[0]._id}/review`, 'PATCH', masterHeaders, { status: 'published' });
  assert.equal(republishEdited.status, 200);
  assert.deepEqual((await mantraList()).map((item) => item.slug).sort(), ['private-sacred-draft', 'tier-free'].sort());
  assert.deepEqual((await mantraList(readerHeaders)).map((item) => item.slug).sort(), ['allowlisted-mantra', 'private-sacred-draft', 'tier-free'].sort());
  assert.deepEqual((await mantraList(premiumHeaders)).map((item) => item.slug).sort(), ['private-sacred-draft', 'tier-free', 'tier-paid'].sort());
  assert.deepEqual((await mantraList(sanghaHeaders)).map((item) => item.slug).sort(), ['private-sacred-draft', 'tier-free', 'tier-sangha'].sort());

  const incompletePujaResponse = await request(`${sacredAdmin}/puja-procedures`, 'POST', masterHeaders, {
    slug: 'private-puja-draft', title: { en: 'Private Puja draft' }, category: 'Daily Puja', deity: 'Test deity',
  });
  assert.equal(incompletePujaResponse.status, 201);
  const incompletePuja = (await incompletePujaResponse.json()).data;
  const incompletePujaPublish = await request(`${sacredAdmin}/puja-procedures/${incompletePuja._id}/review`, 'PATCH', masterHeaders, { status: 'published' });
  assert.equal(incompletePujaPublish.status, 409);

  const pujaResponse = await request(`${sacredAdmin}/puja-procedures`, 'POST', masterHeaders, completePuja('paid-puja', 'premium'));
  assert.equal(pujaResponse.status, 201);
  const puja = (await pujaResponse.json()).data;
  const pujaPublish = await request(`${sacredAdmin}/puja-procedures/${puja._id}/review`, 'PATCH', masterHeaders, { status: 'published' });
  assert.equal(pujaPublish.status, 200);
  assert.equal((await (await request('/pujas', 'GET')).json()).data.some((item) => item.slug === puja.slug), false);
  assert.equal((await (await request('/pujas', 'GET', premiumHeaders)).json()).data.some((item) => item.slug === puja.slug), true);

  const undocumentedPujaPdf = await request(`${sacredAdmin}/puja-procedures`, 'POST', masterHeaders, {
    ...completePuja('rights-unknown-puja-pdf'), pdfUrl: 'https://example.test/unverified-puja.pdf', pdfRights: { basis: 'unknown' },
  });
  assert.equal(undocumentedPujaPdf.status, 201);
  const undocumentedPujaPdfDraft = (await undocumentedPujaPdf.json()).data;
  const blockedPujaPdfPublish = await request(`${sacredAdmin}/puja-procedures/${undocumentedPujaPdfDraft._id}/review`, 'PATCH', masterHeaders, { status: 'published' });
  assert.equal(blockedPujaPdfPublish.status, 409, 'a linked Puja PDF without complete rights must not publish');

  const undocumentedStepMantra = await request(`${sacredAdmin}/puja-procedures`, 'POST', masterHeaders, {
    ...completePuja('rights-unknown-step-mantra'),
    steps: [{ stepNumber: 1, title: { en: 'Step' }, sanskritMantra: 'Unverified step mantra', mantraRights: { basis: 'unknown' }, instruction: { en: 'Test-only step.' } }],
  });
  assert.equal(undocumentedStepMantra.status, 201);
  const undocumentedStepMantraDraft = (await undocumentedStepMantra.json()).data;
  assert.equal((await request(`${sacredAdmin}/puja-procedures/${undocumentedStepMantraDraft._id}/review`, 'PATCH', masterHeaders, { status: 'published' })).status, 409, 'a step mantra without rights must not publish');

  const scriptureBody = {
    slug: 'sacred-test-scripture', title: { en: 'Test-only verified record' }, tradition: 'Smriti', classification: 'Other',
    description: { en: 'Test metadata, not a real Scripture description.' }, totalChapters: 1, totalVerses: 1,
    chapters: [{ number: 1, title: { en: 'Test chapter' }, summary: { en: 'Test-only chapter summary.' }, versesCount: 1 }],
    sourceReferences: ['Test fixture reference only; not a real citation.'], accessPolicy: { anyOf: ['public'] },
  };
  const scriptureCreate = await request(`${sacredAdmin}/scriptures`, 'POST', masterHeaders, scriptureBody);
  assert.equal(scriptureCreate.status, 201);
  const scripture = (await scriptureCreate.json()).data;
  assert.equal(scripture.status, 'draft');
  const hiddenDraftScripture = await request('/scriptures/sacred-test-scripture', 'GET');
  assert.equal(hiddenDraftScripture.status, 404);
  const scriptureReview = await request(`${sacredAdmin}/scriptures/${scripture._id}/review`, 'PATCH', masterHeaders, { status: 'published' });
  assert.equal(scriptureReview.status, 200);
  assert.equal((await (await request('/scriptures', 'GET')).json()).data.some((item) => item.slug === scripture.slug), true);

  const shlokaBody = {
    scriptureSlug: 'sacred-test-scripture', chapterNumber: 1, verseNumber: 1,
    sanskritDevanagari: 'परीक्षणश्लोकः', sanskritRights: { basis: 'original', translator: 'Test fixture editor' },
    transliterationIAST: 'parīkṣaṇaślokaḥ', transliterationRights: { basis: 'original', translator: 'Test fixture editor' },
    translation: { en: 'Test-only translation; not scripture.' }, translationRights: { basis: 'original', translator: 'Test fixture editor' },
    sourceReferences: ['Test fixture reference only.'], accessPolicy: { anyOf: ['sangha'] },
  };
  const missingChapter = await request(`${sacredAdmin}/shlokas`, 'POST', masterHeaders, { ...shlokaBody, chapterNumber: 2 });
  assert.equal(missingChapter.status, 409, 'verse drafts must refer to an existing Scripture chapter');
  const shlokaResponse = await request(`${sacredAdmin}/shlokas`, 'POST', masterHeaders, shlokaBody);
  assert.equal(shlokaResponse.status, 201);
  const shloka = (await shlokaResponse.json()).data;
  assert.equal(shloka.status, 'draft');
  const ordinaryAdminDelete = await request(`${sacredAdmin}/shlokas/${shloka._id}`, 'DELETE', regularAdminHeaders);
  assert.equal(ordinaryAdminDelete.status, 403);
  assert.equal((await (await request('/scriptures/shlokas', 'GET')).json()).data.length, 0);
  const shlokaPublish = await request(`${sacredAdmin}/shlokas/${shloka._id}/review`, 'PATCH', masterHeaders, { status: 'published' });
  assert.equal(shlokaPublish.status, 200);
  assert.equal((await (await request('/scriptures/shlokas', 'GET', readerHeaders)).json()).data.length, 0);
  assert.equal((await (await request('/scriptures/shlokas', 'GET', sanghaHeaders)).json()).data.some((item) => item._id === shloka._id), true);

  const unlicensedVerseResponse = await request(`${sacredAdmin}/shlokas`, 'POST', masterHeaders, {
    ...shlokaBody, verseNumber: 2, translationRights: { basis: 'unknown' },
  });
  assert.equal(unlicensedVerseResponse.status, 201);
  const unlicensedVerse = (await unlicensedVerseResponse.json()).data;
  const blockedUnlicensedPublish = await request(`${sacredAdmin}/shlokas/${unlicensedVerse._id}/review`, 'PATCH', masterHeaders, { status: 'published' });
  assert.equal(blockedUnlicensedPublish.status, 409, 'unlicensed or undocumented translations cannot be published');
  const unverifiedSanskritResponse = await request(`${sacredAdmin}/shlokas`, 'POST', masterHeaders, {
    ...shlokaBody, verseNumber: 3, sanskritRights: { basis: 'unknown' },
  });
  assert.equal(unverifiedSanskritResponse.status, 201);
  const unverifiedSanskrit = (await unverifiedSanskritResponse.json()).data;
  const blockedSanskritPublish = await request(`${sacredAdmin}/shlokas/${unverifiedSanskrit._id}/review`, 'PATCH', masterHeaders, { status: 'published' });
  assert.equal(blockedSanskritPublish.status, 409, 'unverified Sanskrit source text must not publish');
  const orphanChapterEdit = await request(`${sacredAdmin}/scriptures/${scripture._id}`, 'PATCH', masterHeaders, { chapters: [] });
  assert.equal(orphanChapterEdit.status, 409, 'chapter metadata cannot be removed while verses reference it');

  memoryStore.shlokas.push({ _id: 'legacy-no-status', scriptureSlug: 'sacred-test-scripture', chapterNumber: 99, verseNumber: 99, sanskritDevanagari: 'unpublishedsentinel' });
  memoryStore.mantras.push({ _id: 'legacy-mantra-no-status', slug: 'legacy-unpublished-mantra', title: { en: 'unpublishedsentinel' }, deity: 'Test deity', sanskritText: 'unpublishedsentinel', accessPolicy: { anyOf: ['public'] } });
  memoryStore.pujas.push({ _id: 'legacy-puja-no-status', slug: 'legacy-unpublished-puja', title: { en: 'unpublishedsentinel' }, deity: 'Test deity', overview: { en: 'unpublishedsentinel' }, accessPolicy: { anyOf: ['public'] } });
  persistLocalStore();
  const shlokasAfterLegacyFixture = (await (await request('/scriptures/shlokas', 'GET', masterHeaders)).json()).data;
  assert.equal(shlokasAfterLegacyFixture.some((item) => item._id === 'legacy-no-status'), false, 'a legacy Shloka without status must remain private');
  for (const type of ['mantra', 'shloka', 'puja']) {
    const search = await request(`/search?q=unpublishedsentinel&type=${type}`, 'GET');
    assert.equal(search.status, 200);
    assert.deepEqual((await search.json()).data.results, [], `global search must hide an unstamped ${type}`);
  }
  const blockedMantraBookmark = await request('/users/bookmarks/toggle', 'POST', readerHeaders, { type: 'mantras', slug: 'legacy-unpublished-mantra' });
  assert.equal(blockedMantraBookmark.status, 404, 'an unstamped Mantra cannot be bookmarked');
  const blockedShlokaBookmark = await request('/users/bookmarks/toggle', 'POST', readerHeaders, { type: 'shlokas', slug: 'sacred-test-scripture:99:99' });
  assert.equal(blockedShlokaBookmark.status, 404, 'an unstamped Shloka cannot be bookmarked');

  const database = new DatabaseSync(databasePath);
  const snapshot = JSON.parse(database.prepare('SELECT payload FROM application_state WHERE id = 1').get().payload);
  database.close();
  assert.equal(snapshot.mantras.find((item) => item.slug === 'tier-paid').status, 'published');
  assert.equal(snapshot.pujas.find((item) => item.slug === 'paid-puja').status, 'published');
  assert.equal(snapshot.shlokas.find((item) => item._id === shloka._id).status, 'published');
  assert.equal(snapshot.scriptures.find((item) => item.slug === scripture.slug).status, 'published');
  assert.equal(snapshot.mantras.find((item) => item.slug === 'private-sacred-draft').status, 'published');
});
