import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createAndPublishArticle } from '../src/utils/articlePublishing.js';

const panel = readFileSync(new URL('../src/pages/dashboards/AdminContentPanel.jsx', import.meta.url), 'utf8');

test('new article quick publish runs creation, approval, and publication in order', async () => {
  const payload = { title: { en: 'Test-only item' }, newsLane: 'religious_news' };
  const article = { _id: 'article-fixture-1' };
  const calls = [];
  const created = await createAndPublishArticle({
    payload,
    create: async (received) => { calls.push(['create', received]); return { data: article }; },
    approve: async (id) => { calls.push(['approve', id]); },
    publish: async (id) => { calls.push(['publish', id]); },
  });
  assert.equal(created, article);
  assert.deepEqual(calls, [['create', payload], ['approve', article._id], ['publish', article._id]]);
});

test('a blocked approval or publication preserves the created record for private recovery', async () => {
  for (const blockedAt of ['approve', 'publish']) {
    const article = { _id: `article-${blockedAt}` };
    const calls = [];
    await assert.rejects(createAndPublishArticle({
      payload: {},
      create: async () => ({ data: article }),
      approve: async (id) => { calls.push(['approve', id]); if (blockedAt === 'approve') throw new Error('author or approval check failed'); },
      publish: async (id) => { calls.push(['publish', id]); if (blockedAt === 'publish') throw new Error('source or rights check failed'); },
    }), (error) => {
      assert.equal(error.message, blockedAt === 'approve' ? 'author or approval check failed' : 'source or rights check failed');
      assert.equal(error.createdArticle, article);
      return true;
    });
    assert.equal(calls.some(([action]) => action === 'publish'), blockedAt === 'publish');
  }
});

test('the Console keeps private draft save and exposes publish-now only for Master Admin news/Jivan creation', () => {
  assert.match(panel, /const canPublishNewNow = !editingId && role === 'super_admin'/);
  assert.match(panel, /name="publishMode" value="draft"/);
  assert.match(panel, /name="publishMode" value="publish"/);
  assert.match(panel, /Save private draft/);
  assert.match(panel, /Save &amp; publish now/);
  assert.match(panel, /createAndPublishArticle\(/);
  assert.match(panel, /\/admin\/articles\/\$\{encodeURIComponent\(id\)\}\/approve/);
  assert.match(panel, /\/admin\/articles\/\$\{encodeURIComponent\(id\)\}\/publish/);
  assert.match(panel, /Author, approval, source, and rights checks still apply/);
  assert.match(panel, /Dharmik News management/);
  assert.match(panel, /Jivan Darshan management/);
});

test('Jivan Darshan CMS exposes localized profile fields and maps event citations into the Article payload', () => {
  assert.match(panel, /const blankJivanDarshanProfile/);
  assert.match(panel, /Structured saint profile/);
  assert.match(panel, /Saint name/);
  assert.match(panel, /Alternate names \/ titles/);
  assert.match(panel, /Profile biography \/ short account/);
  assert.match(panel, /Tradition \/ sampradaya/);
  assert.match(panel, /Lineage \/ guru–shishya context/);
  assert.match(panel, /Citation\(s\) for this date\/place · one per line/);
  assert.match(panel, /const setJivanLocalizedField/);
  assert.match(panel, /const setJivanEventPlace/);
  assert.match(panel, /const profileEventPayload/);
  assert.match(panel, /sourceReferences: event\.sourceReferencesText\.split\('\\n'\)/);
  assert.match(panel, /draft\.moduleType === 'jivan_darshan' \? \{ jivanDarshanProfile \}/);
  assert.match(panel, /General name, biography, tradition, and lineage sources go in Publication sources below/);
  assert.match(panel, /any birth\/death date or place entered here requires its own citation/);
  assert.match(panel, /coverImageRights/);
});
