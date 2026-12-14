import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { YOGINI_NAKSHATRA_NAMES } from '../../shared/yogini-dasha.js';
import { buildJyotishaQueryReference } from '../src/utils/jyotisha-query-narratives.js';
import { RASHI_NAMES } from '../src/utils/jyotisha-transit-snapshot.js';

const lords = ['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter'];
const vimshottariOrder = ['Ketu', 'Venus', 'Sun', 'Moon', 'Mars', 'Rahu', 'Jupiter', 'Saturn', 'Mercury'];
const planets = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
const access = { premiumPredictionsAvailable: true };
const returnedChart = (division = 'D1') => ({
  division,
  ascendantSignIndex: 0,
  ascendantSign: RASHI_NAMES[0],
  houses: RASHI_NAMES.map((sign, index) => ({ house: index + 1, sign, signIndex: index, isLagna: index === 0, planets: planets[index] ? [planets[index]] : [] })),
});
const fixture = () => ({
  d1Chart: returnedChart(),
  planetaryPositions: [
    { name: 'Sun', sign: 'Mesha', signLord: 'Mars', nakshatra: 'Ashwini', nakshatraLord: 'Ketu' },
    { name: 'Moon', sign: 'Vrishabha', signLord: 'Venus', nakshatra: 'Bharani', nakshatraLord: 'Venus' },
  ],
  birthSummary: { moonNakshatra: { name: 'Bharani' }, lagna: { sign: 'Mesha', nakshatra: 'Ashwini' } },
});

test('premium references fail closed when access, data, or selection is missing', () => {
  const data = fixture();
  const selection = { type: 'planet', planet: 'Sun' };
  assert.equal(buildJyotishaQueryReference(data, selection), null);
  assert.equal(buildJyotishaQueryReference(data, selection, { premiumPredictionsAvailable: false }), null);
  assert.equal(buildJyotishaQueryReference(data, selection, { premiumPredictionsAvailable: 'true' }), null);
  assert.equal(buildJyotishaQueryReference(null, selection, access), null);
  assert.equal(buildJyotishaQueryReference(data, null, access), null);
  assert.equal(buildJyotishaQueryReference(data, { type: 'house', house: 1 }, access), null);
});

test('planet references use only a returned graha and provide bilingual generic source wording', () => {
  const reference = buildJyotishaQueryReference(fixture(), { type: 'planet', planet: 'Sun' }, access);
  assert.equal(reference.type, 'planet');
  assert.match(reference.summary.en, /soul.*Sun/);
  assert.match(reference.summary.ne, /आत्मा/);
  assert.match(reference.summary.en, /not an individual trait or outcome/);
  assert.equal(reference.sources[0].url, 'https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-3');
  assert.equal(buildJyotishaQueryReference(fixture(), { type: 'planet', planet: 'Pluto' }, access), null);
  assert.equal(buildJyotishaQueryReference({ planetaryPositions: [{ name: 'Mars' }] }, { type: 'planet', planet: 'Mars' }, access), null,
    'a raw position name without a validated chart cell cannot ground chart-linked evidence');
  assert.equal(buildJyotishaQueryReference({
    planetaryPositions: [{ name: 'Mars' }],
    d1Chart: { division: 'D1', houses: [{ house: 1, sign: 'Mesha', signIndex: 0, planets: ['Mars'] }] },
  }, { type: 'planet', planet: 'Mars' }, access), null,
  'an incomplete chart cannot ground the reference through its raw position list');
  assert.equal(buildJyotishaQueryReference({ d1Chart: { division: 'D1', houses: [] } }, { type: 'planet', planet: 'Mars' }, access), null);
});

test('planet references also require a complete validated transit snapshot when no chart position is returned', () => {
  const planets = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
  const positions = planets.map((name, index) => {
    const longitude = index * 37.125;
    const signIndex = Math.floor(longitude / 30);
    return { name, longitude, signIndex, sign: RASHI_NAMES[signIndex], degreeInSign: longitude - signIndex * 30 };
  });
  const data = { currentTransits: { calculatedAt: '2026-12-08T00:00:00.000Z', positions } };
  assert.equal(buildJyotishaQueryReference(data, { type: 'planet', planet: 'Rahu' }, access)?.subject, 'Rahu');
  const partial = structuredClone(data);
  partial.currentTransits.positions.pop();
  assert.equal(buildJyotishaQueryReference(partial, { type: 'planet', planet: 'Rahu' }, access), null);
});

