import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { buildRobotsTxt, resolvePublicSiteOrigin } from '../src/services/seo-discovery.service.js';
import { memoryStore } from '../src/utils/seedData.js';
import { createArticleSchema } from '../src/validators/content.validator.js';

let server;
let apiRoot;
const originalSiteUrl = env.publicSiteUrl;
let originalArticles = [];

before(async () => {
  env.publicSiteUrl = 'https://veda.example';
  originalArticles = [...memoryStore.articles];
  const port = await new Promise((resolve, reject) => {
    server = app.listen(0, '127.0.0.1', () => resolve(server.address().port));
    server.once('error', reject);
  });
  apiRoot = `http://127.0.0.1:${port}`;
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  memoryStore.articles.splice(0, memoryStore.articles.length, ...originalArticles);
  env.publicSiteUrl = originalSiteUrl;
});

const article = (slug, overrides = {}) => ({
  _id: `seo-${slug}`,
  slug,
  status: 'published',
  author: 'editor-account',
  authorName: 'Veda Dharma Editor',
  reviewedBy: 'reviewer-account',
  publishedAt: '2026-01-15T00:00:00.000Z',
  updatedAt: '2026-01-20T00:00:00.000Z',
  title: { en: `Title for ${slug}` },
  description: { en: 'Public description.' },
  summary: { en: '' },
  body: { en: 'Reviewed article body.' },
  accessPolicy: { anyOf: ['public'] },
  seo: { title: `SEO ${slug}`, description: 'Search description.', keywords: ['veda', 'dharma'], canonicalPath: `/knowledge/${slug}`, indexable: true },
  knowledgeDetails: { practiceClassification: 'scholarly' },
  ...overrides,
});

test('article SEO validator accepts local route paths and rejects unsafe canonical paths', () => {
  const base = { slug: 'canonical-test', title: { en: 'Title' }, body: { en: 'Body' } };
  for (const canonicalPath of ['/knowledge/canonical-test', '/knowledge/nested/path_2', '/']) {
    assert.equal(createArticleSchema.safeParse({ ...base, seo: { canonicalPath } }).success, true, canonicalPath);
  }
  for (const canonicalPath of ['https://attacker.example/page', '//attacker.example/page', '/knowledge/../private', '/%2e%2e/private', '/knowledge\\private', '/knowledge/page?x=1', '/knowledge/page#top', '/knowledge//page']) {
    assert.equal(createArticleSchema.safeParse({ ...base, seo: { canonicalPath } }).success, false, canonicalPath);
  }
});

test('robots and sitemap fail closed without an HTTPS origin and expose only verified public discovery URLs', async () => {
  assert.equal(resolvePublicSiteOrigin('https://veda.example/'), 'https://veda.example');
  assert.equal(resolvePublicSiteOrigin('http://veda.example'), null);
  assert.equal(resolvePublicSiteOrigin('https://veda.example/subpath'), null);
  assert.equal(resolvePublicSiteOrigin('https://user:pass@veda.example'), null);
  assert.equal(buildRobotsTxt(''), 'User-agent: *\nDisallow: /\n');

  memoryStore.articles.splice(0, memoryStore.articles.length,
    article('seo-public-test'),
    article('seo-premium-test', { accessPolicy: { anyOf: ['premium'] } }),
    article('seo-private-test', { seo: { indexable: false } }),
    article('seo-initiation-test', { knowledgeDetails: { practiceClassification: 'initiation_restricted' } }),
    article('seo-unsafe-canonical-test', { seo: { canonicalPath: '/knowledge/../offsite' } }),
    article('seo-draft-test', { status: 'draft' }),
    article('seo-unreviewed-test', { reviewedBy: null }),
    article('seo-scheduled-test', { publishedAt: new Date(Date.now() + 86_400_000).toISOString() }),
  );

  const robotsResponse = await fetch(`${apiRoot}/robots.txt`);
  assert.equal(robotsResponse.status, 200);
  const robots = await robotsResponse.text();
  assert.match(robots, /Sitemap: https:\/\/veda\.example\/sitemap\.xml/);
  assert.match(robots, /Disallow: \/api\//);
  assert.match(robots, /Disallow: \/admin/);

  const sitemapResponse = await fetch(`${apiRoot}/sitemap.xml`);
  assert.equal(sitemapResponse.status, 200);
  assert.match(sitemapResponse.headers.get('content-type'), /application\/xml/);
  const sitemap = await sitemapResponse.text();
  assert.match(sitemap, /https:\/\/veda\.example\//);
  assert.match(sitemap, /<loc>https:\/\/veda\.example\/membership<\/loc>/);
  assert.doesNotMatch(sitemap, /<loc>https:\/\/veda\.example\/religion-news<\/loc>/);
  assert.match(sitemap, /https:\/\/veda\.example\/knowledge\/seo-public-test/);
  assert.match(sitemap, /https:\/\/veda\.example\/articles\/seo-unsafe-canonical-test/);
  for (const slug of ['seo-premium-test', 'seo-private-test', 'seo-initiation-test', 'seo-draft-test', 'seo-unreviewed-test', 'seo-scheduled-test']) {
    assert.doesNotMatch(sitemap, new RegExp(slug), `${slug} must not be discoverable in the public sitemap`);
  }

  const publicArticleResponse = await fetch(`${apiRoot}/api/v1/knowledge/articles/seo-public-test`);
  assert.equal(publicArticleResponse.status, 200);
  const publicArticle = (await publicArticleResponse.json()).data;
  assert.deepEqual(publicArticle.seo, {
    title: 'SEO seo-public-test',
    description: 'Search description.',
    keywords: ['veda', 'dharma'],
    canonicalPath: '/knowledge/seo-public-test',
    indexable: true,
  });
  const unsafeCanonicalArticle = (await (await fetch(`${apiRoot}/api/v1/knowledge/articles/seo-unsafe-canonical-test`)).json()).data;
  assert.equal(unsafeCanonicalArticle.seo.canonicalPath, '');
  assert.equal((await fetch(`${apiRoot}/api/v1/knowledge/articles/seo-premium-test`)).status, 404);

  env.publicSiteUrl = 'http://localhost:5050';
  const disabledRobots = await (await fetch(`${apiRoot}/robots.txt`)).text();
  assert.equal(disabledRobots, 'User-agent: *\nDisallow: /\n');
  const disabledSitemap = await fetch(`${apiRoot}/sitemap.xml`);
  assert.equal(disabledSitemap.status, 503);
});
