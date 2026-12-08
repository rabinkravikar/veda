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

  const admin = {
    _id: 'cms-admin-fixture', fullName: 'CMS Administrator', email: 'cms-admin@example.test',
    role: 'admin', passwordHash: 'test-only-not-a-real-secret', memberships: [],
  };
  const editor = {
    _id: 'cms-editor-fixture', fullName: 'CMS Editor', email: 'cms-editor@example.test',
    role: 'content_editor', passwordHash: 'test-only-not-a-real-secret', memberships: [],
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
  const baseArticle = {
    slug: 'cms-regression-article',
    title: { en: 'CMS Regression Article', ne: 'सिएमएस परीक्षण लेख' },
    subtitle: { en: 'A private-to-public workflow', ne: 'निजीबाट सार्वजनिक कार्यप्रवाह' },
    summary: { en: 'A temporary integration-test summary.' },
    body: { en: 'Temporary test content; not scripture.' },
    moduleType: 'vedic_knowledge',
    categoryLabel: 'Test category',
    contentPath: { section: 'Veda', subsection: 'Study', topic: 'Draft topic' },
    knowledgeDetails: {
      historicalBackground: { en: 'Reviewed fixture history, not an external claim.' },
      scripturalSources: ['Fixture source reference'],
      references: ['Fixture bibliography item'],
      practiceClassification: 'scholarly',
    },
    tags: ['temporary-test'],
    readingTimeMinutes: 4,
    coverImage: '/images/test-cover.svg',
    accessPolicy: { anyOf: ['public'] },
    seo: { title: 'CMS test article', description: 'Temporary SEO description', keywords: ['cms', 'test'] },
  };

  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    memoryStore.users = memoryStore.users.filter((user) => ![admin, editor, reader, sanghaReader].includes(user));
    memoryStore.memberships = memoryStore.memberships.filter((item) => item !== sanghaMembership);
    memoryStore.articles = memoryStore.articles.filter((article) => ![baseArticle.slug, 'cms-premium-article', 'cms-sangha-course-test', 'cms-restricted-tantra-test'].includes(article.slug));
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

  const publish = await fetch(`${base}/admin/articles/${created._id}/review`, {
    method: 'PATCH', headers: adminHeaders, body: JSON.stringify({ status: 'published' }),
  });
  assert.equal(publish.status, 200);
  const published = (await publish.json()).data;
  assert.equal(published.status, 'published');
  assert.equal(published.reviewedBy, admin._id);

  const publicDetail = await fetch(`${base}/knowledge/articles/${baseArticle.slug}`);
  assert.equal(publicDetail.status, 200);
  assert.equal((await publicDetail.json()).data.body.en, baseArticle.body.en);
  const publicList = await fetch(`${base}/knowledge/articles?moduleType=vedic_knowledge`);
  assert.equal(publicList.status, 200);
  assert.equal((await publicList.json()).data.some((article) => article.slug === baseArticle.slug), true);

  const partialEdit = await fetch(`${base}/admin/articles/${created._id}`, {
    method: 'PATCH', headers: adminHeaders, body: JSON.stringify({ contentPath: { topic: 'Edited topic' } }),
  });
  assert.equal(partialEdit.status, 200);
  const edited = (await partialEdit.json()).data;
  assert.equal(edited.status, 'draft');
  assert.equal(edited.reviewedBy, '');
  assert.equal(edited.contentPath.section, 'Veda');
  assert.equal(edited.contentPath.subsection, 'Study');
  assert.equal(edited.contentPath.topic, 'Edited topic');
  assert.equal(edited.knowledgeDetails.historicalBackground.en, baseArticle.knowledgeDetails.historicalBackground.en);
  const privateAfterEdit = await fetch(`${base}/knowledge/articles/${baseArticle.slug}`);
  assert.equal(privateAfterEdit.status, 404);

  const republish = await fetch(`${base}/admin/articles/${created._id}/review`, {
    method: 'PATCH', headers: adminHeaders, body: JSON.stringify({ status: 'published' }),
  });
  assert.equal(republish.status, 200);

  const premiumCreate = await fetch(`${base}/admin/articles`, {
    method: 'POST', headers: adminHeaders,
    body: JSON.stringify({ ...baseArticle, slug: 'cms-premium-article', accessPolicy: { anyOf: ['premium'] } }),
  });
  assert.equal(premiumCreate.status, 201);
  const premiumDraft = (await premiumCreate.json()).data;
  const premiumPublish = await fetch(`${base}/admin/articles/${premiumDraft._id}/review`, {
    method: 'PATCH', headers: adminHeaders, body: JSON.stringify({ status: 'published' }),
  });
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
  const coursePublish = await fetch(`${base}/admin/articles/${courseDraft._id}/review`, { method: 'PATCH', headers: adminHeaders, body: JSON.stringify({ status: 'published' }) });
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
    coverImage: 'https://example.test/private-initiation-cover.jpg',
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
        videoUrl: 'https://example.test/private-initiation-video.mp4',
        audioUrl: 'https://example.test/private-initiation-audio.mp3',
      },
      course: {
        title: 'PRIVATE INITIATION TEST SECRET course',
        format: 'course',
        lessons: [{ id: 'restricted-lesson', title: 'PRIVATE INITIATION TEST SECRET lesson', summary: 'PRIVATE INITIATION TEST SECRET lesson summary', durationMinutes: 2, videoUrl: 'https://example.test/private-lesson.mp4', audioUrl: 'https://example.test/private-lesson.mp3' }],
      },
    },
  };
  const restrictedCreate = await fetch(`${base}/admin/articles`, { method: 'POST', headers: adminHeaders, body: JSON.stringify(restrictedBody) });
  assert.equal(restrictedCreate.status, 201);
  const restrictedDraft = (await restrictedCreate.json()).data;
  const restrictedPublish = await fetch(`${base}/admin/articles/${restrictedDraft._id}/review`, { method: 'PATCH', headers: adminHeaders, body: JSON.stringify({ status: 'published' }) });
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
    assert.equal(publicEntry.coverImage, '');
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
