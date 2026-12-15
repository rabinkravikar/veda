import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import app from '../src/app.js';
import { memoryStore } from '../src/utils/seedData.js';
import { initializeLocalStore, persistLocalStore } from '../src/utils/localStore.js';
import { signAccessToken } from './helpers/auth.js';
import { materialContentFingerprint } from '../src/services/rights-review.service.js';

test('taxonomy links and contributor metadata do not change a material rights fingerprint', () => {
  const content = { title: { en: 'Reviewed Bhajan' }, bhajanCategory: 'Nepali Bhajan', text: 'Test-only content.' };
  const linked = { ...content, contributor: 'Editor A', taxonomyTopicId: 'topic-a', contentPath: { section: 'Devotion', topic: 'Morning prayer' } };
  const relinked = { ...content, contributor: 'Editor B', taxonomyTopicId: 'topic-b', contentPath: { section: 'Devotion', topic: 'Evening prayer' } };
  assert.equal(materialContentFingerprint(linked), materialContentFingerprint(relinked));
});

const api = '/api/v1';
const sacredAdmin = '/admin/sacred';
const future = new Date(Date.now() + 30 * 86400000).toISOString();

const completeBhajan = (slug, accessTier = 'public') => ({
  slug,
  title: { en: `Reviewed ${slug}`, ne: `समीक्षित ${slug}` },
  subtitle: { en: 'Test subtitle only', ne: 'परीक्षण उपशीर्षक' },
  subtitleRights: { basis: 'original', translator: 'Test fixture editor' },
  description: { en: 'Test-only description.' },
  descriptionRights: { basis: 'original', translator: 'Test fixture editor' },
  deity: 'Fixture deity',
  bhajanType: 'Test devotional form',
  bhajanCategory: 'Nepali Bhajan',
  occasion: 'API fixture only',
  singer: 'Test fixture singer',
  composer: 'Test fixture editor',
  contributor: 'Test fixture contributor',
  internalNotes: '',
  lyrics: 'Fixture lyrics only; not devotional or scriptural text.',
  lyricsRights: { basis: 'original', translator: 'Test fixture editor' },
  transliterationIAST: 'parīkṣā pāṭha',
  transliterationRights: { basis: 'original', translator: 'Test fixture editor' },
  meaning: { en: 'Test-only meaning.', ne: 'परीक्षणका लागि मात्र अर्थ।' },
  meaningRights: { basis: 'original', translator: 'Test fixture editor' },
  sourceReferences: ['Test fixture source only; not a real citation.'],
  audioUrl: '',
  audioRights: { basis: 'unknown' },
  videoUrl: '',
  videoRights: { basis: 'unknown' },
  coverImage: '',
  coverImageRights: { basis: 'unknown' },
  pdfUrl: '',
  pdfRights: { basis: 'unknown' },
  tags: ['fixture'],
  accessPolicy: { anyOf: [accessTier] },
});

const legacyPublishedWithAsset = (slug, reviewerId, asset) => {
  const item = {
    _id: `legacy-${slug}`,
    ...completeBhajan(slug),
    ...asset,
    status: 'published',
    reviewedBy: reviewerId,
    publishedAt: new Date().toISOString(),
    rightsReview: { status: 'reviewed', reviewerId, reviewedAt: new Date().toISOString(), sourceEdition: 'Legacy test source', licenseBasis: 'Legacy test review', reviewNote: 'Regression fixture only.', contentFingerprint: '' },
  };
  item.rightsReview.contentFingerprint = materialContentFingerprint(item);
  return item;
};

