import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const pageSource = await readFile(new URL('../src/pages/NumerologyPage.jsx', import.meta.url), 'utf8');

test('Numerology UI submits and restores the selected method and explains additional results', () => {
  assert.match(pageSource, /value="site_default"/);
  assert.match(pageSource, /value="fixed_chaldean_v1"/);
  assert.match(pageSource, /value="pythagorean_v1"/);
  assert.match(pageSource, /methodId: values\.methodId/);
  assert.match(pageSource, /setValue\('methodId', saved\.input\?\.methodId \|\| 'site_default'\)/);
  assert.match(pageSource, /getNumerologyConventionDisplay\(report\?\.conventions\)/);
  assert.match(pageSource, /conventionDisplay\.letterValues/);
  assert.match(pageSource, /date of birth on or before today/);
  assert.match(pageSource, /Destiny \/ Life Path/);
  assert.match(pageSource, /Soul Urge/);
  assert.match(pageSource, /item\.soulUrge\.qualities/);
  assert.match(pageSource, /Personality/);
  assert.match(pageSource, /item\.personality\.qualities/);
  assert.match(pageSource, /Master numbers/);
  assert.match(pageSource, /Mixed-script letters are rejected/);
});
