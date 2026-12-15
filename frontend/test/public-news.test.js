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
const adminFooter = readFileSync(new URL('../src/pages/dashboards/AdminNavigationConfigPanel.jsx', import.meta.url), 'utf8');

const getPath = (dictionary, path) => path.split('.').reduce((value, key) => value?.[key], dictionary);

test('Religion News and Astrology News have distinct public routes and lane-specific article requests', () => {
  assert.match(router, /path="\/dharmik-news" element={<ArticlesPage newsLane="religious_news" \/>}/);
  assert.match(router, /path="\/religion-news" element={<ArticlesPage newsLane="religious_news" \/>}/, 'the previous Religious News route remains available');
  assert.match(router, /path="\/jivan-darshan" element={<ArticlesPage moduleType="jivan_darshan" \/>}/);
  assert.match(router, /path="\/astrology-news" element={<ArticlesPage newsLane="astrology_news" \/>}/);
  assert.match(router, /path="\/jyotisha-knowledge" element={<JyotishaKnowledgePage \/>}/);
  assert.match(articlesPage, /newsLane \? \{ newsLane \} : moduleType \? \{ moduleType \} : filter === 'all' \? \{\} : \{ moduleType: filter \}/);
  assert.match(articlesPage, /art\.moduleType === 'jivan_darshan'/);
  assert.match(articlesPage, /!newsLane && !moduleType && <div/);
  assert.match(articlesPage, /articlesPage\.\$\{dedicatedPageKey\}/);
  assert.match(articleDetail, /article\.newsLane === 'religious_news'/);
  assert.match(articleDetail, /article\.newsLane === 'astrology_news'/);
  assert.match(articleDetail, /article\.moduleType === 'jivan_darshan'/);
  assert.match(articleDetail, /isJivanDarshan \? '\/jivan-darshan'/);
  assert.match(articlesPage, /art\.publicationDate/);
  assert.match(articleDetail, /article\.publicationDate/);
  assert.match(articlesPage, /art\.description/);
  assert.match(articlesPage, /ProtectedMedia as="img"/);
  assert.match(articlesPage, /safeMediaReference/);
  assert.match(articlesPage, /profile\.displayName/);
  assert.match(articlesPage, /profile\.tradition/);
  assert.match(articlesPage, /profile\.lineage/);
  assert.match(articlesPage, /profile\?\.birth\?\.date/);
  assert.match(articleDetail, /article\.description/);
  assert.match(articleDetail, /function JivanDarshanProfile/);
  assert.match(articleDetail, /event\.sourceReferences\.map\(safeReferenceLink\)/);
  assert.match(articleDetail, /!websitePage && !isInitiationRestricted && isJivanDarshan/);
  assert.doesNotMatch(articleDetail, /article\.notes/);
  assert.match(globalSearch, /l\(result\.subtitle\)/);
  assert.match(articleDetail, /to=\{articleListPath\}/);
});

test('both News lanes are reachable from navigation and independently filterable in global search', () => {
  for (const [path, label] of [
    ['/dharmik-news', 'religionNews'],
    ['/astrology-news', 'astrologyNews'],
    ['/jivan-darshan', 'jivanDarshan'],
  ]) {
    assert.ok(navbar.includes(`to: '${path}'`));
    assert.ok(footer.includes(`to: '${path}'`));
    assert.ok(navbar.includes(`t('nav.${label}')`));
    assert.ok(footer.includes(`key: 'nav.${label}'`));
  }
  assert.match(globalSearch, /\['religious_news', 'religionNews'\]/);
  assert.match(globalSearch, /\['astrology_news', 'astrologyNews'\]/);
  assert.match(globalSearch, /\['jivan_darshan', 'jivanDarshan'\]/);
  assert.match(globalSearch, /result\.category === 'jivan_darshan'/);
  assert.match(globalSearch, /result\.category === 'religious_news'/);
  assert.match(globalSearch, /result\.category === 'astrology_news'/);
});

test('News and Jivan Darshan page, navigation, and search copy are localized in all four supported languages', () => {
  const requiredPaths = [
    'nav.religionNews', 'nav.astrologyNews', 'nav.jivanDarshan',
    'search.religionNews', 'search.astrologyNews', 'search.jivanDarshan', 'search.subtitle',
    'articlesPage.general.title', 'articlesPage.general.subtitle', 'articlesPage.general.empty',
    'articlesPage.religionNews.eyebrow', 'articlesPage.religionNews.title',
    'articlesPage.religionNews.subtitle', 'articlesPage.religionNews.empty',
    'articlesPage.astrologyNews.eyebrow', 'articlesPage.astrologyNews.title',
    'articlesPage.astrologyNews.subtitle', 'articlesPage.astrologyNews.empty',
    'articlesPage.jivanDarshan.eyebrow', 'articlesPage.jivanDarshan.title',
    'articlesPage.jivanDarshan.subtitle', 'articlesPage.jivanDarshan.empty',
    'articlesPage.loading', 'articlesPage.loadError', 'articlesPage.retry',
    'articlesPage.minutesRead', 'articlesPage.adminReviewed', 'articlesPage.readArticle',
    'articlesPage.backToArticles', 'articlesPage.backToReligionNews', 'articlesPage.backToAstrologyNews', 'articlesPage.backToJivanDarshan',
    'articlesPage.detail.saintProfile', 'articlesPage.detail.saintName', 'articlesPage.detail.alternateNames',
    'articlesPage.detail.biography', 'articlesPage.detail.tradition', 'articlesPage.detail.lineage',
    'articlesPage.detail.lifespan', 'articlesPage.detail.birth', 'articlesPage.detail.death',
    'articlesPage.detail.dateOrPeriod', 'articlesPage.detail.place', 'articlesPage.detail.claimSources',
    'articlesPage.detail.profileSources',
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
    assert.notEqual(locales[language].nav.jivanDarshan, en.nav.jivanDarshan);
    assert.notEqual(locales[language].articlesPage.jivanDarshan.title, en.articlesPage.jivanDarshan.title);
  }
});


test('Admin Console footer section edits use allowlisted links and are rendered from the public configuration', () => {
  assert.match(adminFooter, /updateFooterSections/);
  assert.match(adminFooter, /const availableLinks = \[\.\.\.FOOTER_NAVIGATION_IDS, \.\.\.websitePages\.map\(\(page\) => page\.id\)\]/);
  assert.match(adminFooter, /websitePages\.some\(\(page\) => page\.id === id\)/);
  assert.match(adminFooter, /apiClient\.patch\('\/admin\/navigation\/config', \{ structure \}\)/);
  assert.match(footer, /\(navigation\.footerSections \|\| \[\]\)\.map/);
  assert.match(footer, /section\.title\?\.\[language\]/);
  assert.match(footer, /const item = FOOTER_LINKS\[id\]/);
  assert.match(footer, /'jivan-darshan': \{ to: '\/jivan-darshan', key: 'nav\.jivanDarshan' \}/);
});
