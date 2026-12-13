import assert from 'node:assert/strict';
import { test } from 'node:test';
import app from '../src/app.js';
import { memoryStore } from '../src/utils/seedData.js';
import { signAccessToken } from '../src/utils/jwt.js';
import { publishDueScheduledArticles } from '../src/services/scheduled-article-publisher.service.js';

const withServer = async (callback) => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  try {
    await callback(`http://127.0.0.1:${server.address().port}/api/v1`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
};

const admin = {
  _id: 'scheduled-article-admin-fixture',
  fullName: 'Scheduled Article Admin',
  email: 'scheduled-article-admin@example.test',
  role: 'super_admin',
  isActive: true,
  authVersion: 0,
};
const headers = {
  authorization: `Bearer ${signAccessToken({ _id: admin._id, email: admin.email, role: admin.role, fullName: admin.fullName })}`,
  'content-type': 'application/json',
};
const rights = { basis: 'original', translator: 'Test editorial author' };
const makePayload = (slug) => ({
  slug,
  title: { en: `Scheduling test ${slug}` },
  summary: { en: 'Temporary article body for scheduling tests.' },
  body: { en: 'This is a test-only editorial article, not a source claim.' },
  sourceReferences: ['Test fixture source; not a real citation.'],
  contentRights: rights,
  moduleType: 'blog',
});

const createArticle = async (base, slug) => {
  const response = await fetch(`${base}/admin/articles`, {
    method: 'POST', headers, body: JSON.stringify(makePayload(slug)),
  });
  assert.equal(response.status, 201, await response.clone().text());
  return (await response.json()).data;
};

const approve = async (base, id) => {
  const response = await fetch(`${base}/admin/articles/${encodeURIComponent(id)}/approve`, { method: 'PATCH', headers, body: '{}' });
  assert.equal(response.status, 200, await response.clone().text());
  return response.json();
};

const schedule = async (base, id, at) => fetch(`${base}/admin/articles/${encodeURIComponent(id)}/schedule`, {
  method: 'PATCH', headers, body: JSON.stringify({ scheduledPublishAt: at }),
});

test('scheduled articles stay private until due-time checks pass, can be cancelled, and retain revision history', async (t) => {
  memoryStore.users.push(admin);
  const slugs = ['schedule-lifecycle-one', 'schedule-lifecycle-cancel', 'schedule-lifecycle-blocked'];
  const articleIds = new Set();
  t.after(() => {
    memoryStore.users = memoryStore.users.filter((user) => user !== admin);
    memoryStore.articles = memoryStore.articles.filter((article) => !slugs.includes(article.slug));
    const deletedIds = new Set([...articleIds].map(String));
    memoryStore.articleRevisions = (memoryStore.articleRevisions || []).filter((revision) => !deletedIds.has(String(revision.articleId)));
  });

  await withServer(async (base) => {
    const first = await createArticle(base, slugs[0]);
    articleIds.add(first._id);

    const malformedTime = await schedule(base, first._id, 'tomorrow morning');
    assert.equal(malformedTime.status, 400, 'only a timestamp with an explicit timezone is accepted');

    const future = new Date(Date.now() + 60_000).toISOString();
    const beforeApproval = await schedule(base, first._id, future);
    assert.equal(beforeApproval.status, 409, 'a draft cannot be scheduled before approval');

    await approve(base, first._id);
    const scheduledResponse = await schedule(base, first._id, future);
    assert.equal(scheduledResponse.status, 200, await scheduledResponse.clone().text());
    const scheduled = (await scheduledResponse.json()).data;
    assert.equal(scheduled.status, 'scheduled');
    assert.equal(new Date(scheduled.scheduledPublishAt).toISOString(), future);
    assert.equal(String(scheduled.scheduledBy), admin._id);

    const beforeDue = await fetch(`${base}/knowledge/articles/${slugs[0]}`);
    assert.equal(beforeDue.status, 404, 'scheduled content is absent from public detail reads');
    const scheduledQueue = await fetch(`${base}/admin/articles?status=scheduled`, { headers });
    assert.equal(scheduledQueue.status, 200);
    assert.equal((await scheduledQueue.json()).meta.pagination.totalItems, 1, 'admins can filter the scheduled queue');

    const dueAt = new Date(Date.parse(future) + 1_000);
    const publishResult = await publishDueScheduledArticles({ now: dueAt });
    assert.deepEqual(publishResult, { checked: 1, published: 1, blocked: 0, skipped: 0 });
    const publicArticle = await fetch(`${base}/knowledge/articles/${slugs[0]}`);
    assert.equal(publicArticle.status, 200, 'the worker publishes the article only after its due time');
    const publicBody = (await publicArticle.json()).data;
    assert.equal(publicBody.slug, slugs[0]);
    assert.equal(Object.hasOwn(publicBody, 'scheduledPublishAt'), false, 'internal schedule metadata is excluded from public responses');
    assert.equal(Object.hasOwn(publicBody, 'scheduleBlockedReason'), false);

    const revisionsResponse = await fetch(`${base}/admin/articles/${encodeURIComponent(first._id)}/revisions`, { headers });
    assert.equal(revisionsResponse.status, 200);
    const revisions = (await revisionsResponse.json()).data;
    assert.deepEqual(revisions.map((revision) => revision.action), ['created', 'approved', 'scheduled', 'scheduled_published']);
    assert.equal(revisions[2].snapshot.scheduledBy, admin._id);
    assert.equal(new Date(revisions[2].snapshot.scheduledPublishAt).toISOString(), future);
    assert.equal(revisions[3].snapshot.status, 'published');
    assert.equal(revisions[3].actorRole, 'system');

    const cancelled = await createArticle(base, slugs[1]);
    articleIds.add(cancelled._id);
    await approve(base, cancelled._id);
    const cancelTime = new Date(Date.now() + 60_000).toISOString();
    const queued = await schedule(base, cancelled._id, cancelTime);
    assert.equal(queued.status, 200);
    const cancelResponse = await fetch(`${base}/admin/articles/${encodeURIComponent(cancelled._id)}/unschedule`, { method: 'PATCH', headers, body: '{}' });
    assert.equal(cancelResponse.status, 200, await cancelResponse.clone().text());
    const unscheduled = (await cancelResponse.json()).data;
    assert.equal(unscheduled.status, 'approved');
    assert.equal(unscheduled.scheduledPublishAt, undefined);
    assert.equal((await fetch(`${base}/knowledge/articles/${slugs[1]}`)).status, 404, 'cancelling a schedule keeps approved content private');
    const noLongerScheduled = await publishDueScheduledArticles({ now: new Date(Date.parse(cancelTime) + 1_000) });
    assert.equal(noLongerScheduled.published, 0);

    const blocked = await createArticle(base, slugs[2]);
    articleIds.add(blocked._id);
    await approve(base, blocked._id);
    const blockedTime = new Date(Date.now() + 60_000).toISOString();
    const blockedQueueResponse = await schedule(base, blocked._id, blockedTime);
    assert.equal(blockedQueueResponse.status, 200);
    const blockedRecord = memoryStore.articles.find((article) => String(article._id) === String(blocked._id));
    blockedRecord.contentRights = { basis: 'unknown' };
    const blockedResult = await publishDueScheduledArticles({ now: new Date(Date.parse(blockedTime) + 1_000) });
    assert.equal(blockedResult.blocked, 1, 'the worker rechecks publication rights at the due time');
    assert.equal(blockedRecord.status, 'scheduled');
    assert.match(blockedRecord.scheduleBlockedReason, /complete content rights/);
    assert.equal((await fetch(`${base}/knowledge/articles/${slugs[2]}`)).status, 404);

    blockedRecord.contentRights = rights;
    const released = await publishDueScheduledArticles({ now: new Date(Date.parse(blockedTime) + 2_000) });
    assert.equal(released.published, 1, 'a blocked item publishes on a later pass once its gates are satisfied');
    assert.equal((await fetch(`${base}/knowledge/articles/${slugs[2]}`)).status, 200);
  });
});
