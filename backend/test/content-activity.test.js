import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import app from '../src/app.js';
import { initializeLocalStore } from '../src/utils/localStore.js';
import { memoryStore } from '../src/utils/seedData.js';
import { signAccessToken } from '../src/utils/jwt.js';
import { materialContentFingerprint } from '../src/services/rights-review.service.js';

const attachCurrentRightsReview = (item) => {
  item.rightsReview = {
    status: 'reviewed', reviewerId: 'reviewer-test', reviewedAt: new Date(),
    sourceEdition: 'Test fixture source; not a real edition.',
    licenseBasis: 'Test-only editorial assertion; not legal verification.',
    reviewNote: 'Test fixture is explicitly rights-reviewed for route coverage.',
    contentFingerprint: materialContentFingerprint(item), history: [],
  };
  return item;
};

test('public content stays searchable while restricted content and reading activity remain user-scoped', async (t) => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'veda-local-api-'));
  const databasePath = path.join(directory, 'api.sqlite');
  process.env.VEDA_LOCAL_DB_PATH = databasePath;
  initializeLocalStore();
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  t.after(() => new Promise((resolve) => server.close(() => {
    rmSync(directory, { recursive: true, force: true });
    resolve();
  })));
  const base = `http://127.0.0.1:${server.address().port}/api/v1`;

  const userId = 'content-reader-a';
  const otherUserId = 'content-reader-b';
  const reader = {
    _id: userId,
    fullName: 'Content Reader A',
    email: 'reader-a@example.test',
    role: 'user',
    passwordHash: 'test-only-not-a-real-secret',
    bookmarks: {},
    readingHistory: [],
  };
  const other = {
    _id: otherUserId,
    fullName: 'Content Reader B',
    email: 'reader-b@example.test',
    role: 'user',
    passwordHash: 'test-only-not-a-real-secret',
    bookmarks: {},
    readingHistory: [{ scriptureSlug: 'isha-upanishad', chapterNumber: 1, verseNumber: 1 }],
  };
  const publicScripture = {
    _id: 'scripture-test-public', slug: 'bhagavad-gita', title: { en: 'Bhagavad Gita test fixture' },
    description: { en: 'Temporary reviewed test fixture; not scriptural content.' }, tradition: 'Smriti', classification: 'BhagavadGita',
    status: 'published', reviewedBy: 'reviewer-test', publishedAt: new Date().toISOString(),
    chapters: [{ number: 1, title: { en: 'Test chapter one' } }, { number: 2, title: { en: 'Test chapter two' } }],
    sourceReferences: ['Test fixture source; not a real citation.'],
    accessPolicy: { anyOf: ['public'] },
  };
  const restricted = {
    _id: 'scripture-test-premium',
    slug: 'scripture-test-premium',
    title: { en: 'Premium test scripture', ne: 'परीक्षणको विशेष शास्त्र' },
    description: { en: 'Temporary access-control fixture.' },
    tradition: 'Smriti',
    classification: 'Test',
    status: 'published', reviewedBy: 'reviewer-test', publishedAt: new Date().toISOString(),
    chapters: [{ number: 1, title: { en: 'Test chapter' } }], sourceReferences: ['Test fixture source; not a real citation.'], accessPolicy: { anyOf: ['premium'] },
  };
  const restrictedVerse = {
    _id: 'scripture-test-premium-verse', scriptureSlug: restricted.slug, chapterNumber: 1, verseNumber: 1,
    sanskritDevanagari: 'परीक्षण श्लोक', transliterationIAST: 'parīkṣaṇa śloka',
    translation: { en: 'RestrictedParentVerseSecretPhrase' }, translationRights: { basis: 'original', translator: 'Test fixture editor' },
    sourceReferences: ['Test fixture source; not a real citation.'], isFeaturedDaily: true, status: 'published', reviewedBy: 'reviewer-test', publishedAt: new Date().toISOString(),
    accessPolicy: { anyOf: ['public'] },
  };
  const draftScripture = {
    _id: 'scripture-test-draft', slug: 'scripture-test-draft', title: { en: 'DraftScriptureSecretPhrase' },
    description: { en: 'Not yet published.' }, tradition: 'Smriti', classification: 'Test', status: 'draft',
    accessPolicy: { anyOf: ['public'] },
  };
  const draftVerse = {
    _id: 'scripture-test-draft-verse', scriptureSlug: 'bhagavad-gita', chapterNumber: 1, verseNumber: 999,
    sanskritDevanagari: 'गोप्य श्लोक', transliterationIAST: 'gopya śloka',
    translation: { en: 'DraftVerseSecretPhrase' }, status: 'draft', accessPolicy: { anyOf: ['public'] },
  };
  const draftMantra = {
    _id: 'mantra-test-draft', slug: 'mantra-test-draft', title: { en: 'DraftMantraSecretPhrase' },
    deity: 'Test', tradition: 'Vedic', sanskritText: 'ॐ', meaning: { en: 'Not published.' }, status: 'draft',
    accessPolicy: { anyOf: ['public'] },
  };
  const archivedPuja = {
    _id: 'puja-test-archived', slug: 'puja-test-archived', title: { en: 'ArchivedPujaSecretPhrase' },
    deity: 'Test', overview: { en: 'Archived.' }, status: 'archived', accessPolicy: { anyOf: ['public'] },
  };
  const publicVerse = {
    _id: 'scripture-test-public-verse', scriptureSlug: 'bhagavad-gita', chapterNumber: 2, verseNumber: 47,
    sanskritDevanagari: 'परीक्षणपाठः', transliterationIAST: 'parīkṣaṇa-pāṭhaḥ', translation: { en: 'Test-only translation.' },
    translationRights: { basis: 'original', translator: 'Test fixture editor' }, sourceReferences: ['Test fixture source; not a real citation.'],
    status: 'published', reviewedBy: 'reviewer-test', publishedAt: new Date().toISOString(), accessPolicy: { anyOf: ['public'] },
  };
  for (const item of [publicScripture, restricted, restrictedVerse, publicVerse]) attachCurrentRightsReview(item);
  memoryStore.users.push(reader, other);
  memoryStore.scriptures.push(publicScripture, restricted, draftScripture);
  memoryStore.shlokas.push(publicVerse, restrictedVerse, draftVerse);
  memoryStore.mantras.push(draftMantra);
  memoryStore.pujas.push(archivedPuja);
  const headers = {
    authorization: `Bearer ${signAccessToken({ _id: userId, email: reader.email, role: 'user', fullName: reader.fullName })}`,
    'content-type': 'application/json',
  };

  try {
    const list = await fetch(`${base}/scriptures`, { headers });
    assert.equal(list.status, 200);
    const listItems = (await list.json()).data;
    assert.equal(listItems.some((item) => item.slug === 'bhagavad-gita'), true);
    assert.equal(listItems.some((item) => item.slug === restricted.slug), false);
    assert.equal(listItems.some((item) => item.slug === draftScripture.slug), false);

    const privateDetail = await fetch(`${base}/scriptures/${restricted.slug}`, { headers });
    assert.equal(privateDetail.status, 404);
    const draftDetail = await fetch(`${base}/scriptures/${draftScripture.slug}`, { headers });
    assert.equal(draftDetail.status, 404);

    const privateVerses = await fetch(`${base}/scriptures/shlokas?scriptureSlug=${restricted.slug}`, { headers });
    assert.equal(privateVerses.status, 200);
    assert.deepEqual((await privateVerses.json()).data, []);
    const dailyVerse = await fetch(`${base}/scriptures/daily-shloka`, { headers });
    assert.equal(dailyVerse.status, 200);
    assert.notEqual((await dailyVerse.json()).data?._id, restrictedVerse._id);

    const privateVerseSearch = await fetch(`${base}/search?q=RestrictedParentVerseSecretPhrase&type=verse`, { headers });
    assert.equal(privateVerseSearch.status, 200);
    assert.equal((await privateVerseSearch.json()).data.total, 0);
    const draftSearch = await fetch(`${base}/search?q=DraftScriptureSecretPhrase&type=scripture`, { headers });
    assert.equal(draftSearch.status, 200);
    assert.equal((await draftSearch.json()).data.total, 0);

    const draftMantras = await fetch(`${base}/scriptures/mantras?q=DraftMantraSecretPhrase`, { headers });
    assert.equal(draftMantras.status, 200);
    assert.equal((await draftMantras.json()).data.some((item) => item.slug === draftMantra.slug), false);
    const archivedPujas = await fetch(`${base}/pujas`, { headers });
    assert.equal(archivedPujas.status, 200);
    assert.equal((await archivedPujas.json()).data.some((item) => item.slug === archivedPuja.slug), false);
    const archivedPujaDetail = await fetch(`${base}/pujas/${archivedPuja.slug}`, { headers });
    assert.equal(archivedPujaDetail.status, 404);

    const restrictedBookmark = await fetch(`${base}/users/bookmarks/toggle`, {
      method: 'POST', headers,
      body: JSON.stringify({ type: 'shlokas', slug: `${restricted.slug}:1:1` }),
    });
    assert.equal(restrictedBookmark.status, 403);

    reader.bookmarks = {
      scriptures: ['scripture-test-premium', 'scripture-test-draft'],
      shlokas: ['bhagavad-gita:2:47', 'scripture-test-premium:1:1', 'bhagavad-gita:1:999'],
    };
    const filteredBookmarksResponse = await fetch(`${base}/users/bookmarks`, { headers });
    assert.equal(filteredBookmarksResponse.status, 200);
    assert.deepEqual((await filteredBookmarksResponse.json()).data, {
      scriptures: [],
      shlokas: ['bhagavad-gita:2:47'],
      mantras: [],
      articles: [],
    });
    assert.deepEqual(reader.bookmarks.scriptures, ['scripture-test-premium', 'scripture-test-draft']);
    assert.deepEqual(reader.bookmarks.shlokas, ['bhagavad-gita:2:47', 'scripture-test-premium:1:1', 'bhagavad-gita:1:999']);

    const attemptedPrivilegedProfileEdit = await fetch(`${base}/users/profile`, {
      method: 'PATCH', headers,
      body: JSON.stringify({ preferredLanguage: 'ne', role: 'super_admin', isActive: false, passwordHash: 'attacker-controlled' }),
    });
    assert.equal(attemptedPrivilegedProfileEdit.status, 200);
    const safeProfile = (await attemptedPrivilegedProfileEdit.json()).data;
    assert.equal(safeProfile.role, 'user');
    assert.equal(Object.hasOwn(safeProfile, 'passwordHash'), false);
    assert.equal(reader.passwordHash, 'test-only-not-a-real-secret');

    const search = await fetch(`${base}/search?q=${encodeURIComponent('Bhagavad Gita')}&type=scriptures`, { headers });
    assert.equal(search.status, 200);
    const searchResults = (await search.json()).data.results;
    assert.equal(searchResults.some((item) => item.slug === 'bhagavad-gita'), true);
    assert.equal(searchResults.some((item) => item.slug === restricted.slug), false);

    const bookmark = await fetch(`${base}/users/bookmarks/toggle`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ type: 'scriptures', slug: 'bhagavad-gita' }),
    });
    assert.equal(bookmark.status, 200);
    assert.deepEqual((await bookmark.json()).data.scriptures, ['scripture-test-premium', 'scripture-test-draft', 'bhagavad-gita']);

    const historyWrite = await fetch(`${base}/users/reading-history`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ scriptureSlug: 'bhagavad-gita', chapterNumber: 2, verseNumber: 47 }),
    });
    assert.equal(historyWrite.status, 200);
    const written = (await historyWrite.json()).data;
    assert.equal(written[0].scriptureSlug, 'bhagavad-gita');

    const historyRead = await fetch(`${base}/users/reading-history`, { headers });
    assert.equal(historyRead.status, 200);
    const ownHistory = (await historyRead.json()).data;
    assert.deepEqual(ownHistory.map((entry) => entry.scriptureSlug), ['bhagavad-gita']);
    assert.equal(ownHistory.some((entry) => entry.scriptureSlug === 'isha-upanishad'), false);

    const persistedDb = new DatabaseSync(databasePath);
    const persisted = JSON.parse(persistedDb.prepare('SELECT payload FROM application_state WHERE id = 1').get().payload);
    persistedDb.close();
    const persistedReader = persisted.users.find((item) => item._id === userId);
    assert.deepEqual(persistedReader.bookmarks.scriptures, ['scripture-test-premium', 'scripture-test-draft', 'bhagavad-gita']);
    assert.equal(persistedReader.readingHistory[0].scriptureSlug, 'bhagavad-gita');
    assert.equal(statSync(directory).mode & 0o777, 0o700);
    assert.equal(statSync(databasePath).mode & 0o777, 0o600);
  } finally {
    memoryStore.users = memoryStore.users.filter((item) => item !== reader && item !== other);
    memoryStore.scriptures = memoryStore.scriptures.filter((item) => item !== publicScripture && item !== restricted);
    memoryStore.scriptures = memoryStore.scriptures.filter((item) => item !== draftScripture);
    memoryStore.shlokas = memoryStore.shlokas.filter((item) => !['scripture-test-public-verse', restrictedVerse._id, draftVerse._id].includes(item._id));
    memoryStore.mantras = memoryStore.mantras.filter((item) => item !== draftMantra);
    memoryStore.pujas = memoryStore.pujas.filter((item) => item !== archivedPuja);
  }
});