test('Bhajan CMS requires reviewed provenance and enforces the existing publication and access policies', async (t) => {
  assert.deepEqual(memoryStore.bhajans, [], 'runtime Bhajan collection must start empty');
  const directory = mkdtempSync(path.join(os.tmpdir(), 'veda-bhajan-cms-'));
  const databasePath = path.join(directory, 'bhajan.sqlite');
  const oldDatabasePath = process.env.VEDA_LOCAL_DB_PATH;
  const saved = Object.fromEntries(['users', 'memberships', 'membershipPlans', 'bhajans'].map((key) => [key, memoryStore[key]]));
  process.env.VEDA_LOCAL_DB_PATH = databasePath;
  initializeLocalStore();
  for (const key of Object.keys(saved)) memoryStore[key] = [];

  const admin = { _id: 'bhajan-master-admin', email: 'bhajan-master@example.test', fullName: 'Bhajan Master', role: 'super_admin' };
  const ordinaryAdmin = { _id: 'bhajan-ordinary-admin', email: 'bhajan-admin@example.test', fullName: 'Regular Admin', role: 'admin' };
  const freeReader = { _id: 'bhajan-free-reader', email: 'bhajan-free@example.test', fullName: 'Free Reader', role: 'user' };
  const premiumReader = { _id: 'bhajan-premium-reader', email: 'bhajan-premium@example.test', fullName: 'Premium Reader', role: 'user' };
  memoryStore.users = [admin, ordinaryAdmin, freeReader, premiumReader];
  memoryStore.memberships = [{
    _id: 'bhajan-premium-membership', user: premiumReader._id, planSlug: 'premium-monthly',
    status: 'active', paymentStatus: 'paid', expiresAt: future,
  }];
  memoryStore.membershipPlans = [{ slug: 'premium-monthly', accessTags: ['premium'] }];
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
  const freeHeaders = authHeaders(freeReader);
  const premiumHeaders = authHeaders(premiumReader);
  const request = (url, method = 'GET', headers, body) => fetch(`${base}${url}`, {
    method,
    headers: headers || {},
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const create = async (body) => {
    const response = await request(`${sacredAdmin}/bhajans`, 'POST', masterHeaders, body);
    assert.equal(response.status, 201, await response.clone().text());
    return (await response.json()).data;
  };
  const rightsReview = async (record) => request(`${sacredAdmin}/bhajans/${record._id}/rights-review`, 'PATCH', masterHeaders, {
    status: 'reviewed',
    sourceEdition: 'Test fixture edition; not a real source.',
    licenseBasis: 'Test-only human rights assertion; not legal verification.',
    note: 'Test fixture reviewed for API behavior only.',
  });
  const publish = (record) => request(`${sacredAdmin}/bhajans/${record._id}/review`, 'PATCH', masterHeaders, { status: 'published' });
  const publicList = async (headers, params = '') => {
    const response = await request(`/scriptures/bhajans${params}`, 'GET', headers);
    assert.equal(response.status, 200);
    return (await response.json()).data;
  };
  const bhajanSearch = async (query, headers) => {
    const response = await request(`/search?q=${encodeURIComponent(query)}&type=bhajan`, 'GET', headers);
    assert.equal(response.status, 200, await response.clone().text());
    return (await response.json()).data.results;
  };

  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    for (const [key, value] of Object.entries(saved)) memoryStore[key] = value;
    if (oldDatabasePath === undefined) delete process.env.VEDA_LOCAL_DB_PATH;
    else process.env.VEDA_LOCAL_DB_PATH = oldDatabasePath;
    rmSync(directory, { recursive: true, force: true });
  });

  assert.deepEqual(await publicList(), []);
  assert.equal((await request(`${sacredAdmin}/bhajans`, 'GET')).status, 401);
  assert.equal((await request(`${sacredAdmin}/bhajans`, 'GET', regularAdminHeaders)).status, 403);
  assert.equal((await request(`${sacredAdmin}/bhajans`, 'POST', regularAdminHeaders, completeBhajan('role-blocked'))).status, 403);
  assert.equal((await request(`${sacredAdmin}/bhajans`, 'POST', masterHeaders, { ...completeBhajan('invalid-form'), bhajanType: '' })).status, 400);
  assert.equal((await request(`${sacredAdmin}/bhajans`, 'POST', masterHeaders, { ...completeBhajan('invalid-rights'), lyricsRights: { basis: 'public_domain' } })).status, 400, 'a public-domain assertion needs a source and documented basis');
  assert.equal((await request(`${sacredAdmin}/bhajans`, 'POST', masterHeaders, { ...completeBhajan('invalid-media'), audioUrl: 'javascript:alert(1)' })).status, 400, 'unsafe media URLs are rejected');
  assert.equal((await request(`${sacredAdmin}/bhajans`, 'POST', masterHeaders, { ...completeBhajan('invalid-internal-notes'), internalNotes: 'n'.repeat(4001) })).status, 400, 'internal notes are length-bounded');

  const incomplete = await create({
    slug: 'incomplete-bhajan', title: { en: 'Incomplete fixture' }, deity: 'Fixture deity', bhajanType: 'Aarti',
  });
  assert.equal(incomplete.status, 'draft');
  assert.equal(incomplete.rightsReview.status, 'pending');
  assert.equal((await publish(incomplete)).status, 409, 'unreviewed or incomplete drafts cannot publish');
  await rightsReview(incomplete);
  assert.equal((await publish(incomplete)).status, 409, 'a rights review alone cannot publish content without lyrics/source/rights');
  assert.equal((await publicList()).some((item) => item._id === incomplete._id), false);
  assert.deepEqual(await bhajanSearch('incomplete-fixture'), [], 'draft Bhajans are excluded from global search');

  const unlicensedAudio = await create({
    ...completeBhajan('unlicensed-audio'), audioUrl: 'https://example.test/audio.mp3', audioRights: { basis: 'unknown' },
  });
  assert.equal((await rightsReview(unlicensedAudio)).status, 200);
  assert.equal((await publish(unlicensedAudio)).status, 409, 'an audio asset without documented rights cannot publish');

  const unlicensedVideo = await create({
    ...completeBhajan('unlicensed-video'), videoUrl: 'https://example.test/video.mp4', videoRights: { basis: 'unknown' },
  });
  assert.equal((await rightsReview(unlicensedVideo)).status, 200);
  assert.equal((await publish(unlicensedVideo)).status, 409, 'a video asset without documented rights cannot publish');

  const unlicensedDescription = await create({
    ...completeBhajan('unlicensed-description'), description: { en: 'Unreviewed description.' }, descriptionRights: { basis: 'unknown' },
  });
  assert.equal((await rightsReview(unlicensedDescription)).status, 200);
  assert.equal((await publish(unlicensedDescription)).status, 409, 'a description without documented rights cannot publish');

  const premiumBhajan = await create(completeBhajan('premium-fixture', 'premium'));
  assert.equal((await rightsReview(premiumBhajan)).status, 200);
  const published = await publish(premiumBhajan);
  assert.equal(published.status, 200, await published.clone().text());
  const publishedRecord = (await published.json()).data;
  assert.equal(publishedRecord.status, 'published');
  assert.equal((await publicList()).some((item) => item._id === premiumBhajan._id), false, 'premium Bhajan must be hidden from anonymous readers');
  assert.equal((await publicList(freeHeaders)).some((item) => item._id === premiumBhajan._id), false, 'premium Bhajan must be hidden from free accounts');
  assert.equal((await publicList(premiumHeaders)).some((item) => item._id === premiumBhajan._id), true, 'active payment-verified premium membership may access the Bhajan');
  assert.deepEqual(await bhajanSearch('premium-fixture'), [], 'global search respects the Bhajan access policy for anonymous readers');
  assert.ok((await bhajanSearch('premium-fixture', premiumHeaders)).some((item) => item.slug === premiumBhajan.slug), 'authorized members can find accessible premium Bhajans');

  const publicBhajan = await create({ ...completeBhajan('public-fixture'), internalNotes: 'Private editorial context before publication.' });
  const originalLyrics = publicBhajan.lyrics;
  assert.equal(publicBhajan.internalNotes, 'Private editorial context before publication.', 'create persists Notes independently');
  assert.equal(originalLyrics, 'Fixture lyrics only; not devotional or scriptural text.', 'create retains lyrics in their own field');
  assert.equal((await rightsReview(publicBhajan)).status, 200);
  const publicBhajanPublication = await publish(publicBhajan);
  assert.equal(publicBhajanPublication.status, 200);
  const publishedPublicRecord = (await publicBhajanPublication.json()).data;
  const legacyVideo = legacyPublishedWithAsset('legacy-video-rights', admin._id, { videoUrl: 'https://example.test/legacy-video.mp4', videoRights: { basis: 'unknown' } });
  const legacyCover = legacyPublishedWithAsset('legacy-cover-rights', admin._id, { coverImage: 'https://example.test/legacy-cover.jpg', coverImageRights: { basis: 'unknown' } });
  memoryStore.bhajans.push(legacyVideo, legacyCover);
  const publishedList = await publicList();
  assert.equal(publishedList.some((item) => item.slug === legacyVideo.slug), false, 'a previously published record with unreviewed video rights stays hidden');
  assert.equal(publishedList.some((item) => item.slug === legacyCover.slug), false, 'a previously published record with unreviewed cover rights stays hidden');
  assert.deepEqual(await bhajanSearch('legacy-video-rights'), [], 'global search also excludes legacy records with incomplete asset rights');
  const publicEntry = publishedList.find((item) => item._id === publicBhajan._id);
  const globalResults = await bhajanSearch('public-fixture');
  assert.deepEqual(globalResults.map((item) => item.slug), ['public-fixture'], 'published public Bhajans appear in global search');
  assert.equal(globalResults[0].type, 'bhajan');
  assert.equal(JSON.stringify(globalResults).includes('internalNotes'), false, 'global search results never expose private editorial notes');
  assert.ok(publicEntry, 'reviewed public Bhajan is visible');
  assert.equal(publicEntry.internalNotes, undefined, 'private notes are excluded from public responses');
  assert.equal(publicEntry.rightsReview, undefined, 'rights-review metadata is not part of the public Bhajan DTO');
  assert.equal(publicEntry.accessPolicy, undefined, 'public responses do not expose access policies or allowlists');
  assert.equal(publicEntry.status, undefined, 'administrative publication state is not exposed publicly');
  assert.equal(publicEntry.lyricsRights, undefined, 'administrative rights declarations are not exposed publicly');
  assert.deepEqual(publicEntry.subtitle, { en: 'Test subtitle only', ne: 'परीक्षण उपशीर्षक', hi: '', sa: '' });
  assert.equal(publicEntry.bhajanCategory, 'Nepali Bhajan');
  assert.equal(publicEntry.singer, 'Test fixture singer');
  assert.equal(publicEntry.contributor, 'Test fixture contributor', 'the public Bhajan DTO includes the optional contributor credit');
  assert.equal(publicEntry.description.en, 'Test-only description.');
  const originalFingerprint = publishedPublicRecord.rightsReview.contentFingerprint;
  const notesEdit = await request(`${sacredAdmin}/bhajans/${publicBhajan._id}`, 'PATCH', masterHeaders, {
    internalNotes: 'Updated private editorial context.',
  });
  assert.equal(notesEdit.status, 200, await notesEdit.clone().text());
  const notesEditedRecord = (await notesEdit.json()).data;
  assert.equal(notesEditedRecord.internalNotes, 'Updated private editorial context.');
  assert.equal(notesEditedRecord.lyrics, originalLyrics, 'a Notes-only edit leaves lyrics unchanged');
  assert.equal(notesEditedRecord.status, 'published', 'notes-only edits preserve publication');
  assert.equal(notesEditedRecord.rightsReview.status, 'reviewed', 'notes-only edits preserve current rights review');
  assert.equal(notesEditedRecord.rightsReview.contentFingerprint, originalFingerprint, 'internal notes are excluded from material-content fingerprints');
  const publicAfterNotesEdit = (await publicList()).find((item) => item._id === publicBhajan._id);
  assert.ok(publicAfterNotesEdit, 'notes-only edit does not remove the published Bhajan');
  assert.equal(publicAfterNotesEdit.lyrics, originalLyrics, 'public lyrics remain unchanged by a Notes-only edit');
  assert.equal(publicAfterNotesEdit.internalNotes, undefined);
  assert.equal(publicAfterNotesEdit.rightsReview, undefined);
  assert.equal(publicAfterNotesEdit.accessPolicy, undefined);
  const contributorEdit = await request(`${sacredAdmin}/bhajans/${publicBhajan._id}`, 'PATCH', masterHeaders, { contributor: 'Updated fixture contributor' });
  assert.equal(contributorEdit.status, 200, await contributorEdit.clone().text());
  const contributorEditResult = await contributorEdit.json();
  const contributorEditedRecord = contributorEditResult.data;
  assert.equal(contributorEditedRecord.contributor, 'Updated fixture contributor');
  assert.equal(contributorEditedRecord.status, 'published', 'a contributor-only edit preserves publication');
  assert.equal(contributorEditedRecord.rightsReview.status, 'reviewed', 'a contributor-only edit preserves rights review');
  assert.equal(contributorEditedRecord.rightsReview.contentFingerprint, originalFingerprint, 'contributor metadata is excluded from material-content fingerprints');
  assert.match(contributorEditResult.message, /remains published/, 'the response must reflect the retained publication state');
  const publicAfterContributorEdit = (await publicList()).find((item) => item._id === publicBhajan._id);
  assert.equal(publicAfterContributorEdit.contributor, 'Updated fixture contributor');
  assert.equal(publicAfterContributorEdit.internalNotes, undefined);
  assert.deepEqual(await bhajanSearch('Updated private editorial context'), [], 'global search does not index private Bhajan notes');
  const adminList = await request(`${sacredAdmin}/bhajans`, 'GET', masterHeaders);
  assert.equal(adminList.status, 200);
  assert.equal((await adminList.json()).data.find((item) => item._id === publicBhajan._id).internalNotes, 'Updated private editorial context.', 'Master Admin can retrieve internal notes');
  const filtered = await publicList(undefined, '?bhajanType=Test%20devotional%20form&bhajanCategory=Nepali%20Bhajan&deity=Fixture&q=public-fixture');
  assert.deepEqual(filtered.map((item) => item.slug), ['public-fixture'], 'type, deity and text search should compose');

  const restricted = await create({
    ...completeBhajan('restricted-fixture'),
    accessPolicy: { anyOf: ['restricted'], allowedUserIds: [freeReader._id] },
  });
  assert.equal((await rightsReview(restricted)).status, 200);
  assert.equal((await publish(restricted)).status, 200);
  assert.equal((await publicList()).some((item) => item._id === restricted._id), false, 'restricted Bhajan is hidden from anonymous readers');
  assert.equal((await publicList(premiumHeaders)).some((item) => item._id === restricted._id), false, 'premium access does not bypass a per-user restriction');
  assert.equal((await publicList(freeHeaders)).some((item) => item._id === restricted._id), true, 'the explicitly allowed account may access restricted content');
  const allowedRestrictedEntry = (await publicList(freeHeaders)).find((item) => item._id === restricted._id);
  assert.equal(allowedRestrictedEntry.accessPolicy, undefined, 'the restricted reader receives the content without any account-ID allowlist');
  assert.equal(allowedRestrictedEntry.rightsReview, undefined, 'the restricted reader does not receive rights-review actor metadata');
  assert.equal(JSON.stringify(allowedRestrictedEntry).includes(freeReader._id), false, 'no user ID from the restricted allowlist appears in the public response');

  const edit = await request(`${sacredAdmin}/bhajans/${publicBhajan._id}`, 'PATCH', masterHeaders, { bhajanType: 'Updated devotional form' });
  assert.equal(edit.status, 200);
  const edited = (await edit.json()).data;
  assert.equal(edited.status, 'draft');
  assert.equal(edited.rightsReview.status, 'pending');
  assert.equal((await publicList()).some((item) => item._id === publicBhajan._id), false, 'material edits hide the Bhajan until a fresh review and publication');
});
