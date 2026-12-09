import assert from 'node:assert/strict';
import { test } from 'node:test';
import { en } from '../src/i18n/locales/en.js';
import { ne } from '../src/i18n/locales/ne.js';
import { buildBhajanCategoryChoices } from '../src/utils/bhajanCategories.js';
import { buildSacredCategoryChoices, buildWorkspaceScopedSacredCategoryChoices } from '../src/utils/sacredCategories.js';

test('Bhajan library public controls have English and Nepali copy', () => {
  const keys = ['eyebrow', 'title', 'subtitle', 'filters', 'searchLabel', 'searchPlaceholder', 'deity', 'deityPlaceholder', 'type', 'allTypes', 'loading', 'loadError', 'emptyTitle', 'emptyBody', 'occasion', 'composer', 'lyrics', 'transliteration', 'meaning', 'audio', 'openPdf', 'sourceReferences', 'noSource'];
  for (const key of keys) {
    assert.equal(typeof en.bhajanLibrary[key], 'string', `English ${key} is defined`);
    assert.ok(en.bhajanLibrary[key].trim(), `English ${key} is not empty`);
    assert.equal(typeof ne.bhajanLibrary[key], 'string', `Nepali ${key} is defined`);
    assert.ok(ne.bhajanLibrary[key].trim(), `Nepali ${key} is not empty`);
  }
  assert.notEqual(en.bhajanLibrary.title, ne.bhajanLibrary.title);
});

test('Bhajan category choices include managed values and preserve legacy labels without duplicates', () => {
  const choices = buildBhajanCategoryChoices([
    { value: 'Maithili Bhajan', label: 'Maithili Bhajan', source: 'taxonomy' },
    { value: 'nepali bhajan', label: 'Duplicate spelling', source: 'taxonomy' },
  ], 'Legacy festival song');
  assert.ok(choices.some((item) => item.value === 'Maithili Bhajan' && item.source === 'taxonomy'));
  assert.ok(choices.some((item) => item.value === 'Nepali Bhajan' && item.source === 'standard'));
  assert.ok(choices.some((item) => item.value === 'Legacy festival song' && item.legacy === true));
  assert.equal(choices.filter((item) => item.value.toLowerCase() === 'nepali bhajan').length, 1);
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
