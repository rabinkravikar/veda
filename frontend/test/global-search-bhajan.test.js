import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { en } from '../src/i18n/locales/en.js';
import { ne } from '../src/i18n/locales/ne.js';
import { hi } from '../src/i18n/locales/hi.js';
import { sa } from '../src/i18n/locales/sa.js';

const pageSource = await readFile(new URL('../src/pages/GlobalSearchPage.jsx', import.meta.url), 'utf8');

test('global search offers Bhajans and routes results to the Bhajan library in every locale', () => {
  assert.match(pageSource, /\['bhajan', 'bhajans'\]/);
  assert.match(pageSource, /result\.type === 'bhajan'.*'\/bhajans'/);
  assert.match(pageSource, /bhajan: 'bhajans'/);
  for (const locale of [en, ne, hi, sa]) assert.equal(typeof locale.search.bhajans, 'string');
});
