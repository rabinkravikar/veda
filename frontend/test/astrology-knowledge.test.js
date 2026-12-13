import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { en } from '../src/i18n/locales/en.js';
import { ne } from '../src/i18n/locales/ne.js';
import { hi } from '../src/i18n/locales/hi.js';
import { sa } from '../src/i18n/locales/sa.js';
import { DEFAULT_NAVIGATION_STRUCTURE, normalizeNavigationStructure } from '../src/utils/navigationStructure.js';

const locales = { en, ne, hi, sa };
const catalogueKeys = [
  'browseLibrary', 'browseDescription', 'searchAriaLabel', 'searchPlaceholder', 'topicFiltersLabel',
  'allTopics', 'typeFilterLabel', 'allTypes', 'recordDetails', 'house', 'pada', 'varga', 'loadingEntries', 'unavailable', 'noPublishedTitle', 'noPublishedText', 'noMatchesTitle',
  'noMatchesText', 'initiationRestricted', 'traditionDependent', 'scholarlyEntry', 'access', 'free', 'paid',
  'sangha', 'individualPurchase', 'restricted', 'knowledgeEntry', 'sources', 'course', 'guidedSession',
  'lesson', 'lessons', 'courseAvailabilityNote', 'openReviewedEntry',
];
const cloneDefaultNavigationStructure = () => Object.fromEntries(
  Object.entries(DEFAULT_NAVIGATION_STRUCTURE)
    .filter(([key]) => key !== 'footerSections')
    .map(([key, ids]) => [key, [...ids]])
);

test('Jyotisha Knowledge public and search labels are localized in all supported UI languages', () => {
  for (const [code, locale] of Object.entries(locales)) {
    assert.ok(locale.nav.astrologyKnowledge, `${code} navigation label is present`);
    assert.ok(locale.search.astrologyKnowledge, `${code} search filter label is present`);
    for (const key of ['eyebrow', 'title', 'subtitle', 'notice']) {
      assert.ok(locale.astrologyKnowledge[key]?.trim(), `${code} ${key} copy is present`);
    }
    for (const key of catalogueKeys) assert.ok(locale.astrologyKnowledge.catalogue[key]?.trim(), `${code} catalogue ${key} copy is present`);
    for (const key of ['general', 'system', 'methodology', 'planet', 'rashi', 'house', 'nakshatra', 'pada', 'divisional_chart', 'yoga', 'dosha', 'other']) assert.ok(locale.astrologyKnowledge.catalogue.types[key]?.trim(), `${code} Jyotisha type ${key} is translated`);
  }
  assert.notEqual(en.astrologyKnowledge.title, ne.astrologyKnowledge.title);
});

test('saved navigation orders gain Jyotisha Knowledge without losing prior item ordering', () => {
  const current = cloneDefaultNavigationStructure();
  current.knowledgeOrder = current.knowledgeOrder.filter((id) => id !== 'jyotisha-knowledge').reverse();
  const expectedCurrent = [...current.knowledgeOrder];
  expectedCurrent.splice(expectedCurrent.indexOf('vedic-knowledge') + 1, 0, 'jyotisha-knowledge');
  assert.deepEqual(normalizeNavigationStructure(current).knowledgeOrder, expectedCurrent);

  const older = cloneDefaultNavigationStructure();
  older.knowledgeOrder = older.knowledgeOrder.filter((id) => !['bhajans', 'jyotisha-knowledge'].includes(id)).reverse();
  const expectedOlder = [...older.knowledgeOrder];
  expectedOlder.splice(expectedOlder.indexOf('vedic-knowledge') + 1, 0, 'jyotisha-knowledge');
  expectedOlder.splice(expectedOlder.indexOf('mantras') + 1, 0, 'bhajans');
  assert.deepEqual(normalizeNavigationStructure(older).knowledgeOrder, expectedOlder);
});

test('Jyotisha Knowledge uses the editorial Article module and a direct public route', () => {
  const page = readFileSync(new URL('../src/pages/JyotishaKnowledgePage.jsx', import.meta.url), 'utf8');
  const router = readFileSync(new URL('../src/routes/AppRouter.jsx', import.meta.url), 'utf8');
  const navbar = readFileSync(new URL('../src/components/common/Navbar.jsx', import.meta.url), 'utf8');
  const catalogue = readFileSync(new URL('../src/pages/KnowledgeModulePage.jsx', import.meta.url), 'utf8');
  const adminPanel = readFileSync(new URL('../src/pages/dashboards/AdminContentPanel.jsx', import.meta.url), 'utf8');
  assert.match(page, /moduleType="astrology_knowledge"/);
  assert.match(page, /topics=\{\[\]\}/);
  assert.match(page, /astrologyKnowledge\.catalogue\.\$\{key\}/);
  assert.match(page, /KnowledgeModulePage/);
  assert.match(catalogue, /const availableTopics = useMemo/);
  assert.match(catalogue, /typeOptions\.map/);
  assert.match(catalogue, /jyotishaType: selectedType/);
  assert.match(adminPanel, /const JYOTISHA_TYPE_OPTIONS/);
  assert.match(adminPanel, /\['rashi', 'Rashi \/ sign'\]/);
  assert.match(adminPanel, /\['planet', 'rashi', 'nakshatra', 'pada', 'yoga', 'dosha', 'other'\]/);
  assert.match(adminPanel, /draft\.moduleType === 'astrology_knowledge'/);
  assert.match(adminPanel, /jyotishaDetails/);
  assert.match(router, /path="\/jyotisha-knowledge"/);
  assert.match(navbar, /id: 'jyotisha-knowledge', to: '\/jyotisha-knowledge'/);
  assert.ok(adminPanel.includes("const NEWS_LANES = [['religious_news', 'Religious News'], ['astrology_news', 'Astrology News']];"));
  assert.ok(adminPanel.includes("if (laneFilter === 'astrology') params.set('scope', 'astrology');"), 'the focused Astrology view uses an explicit combined server scope');
  assert.ok(adminPanel.includes("pageSize: String(articlePageSize)"), 'the list sends its current page size to the server');
  assert.ok(adminPanel.includes("const pagination = response.meta?.pagination"), 'the list consumes server pagination metadata');
  assert.ok(!adminPanel.includes('filterSortPaginateContent'), 'articles are no longer searched and paginated only in the browser');
  assert.ok(adminPanel.includes("const canCreateWebsitePages = role === 'super_admin';"), 'Website Page creation remains Super Admin-only');
  assert.ok(adminPanel.includes("const moduleOptions = canManageGeneralArticles\n    ? ['blog', 'vedic_knowledge', 'astrology_knowledge', 'tantra_agama', 'yoga_meditation', 'jivan_darshan', ...(canCreateWebsitePages ? ['website_page'] : [])]\n    : [...(manageableNewsLanes.length ? ['blog'] : []), ...(canManageAstrologyKnowledge ? ['astrology_knowledge'] : [])];"), 'non-general editors retain only their assigned news lanes or Astrology Knowledge module');
  assert.ok(adminPanel.includes('{ newsLane: draft.newsLane || null }'));
});
