import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { en } from '../src/i18n/locales/en.js';
import { ne } from '../src/i18n/locales/ne.js';
import { hi } from '../src/i18n/locales/hi.js';
import { sa } from '../src/i18n/locales/sa.js';

const locales = { en, ne, hi, sa };
const router = readFileSync(new URL('../src/routes/AppRouter.jsx', import.meta.url), 'utf8');
const articlesPage = readFileSync(new URL('../src/pages/ArticlesPage.jsx', import.meta.url), 'utf8');
const articleDetail = readFileSync(new URL('../src/pages/ArticleDetailPage.jsx', import.meta.url), 'utf8');
const globalSearch = readFileSync(new URL('../src/pages/GlobalSearchPage.jsx', import.meta.url), 'utf8');
const navbar = readFileSync(new URL('../src/components/common/Navbar.jsx', import.meta.url), 'utf8');
const footer = readFileSync(new URL('../src/components/common/Footer.jsx', import.meta.url), 'utf8');

const getPath = (dictionary, path) => path.split('.').reduce((value, key) => value?.[key], dictionary);

test('Religion News and Astrology News have distinct public routes and lane-specific article requests', () => {
  assert.match(router, /path="\/religion-news" element={<ArticlesPage newsLane="religious_news" \/>}/);
  assert.match(router, /path="\/astrology-news" element={<ArticlesPage newsLane="astrology_news" \/>}/);
  assert.match(router, /path="\/jyotisha-knowledge" element={<JyotishaKnowledgePage \/>}/);
  assert.match(articlesPage, /newsLane \? \{ newsLane \} : filter === 'all' \? \{\} : \{ moduleType: filter \}/);
  assert.match(articlesPage, /!newsLane && <div/);
  assert.match(articlesPage, /articlesPage\.\$\{lanePageKey\}/);
  assert.match(articleDetail, /article\.newsLane === 'religious_news'/);
  assert.match(articleDetail, /article\.newsLane === 'astrology_news'/);
  assert.match(articlesPage, /art\.publicationDate/);
  assert.match(articleDetail, /article\.publicationDate/);
  assert.match(articlesPage, /art\.description/);
  assert.match(articleDetail, /article\.description/);
  assert.doesNotMatch(articleDetail, /article\.notes/);
  assert.match(articleDetail, /to=\{articleListPath\}/);
});

test('both News lanes are reachable from navigation and independently filterable in global search', () => {
  for (const [path, label] of [
    ['/religion-news', 'religionNews'],
    ['/astrology-news', 'astrologyNews'],
  ]) {
    assert.ok(navbar.includes(`to: '${path}'`));
    assert.ok(footer.includes(`to="${path}"`));
    assert.ok(navbar.includes(`t('nav.${label}')`));
    assert.ok(footer.includes(`t('nav.${label}')`));
  }
  assert.match(globalSearch, /\['religious_news', 'religionNews'\]/);
  assert.match(globalSearch, /\['astrology_news', 'astrologyNews'\]/);
  assert.match(globalSearch, /result\.category === 'religious_news'/);
  assert.match(globalSearch, /result\.category === 'astrology_news'/);
});

test('News page, navigation, and search copy are localized in all four supported languages', () => {
  const requiredPaths = [
    'nav.religionNews', 'nav.astrologyNews',
    'search.religionNews', 'search.astrologyNews',
    'articlesPage.general.title', 'articlesPage.general.subtitle', 'articlesPage.general.empty',
    'articlesPage.religionNews.eyebrow', 'articlesPage.religionNews.title',
    'articlesPage.religionNews.subtitle', 'articlesPage.religionNews.empty',
    'articlesPage.astrologyNews.eyebrow', 'articlesPage.astrologyNews.title',
    'articlesPage.astrologyNews.subtitle', 'articlesPage.astrologyNews.empty',
    'articlesPage.loading', 'articlesPage.loadError', 'articlesPage.retry',
    'articlesPage.minutesRead', 'articlesPage.adminReviewed', 'articlesPage.readArticle',
    'articlesPage.backToArticles', 'articlesPage.backToReligionNews', 'articlesPage.backToAstrologyNews',
  ];
  for (const [language, dictionary] of Object.entries(locales)) {
    for (const path of requiredPaths) {
      const value = getPath(dictionary, path);
      assert.equal(typeof value, 'string', `${language}.${path} must be a string`);
      assert.ok(value.trim(), `${language}.${path} must not be empty`);
    }
  }
  for (const language of ['ne', 'hi', 'sa']) {
    assert.notEqual(locales[language].nav.religionNews, en.nav.religionNews);
    assert.notEqual(locales[language].nav.astrologyNews, en.nav.astrologyNews);
    assert.notEqual(locales[language].articlesPage.religionNews.title, en.articlesPage.religionNews.title);
    assert.notEqual(locales[language].articlesPage.astrologyNews.title, en.articlesPage.astrologyNews.title);
  }
});
