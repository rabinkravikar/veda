import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import app from '../src/app.js';
import { memoryStore } from '../src/utils/seedData.js';

const portPromise = new Promise((resolve, reject) => {
  const server = app.listen(0, '127.0.0.1', () => resolve(server));
  server.once('error', reject);
});
const request = async (path) => {
  const server = await portPromise;
  return fetch(`http://127.0.0.1:${server.address().port}/api/v1/search${path}`);
};

test('global search filters public Articles by each module category, including Jivan Darshan', async () => {
  const original = memoryStore.articles;
  const common = { status: 'published', author: 'author-1', reviewedBy: 'reviewer-1', title: { en: 'Yoga Knowledge' }, summary: { en: 'A searchable entry' }, body: { en: 'A searchable body' }, accessPolicy: { anyOf: ['public'] } };
  memoryStore.articles = [
    { ...common, slug: 'vedic-entry', moduleType: 'vedic_knowledge', categoryLabel: 'Vedic' },
    { ...common, slug: 'jyotisha-entry', moduleType: 'astrology_knowledge', categoryLabel: 'Jyotisha' },
    { ...common, slug: 'tantra-entry', moduleType: 'tantra_agama', categoryLabel: 'Agama' },
    { ...common, slug: 'yoga-entry', moduleType: 'yoga_meditation', categoryLabel: 'Yoga' },
    { ...common, slug: 'jivan-entry', moduleType: 'jivan_darshan', categoryLabel: 'Jivan Darshan' },
  ];
  try {
    for (const category of ['vedic_knowledge', 'astrology_knowledge', 'tantra_agama', 'yoga_meditation', 'jivan_darshan']) {
      const response = await request(`?q=searchable&type=${category}`);
      assert.equal(response.status, 200);
      const body = await response.json();
      const expectedPrefix = { vedic_knowledge: 'vedic', astrology_knowledge: 'jyotisha', tantra_agama: 'tantra', yoga_meditation: 'yoga', jivan_darshan: 'jivan' }[category];
      assert.deepEqual(body.data.results.map((item) => item.slug), [`${expectedPrefix}-entry`]);
    }
  } finally {
    memoryStore.articles = original;
  }
});

test('Jyotisha Knowledge search includes only reviewed, published, accessible articles', async () => {
  const original = memoryStore.articles;
  const matching = { title: { en: 'safety jyotisha test' }, body: { en: 'safety jyotisha test' }, moduleType: 'astrology_knowledge' };
  memoryStore.articles = [
    { ...matching, slug: 'jyotisha-visible', status: 'published', author: 'author-1', reviewedBy: 'reviewer-1', accessPolicy: { anyOf: ['public'] } },
    { ...matching, slug: 'jyotisha-draft', status: 'draft', author: 'author-1', reviewedBy: 'reviewer-1', accessPolicy: { anyOf: ['public'] } },
    { ...matching, slug: 'jyotisha-unreviewed', status: 'published', author: 'author-1', accessPolicy: { anyOf: ['public'] } },
    { ...matching, slug: 'jyotisha-premium', status: 'published', author: 'author-1', reviewedBy: 'reviewer-1', accessPolicy: { anyOf: ['premium'] } },
  ];
  try {
    const response = await request('?q=safety&type=astrology_knowledge');
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).data.results.map((item) => item.slug), ['jyotisha-visible']);
  } finally {
    memoryStore.articles = original;
  }
});

test('Jivan Darshan public search keeps author, review, publication, and access gates', async () => {
  const original = memoryStore.articles;
  const matching = { title: { en: 'safety saint biography test' }, body: { en: 'safety saint biography test' }, moduleType: 'jivan_darshan' };
  memoryStore.articles = [
    { ...matching, slug: 'jivan-visible', status: 'published', author: 'author-1', reviewedBy: 'reviewer-1', accessPolicy: { anyOf: ['public'] } },
    { ...matching, slug: 'jivan-draft', status: 'draft', author: 'author-1', reviewedBy: 'reviewer-1', accessPolicy: { anyOf: ['public'] } },
    { ...matching, slug: 'jivan-unreviewed', status: 'published', author: 'author-1', accessPolicy: { anyOf: ['public'] } },
    { ...matching, slug: 'jivan-premium', status: 'published', author: 'author-1', reviewedBy: 'reviewer-1', accessPolicy: { anyOf: ['premium'] } },
  ];
  try {
    const response = await request('?q=safety&type=jivan_darshan');
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.deepEqual(body.data.results.map((item) => item.slug), ['jivan-visible']);
    assert.equal(body.data.results[0].subtitle, 'Jivan Darshan', 'search labels the saint-content category clearly');
  } finally {
    memoryStore.articles = original;
  }
});

test('suggestions are capped, deduplicated titles from visible matching results only', async () => {
  const original = memoryStore.articles;
  memoryStore.articles = Array.from({ length: 10 }, (_, index) => ({
    slug: `suggestion-${index}`,
    status: 'published', author: 'author-1', reviewedBy: 'reviewer-1', moduleType: 'vedic_knowledge',
    title: { en: index < 2 ? 'Same Visible Title' : `Visible Title ${index}` },
    summary: { en: 'suggestion keyword' }, body: { en: 'suggestion keyword' }, accessPolicy: { anyOf: ['public'] },
  }));
  try {
    const response = await request('?q=suggestion&type=vedic_knowledge');
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.data.suggestions.length, 8);
    assert.equal(body.data.suggestions.filter((item) => item.title.en === 'Same Visible Title').length, 1);
    assert.equal(body.data.suggestions.some((item) => item.title.en === 'Popular Search'), false);
  } finally {
    memoryStore.articles = original;
  }
});

test('unpublished, unreviewed, and restricted results are not searchable for an anonymous reader', async () => {
  const original = memoryStore.articles;
  memoryStore.articles = [
    { slug: 'visible', status: 'published', author: 'a', reviewedBy: 'r', moduleType: 'vedic_knowledge', title: { en: 'safety keyword' }, body: { en: 'safety keyword' }, accessPolicy: { anyOf: ['public'] } },
    { slug: 'draft', status: 'draft', author: 'a', reviewedBy: 'r', moduleType: 'vedic_knowledge', title: { en: 'safety keyword' }, body: { en: 'safety keyword' }, accessPolicy: { anyOf: ['public'] } },
    { slug: 'unreviewed', status: 'published', author: 'a', moduleType: 'vedic_knowledge', title: { en: 'safety keyword' }, body: { en: 'safety keyword' }, accessPolicy: { anyOf: ['public'] } },
    { slug: 'restricted', status: 'published', author: 'a', reviewedBy: 'r', moduleType: 'vedic_knowledge', title: { en: 'safety keyword' }, body: { en: 'safety keyword' }, accessPolicy: { anyOf: ['premium'] } },
  ];
  try {
    const response = await request('?q=safety&type=vedic_knowledge');
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.deepEqual(body.data.results.map((item) => item.slug), ['visible']);
  } finally {
    memoryStore.articles = original;
  }
});

after(async () => {
  const server = await portPromise;
  await new Promise((resolve) => server.close(resolve));
});