test('Rashi reference is limited to a returned canonical sign, source-backed ruler and modality', () => {
  const data = fixture();
  for (const [index, sign] of RASHI_NAMES.entries()) {
    const reference = buildJyotishaQueryReference(data, { type: 'sign', sign, division: 'D1' }, access);
    assert.equal(reference?.subject, sign);
    assert.ok(reference.summary.en.includes(lords[index]));
    assert.ok(reference.summary.en.includes(['movable', 'fixed', 'dual'][index % 3]));
  }
  assert.equal(buildJyotishaQueryReference(data, { type: 'sign', sign: 'Aries', division: 'D1' }, access), null);
  assert.equal(buildJyotishaQueryReference(data, { type: 'sign', sign: 'Mesha', division: 'D9' }, access), null);
  assert.equal(buildJyotishaQueryReference({ planetaryPositions: fixture().planetaryPositions }, { type: 'sign', sign: 'Mesha' }, access), null);
});

test('Rashi reference fails closed on contradictory returned sign index or lord', () => {
  const wrongIndex = fixture();
  wrongIndex.d1Chart.houses[0].signIndex = 5;
  assert.equal(buildJyotishaQueryReference(wrongIndex, { type: 'sign', sign: 'Mesha', division: 'D1' }, access), null);

  const wrongLord = fixture();
  wrongLord.planetaryPositions[0].signLord = 'Saturn';
  assert.equal(buildJyotishaQueryReference(wrongLord, { type: 'sign', sign: 'Mesha', division: 'D1' }, access), null);
});

test('Rashi query references require a fully validated chart in the selected division', () => {
  const data = fixture();
  data.d1Chart = { division: 'D1', houses: [{ house: 1, sign: 'Mesha', signIndex: 0, planets: [] }] };
  data.d9Chart = returnedChart('D9');

  assert.equal(buildJyotishaQueryReference(data, { type: 'sign', sign: 'Mesha', division: 'D1' }, access), null,
    'an incomplete D1 candidate cannot supply a premium sign reference');
  assert.equal(buildJyotishaQueryReference(data, { type: 'sign', sign: 'Mesha', division: 'D9' }, access)?.subject, 'Mesha',
    'the same sign may be referenced when the selected D9 is valid and returned');
});

test('Nakshatra references map all returned stars to the BPHS Vimshottari lord sequence', () => {
  for (const [index, nakshatra] of YOGINI_NAKSHATRA_NAMES.entries()) {
    const data = { birthSummary: { moonNakshatra: { name: nakshatra } } };
    const reference = buildJyotishaQueryReference(data, { type: 'nakshatra', nakshatra }, access);
    const lord = vimshottariOrder[index % vimshottariOrder.length];
    assert.equal(reference?.lord, lord, `${nakshatra} maps to ${lord}`);
    assert.match(reference.summary.en, new RegExp(`${lord}.*${nakshatra}`));
    assert.match(reference.summary.ne, /विम्शोत्तरी स्वामी/);
  }
});

test('Nakshatra reference rejects unreturned, unknown, or inconsistent lord inputs', () => {
  const data = fixture();
  assert.equal(buildJyotishaQueryReference(data, { type: 'nakshatra', nakshatra: 'Ashwini' }, access)?.lord, 'Ketu');
  assert.equal(buildJyotishaQueryReference(data, { type: 'nakshatra', nakshatra: 'Unknown Star' }, access), null);
  assert.equal(buildJyotishaQueryReference({}, { type: 'nakshatra', nakshatra: 'Ashwini' }, access), null);

  const contradiction = {
    birthSummary: { moonNakshatra: { name: 'Ashwini' } },
    planetaryPositions: [{ name: 'Moon', nakshatra: 'Ashwini', nakshatraLord: 'Rahu' }],
  };
  assert.equal(buildJyotishaQueryReference(contradiction, { type: 'nakshatra', nakshatra: 'Ashwini' }, access), null);
});

test('interactive explorer wires the premium reference into connected details', async () => {
  const source = await readFile(new URL('../src/components/domain/JyotishaInteractiveExplorer.jsx', import.meta.url), 'utf8');
  assert.match(source, /import JyotishaClassicalQueryReference from '\.\/JyotishaClassicalQueryReference\.jsx'/);
  assert.match(source, /<JyotishaClassicalQueryReference featureData=\{featureData\} selection=\{selection\} language=\{language\} premiumPredictionsAvailable=\{premiumPredictionsAvailable\} \/>/);
});
