import assert from 'node:assert/strict';
import { test } from 'node:test';
import { en } from '../src/i18n/locales/en.js';
import { ne } from '../src/i18n/locales/ne.js';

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
