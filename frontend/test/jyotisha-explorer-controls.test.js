import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const explorer = new URL('../src/components/domain/JyotishaInteractiveExplorer.jsx', import.meta.url);
const astrologyPage = new URL('../src/pages/AstrologyPage.jsx', import.meta.url);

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

test('interactive explorer validates the complete transit snapshot before rendering or linking positions', async () => {
  const source = await readFile(explorer, 'utf8');
  assert.match(source, /buildValidatedCurrentTransitSnapshot\(featureData\?\.currentTransits, \{ includeMotion: true \}\)/);
  assert.match(source, /const transitTimestamp = details\.transit \?/);
  assert.match(source, /failed validation/);
  assert.doesNotMatch(source, /const transit = featureData\?\.currentTransits;/);
});

test('report Dasha section links to the full timeline only when the validated timeline and explorer are available', async () => {
  const source = await readFile(astrologyPage, 'utf8');
  assert.match(source, /report\.vimshottariDasha\.ageIndexedTimelineAvailable && showDashaTimelineLink/);
  assert.match(source, /href="#age-indexed-vimshottari"/);
  assert.match(source, /showDashaTimelineLink=\{shouldShowJyotishaReportView\(savedReport, settings\?\.publicVisibility\?\.interactiveExplorer !== false\)\}/);
});
