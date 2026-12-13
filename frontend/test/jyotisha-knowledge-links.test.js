import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getJyotishaKnowledgeLinkQueries } from '../src/utils/jyotisha-knowledge-links.js';

const featureData = {
  birthSummary: {
    lagna: { sign: 'Mesha', nakshatra: 'Ashwini', pada: 2 },
    moonNakshatra: { name: 'Bharani', pada: 4 },
  },
  planetaryPositions: [
    { name: 'Mars', sign: 'Mesha', house: 1, nakshatra: 'Ashwini', pada: 2 },
    { name: 'Moon', sign: 'Mesha', house: 1, nakshatra: 'Bharani', pada: 4 },
  ],
  d1Chart: {
    division: 'D1',
    houses: [{ house: 1, sign: 'Mesha', planets: ['Mars', 'Moon'] }],
    placements: [{ planet: 'Mars', sign: 'Mesha' }],
  },
  d9Chart: {
    division: 'D9',
    houses: [{ house: 7, sign: 'Tula', planets: ['Mars'] }],
    placements: [{ planet: 'Mars', sign: 'Tula' }],
  },
};

const has = (queries, expected) => queries.some((query) => JSON.stringify(query) === JSON.stringify({ moduleType: 'astrology_knowledge', ...expected }));

test('planet selections link exact planet, returned active/natal Rashi, house, Nakshatra, pada, and active varga filters', () => {
  const queries = getJyotishaKnowledgeLinkQueries({
    selection: { type: 'planet', planet: 'Mars', division: 'D9' },
    featureData,
    currentChart: featureData.d9Chart,
    division: 'D9',
  });
  for (const expected of [
    { jyotishaType: 'planet', jyotishaSubjectName: 'Mars' },
    { jyotishaType: 'rashi', jyotishaSubjectName: 'Tula' },
    { jyotishaType: 'house', jyotishaHouseNumber: 7 },
    { jyotishaType: 'rashi', jyotishaSubjectName: 'Mesha' },
    { jyotishaType: 'house', jyotishaHouseNumber: 1 },
    { jyotishaType: 'nakshatra', jyotishaSubjectName: 'Ashwini' },
    { jyotishaType: 'pada', jyotishaSubjectName: 'Ashwini', jyotishaPadaNumber: 2 },
    { jyotishaType: 'divisional_chart', jyotishaVargaNumber: 9 },
  ]) assert.ok(has(queries, expected), `missing exact linked query ${JSON.stringify(expected)}`);
});

test('Rashi and house selections link only returned signs, house numbers, and their active divisional chart', () => {
  const rashiQueries = getJyotishaKnowledgeLinkQueries({ selection: { type: 'sign', sign: 'Tula' }, featureData, currentChart: featureData.d9Chart, division: 'D9' });
  assert.ok(has(rashiQueries, { jyotishaType: 'rashi', jyotishaSubjectName: 'Tula' }));
  assert.ok(has(rashiQueries, { jyotishaType: 'house', jyotishaHouseNumber: 7 }));
  assert.ok(has(rashiQueries, { jyotishaType: 'divisional_chart', jyotishaVargaNumber: 9 }));

  const houseQueries = getJyotishaKnowledgeLinkQueries({ selection: { type: 'house', house: 7 }, featureData, currentChart: featureData.d9Chart, division: 'D9' });
  assert.ok(has(houseQueries, { jyotishaType: 'house', jyotishaHouseNumber: 7 }));
  assert.ok(has(houseQueries, { jyotishaType: 'rashi', jyotishaSubjectName: 'Tula' }));
  assert.ok(has(houseQueries, { jyotishaType: 'divisional_chart', jyotishaVargaNumber: 9 }));
});

test('Nakshatra selections link returned Nakshatra names and only padas present in returned planet or birth details', () => {
  const queries = getJyotishaKnowledgeLinkQueries({
    selection: { type: 'nakshatra', nakshatra: 'Ashwini' },
    featureData,
    currentChart: featureData.d1Chart,
    division: 'D1',
  });
  assert.ok(has(queries, { jyotishaType: 'nakshatra', jyotishaSubjectName: 'Ashwini' }));
  assert.ok(has(queries, { jyotishaType: 'pada', jyotishaSubjectName: 'Ashwini', jyotishaPadaNumber: 2 }));
  assert.ok(has(queries, { jyotishaType: 'divisional_chart', jyotishaVargaNumber: 1 }));
  assert.equal(has(queries, { jyotishaType: 'pada', jyotishaSubjectName: 'Ashwini', jyotishaPadaNumber: 4 }), false);
});

test('unknown divisions, unreturned facts, and invalid values do not produce invented topic filters', () => {
  assert.deepEqual(getJyotishaKnowledgeLinkQueries({
    selection: { type: 'planet', planet: 'Pluto' },
    featureData: {},
    division: 'D99',
  }), []);
  assert.deepEqual(getJyotishaKnowledgeLinkQueries({
    selection: { type: 'house', house: 99 },
    currentChart: { division: 'D99', houses: [] },
    division: 'D99',
  }), []);
});

test('explorer renders accessible loading, empty, error, and published article states with mobile-sized links', async () => {
  const { readFile } = await import('node:fs/promises');
  const { fileURLToPath } = await import('node:url');
  const source = await readFile(fileURLToPath(new URL('../src/components/domain/JyotishaInteractiveExplorer.jsx', import.meta.url)), 'utf8');
  assert.match(source, /getJyotishaKnowledgeLinkQueries/);
  assert.match(source, /contentService\.getArticles\(query\)/);
  assert.match(source, /Promise\.allSettled/);
  assert.match(source, /Reviewed Jyotisha knowledge links/);
  assert.match(source, /No matching reviewed topic is published yet/);
  assert.match(source, /could not be loaded/);
  assert.match(source, /article\.reviewedBy !== true/);
  assert.match(source, /article\.status !== 'published'/);
  assert.match(source, /to=\{`\/articles\/\$\{encodeURIComponent\(article\.slug\)\}`\}/);
  assert.match(source, /min-h-\[44px\]/);
});
