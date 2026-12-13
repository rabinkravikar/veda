import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSeoMetadata, getStaticPageSeo, normalizePublicSiteOrigin, PUBLIC_PAGE_SEO } from './seo.js';

test('public site origin accepts only HTTPS origins without credentials, path, query, or fragment', () => {
  assert.equal(normalizePublicSiteOrigin('https://veda.example/'), 'https://veda.example');
  assert.equal(normalizePublicSiteOrigin('https://veda.example:8443'), 'https://veda.example:8443');
  for (const value of ['', null, 'http://veda.example', 'https://user:pass@veda.example', 'https://veda.example/path', 'https://veda.example/?x=1', 'https://veda.example/#section', 'not a URL']) {
    assert.equal(normalizePublicSiteOrigin(value), null, String(value));
  }
});

test('SEO metadata normalizes text, keywords, language, and same-site canonical links', () => {
  const metadata = buildSeoMetadata({
    title: '  <b>Verified article</b>  ',
    description: 'Summary\nwith details',
    keywords: ['veda', 'veda', '<i>dharma</i>', ' '.repeat(5)],
    pathname: '/articles/example',
    canonicalPath: '/knowledge/example',
    siteOrigin: 'https://veda.example/',
    indexable: true,
    language: 'ne',
    article: { publicationDate: '2026-01-15', authorName: 'Reviewed Author' },
  });
  assert.equal(metadata.title, 'Verified article');
  assert.equal(metadata.description, 'Summary with details');
  assert.deepEqual(metadata.keywords, ['veda', 'dharma']);
  assert.equal(metadata.language, 'ne');
  assert.equal(metadata.robots, 'index,follow');
  assert.equal(metadata.canonicalUrl, 'https://veda.example/knowledge/example');
  assert.equal(metadata.structuredData['@type'], 'Article');
  assert.equal(metadata.structuredData.datePublished, '2026-01-15T00:00:00Z');
  assert.equal(metadata.structuredData.author.name, 'Reviewed Author');
});

test('invalid or absent origin, noindex content, and unsafe canonical paths never create indexable metadata', () => {
  for (const options of [
    { siteOrigin: undefined, indexable: true, pathname: '/' },
    { siteOrigin: 'http://veda.example', indexable: true, pathname: '/' },
    { siteOrigin: 'https://veda.example', indexable: false, pathname: '/private' },
    { siteOrigin: 'https://veda.example', indexable: true, canonicalPath: '//attacker.example/path', pathname: '/safe' },
    { siteOrigin: 'https://veda.example', indexable: true, canonicalPath: '/knowledge/%2e%2e/private', pathname: '/safe' },
    { siteOrigin: 'https://veda.example', indexable: true, canonicalPath: '/knowledge/page?x=1', pathname: '/safe' },
  ]) {
    const metadata = buildSeoMetadata({ title: 'Private or unsafe', ...options });
    assert.equal(metadata.robots, 'noindex,nofollow');
    assert.equal(metadata.canonicalUrl, null);
    assert.equal(metadata.structuredData, null);
  }
  assert.equal(getStaticPageSeo('/unknown', 'xx').language, 'en');
  assert.equal(getStaticPageSeo('/unknown', 'en').robots, 'noindex,nofollow');
  const membership = buildSeoMetadata({ ...PUBLIC_PAGE_SEO['/membership'], pathname: '/membership', siteOrigin: 'https://veda.example', indexable: true });
  assert.equal(membership.robots, 'index,follow');
  const religionNewsAlias = buildSeoMetadata({ ...PUBLIC_PAGE_SEO['/religion-news'], pathname: '/religion-news', siteOrigin: 'https://veda.example', indexable: true });
  assert.equal(religionNewsAlias.canonicalUrl, 'https://veda.example/dharmik-news');
});
