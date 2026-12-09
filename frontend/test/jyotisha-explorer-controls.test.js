import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const explorer = new URL('../src/components/domain/JyotishaInteractiveExplorer.jsx', import.meta.url);

test('interactive explorer exposes touch-sized selectors and direct links to returned chart details', async () => {
  const source = await readFile(explorer, 'utf8');
  assert.match(source, /getExplorerSelectorData\(featureData\)/);
  assert.match(source, /aria-label="Direct selectors for returned Jyotisha data"/);
  assert.match(source, /Returned divisional charts/);
  assert.match(source, />Planet<\/h4>/);
  assert.match(source, /Rashi \/ sign/);
  assert.match(source, /House \/ Bhava/);
  assert.match(source, />Nakshatra<\/h4>/);
  assert.match(source, /min-h-\[44px\]/);
  assert.match(source, /onClick=\{\(\) => openDivisionInExplorer\(chart\.division\)\}/);
  assert.match(source, /setSelection\(getReturnedChartSelection\(chart\)\)/);
  assert.match(source, /onChange=\{\(event\) => openDivisionInExplorer\(event\.target\.value\)\}/);
  assert.match(source, /onClick=\{\(\) => openHouseInExplorer\(house\.house, house\.division\)\}/);
  assert.match(source, /href="#jyotisha-career-evidence"/);
  assert.match(source, /href="#age-indexed-vimshottari"/);
  assert.match(source, /href="#jyotisha-relationship-evidence"/);
});
