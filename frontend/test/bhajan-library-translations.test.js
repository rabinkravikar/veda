import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { en } from '../src/i18n/locales/en.js';
import { ne } from '../src/i18n/locales/ne.js';
import { hi } from '../src/i18n/locales/hi.js';
import { sa } from '../src/i18n/locales/sa.js';
import { buildBhajanCategoryChoices } from '../src/utils/bhajanCategories.js';
import { buildSacredCategoryChoices, buildWorkspaceScopedSacredCategoryChoices } from '../src/utils/sacredCategories.js';

const bhajanPage = readFileSync(new URL('../src/pages/BhajanLibraryPage.jsx', import.meta.url), 'utf8');

test('Bhajan library public controls have English and Nepali copy', () => {
  const keys = ['eyebrow', 'title', 'subtitle', 'filters', 'searchLabel', 'searchPlaceholder', 'deity', 'deityPlaceholder', 'type', 'allTypes', 'loading', 'loadError', 'emptyTitle', 'emptyBody', 'occasion', 'composer', 'lyrics', 'transliteration', 'meaning', 'tags', 'audio', 'openPdf', 'sourceReferences', 'noSource'];
  for (const key of keys) {
    assert.equal(typeof en.bhajanLibrary[key], 'string', `English ${key} is defined`);
    assert.ok(en.bhajanLibrary[key].trim(), `English ${key} is not empty`);
    assert.equal(typeof ne.bhajanLibrary[key], 'string', `Nepali ${key} is defined`);
    assert.ok(ne.bhajanLibrary[key].trim(), `Nepali ${key} is not empty`);
  }
  assert.notEqual(en.bhajanLibrary.title, ne.bhajanLibrary.title);
});

test('public Bhajan cards render stored nonempty tags with a label in every supported locale', () => {
  assert.ok(bhajanPage.includes('item.tags.filter((tag) => typeof tag === \'string\').map((tag) => tag.trim()).filter(Boolean)'));
  assert.ok(bhajanPage.includes('{tags.length > 0 && <section>'));
  assert.ok(bhajanPage.includes('{tags.map((tag) => <li key={tag}'));

  for (const [language, locale] of Object.entries({ en, ne, hi, sa })) {
    assert.equal(typeof locale.bhajanLibrary.tags, 'string', `${language} tag label is defined`);
    assert.ok(locale.bhajanLibrary.tags.trim(), `${language} tag label is not empty`);
  }
});

test('Bhajan category choices include managed values and preserve legacy labels without duplicates', () => {
  const choices = buildBhajanCategoryChoices([
    { value: 'Maithili Bhajan', label: 'Maithili Bhajan', source: 'taxonomy' },
    { value: 'nepali bhajan', label: 'Duplicate spelling', source: 'taxonomy' },
  ], 'Legacy festival song');
  assert.ok(choices.some((item) => item.value === 'Maithili Bhajan' && item.source === 'taxonomy'));
  assert.ok(choices.some((item) => item.value === 'Nepali Bhajan' && item.source === 'standard'));
  assert.deepEqual(choices.filter((item) => item.source === 'standard').map((item) => item.value), ['Nepali Bhajan', 'Hindi Bhajan', 'Other Bhajan']);
  assert.ok(choices.some((item) => item.value === 'Legacy festival song' && item.legacy === true));
  assert.equal(choices.filter((item) => item.value.toLowerCase() === 'nepali bhajan').length, 1);
});

test('public Bhajan category filter loads managed labels independently of published records', () => {
  const choices = buildBhajanCategoryChoices([{ value: 'Maithili Bhajan', label: 'Maithili Bhajan' }]);
  assert.deepEqual(choices.map((item) => item.value), ['Nepali Bhajan', 'Hindi Bhajan', 'Other Bhajan', 'Maithili Bhajan']);
  assert.ok(bhajanPage.includes('contentService.getBhajanCategories()'));
  assert.ok(bhajanPage.includes('buildBhajanCategoryChoices([...categoryOptions, ...recordCategories])'));
});

test('Sacred category choices merge managed values and preserve an existing legacy value', () => {
  const choices = buildSacredCategoryChoices(['Vedic Mantras'], [{ value: 'Managed Stotra', label: 'Managed Stotra' }], 'Old label');
  assert.ok(choices.some((item) => item.value === 'Managed Stotra'));
  assert.ok(choices.some((item) => item.value === 'Old label' && item.legacy));
});

test('switching Mantra to Puja excludes prior workspace categories while Puja options are still loading', () => {
  const pending = buildWorkspaceScopedSacredCategoryChoices({
    legacyCategories: ['Traditional Puja'],
    managedCategories: [{ value: 'Mantra-only category', label: 'Mantra-only category' }],
    managedWorkspaceId: 'mantras',
    workspaceId: 'puja-procedures',
    existingValue: 'Vedic Mantra legacy label',
    existingWorkspaceId: 'mantras',
  });
  assert.deepEqual(pending.map((item) => item.value), ['Traditional Puja']);

  const loaded = buildWorkspaceScopedSacredCategoryChoices({
    legacyCategories: ['Traditional Puja'],
    managedCategories: [{ value: 'Managed Puja', label: 'Managed Puja' }],
    managedWorkspaceId: 'puja-procedures',
    workspaceId: 'puja-procedures',
    existingValue: 'Legacy Puja label',
    existingWorkspaceId: 'puja-procedures',
  });
  assert.ok(loaded.some((item) => item.value === 'Managed Puja'));
  assert.ok(loaded.some((item) => item.value === 'Legacy Puja label' && item.legacy));
});
