import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildJyotishaKundaliComparison } from '../src/utils/jyotisha-kundali-matching.js';

const RASHIS = ['Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya', 'Tula', 'Vrischika', 'Dhanu', 'Makara', 'Kumbha', 'Meena'];
const PLANETS = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Rahu', 'Ketu'];
const chartFor = (division, ascendantSignIndex = 0) => ({
  division,
  ascendantSignIndex,
  ascendantSign: RASHIS[ascendantSignIndex],
  houses: RASHIS.map((_, index) => {
    const signIndex = (ascendantSignIndex + index) % RASHIS.length;
    return {
      house: index + 1,
      signIndex,
      sign: RASHIS[signIndex],
      isLagna: index === 0,
      planets: PLANETS.filter((_, planetIndex) => planetIndex === index),
    };
  }),
});
const person = ({ moonRashi = 'Mesha', nakshatra = 'Ashwini', pada = 1, d1 = 0, d9 = 0 } = {}) => ({
  birthSummary: { moonRashi, moonNakshatra: { name: nakshatra, pada } },
  d1Chart: chartFor('D1', d1),
  ...(d9 == null ? {} : { d9Chart: chartFor('D9', d9) }),
});

test('comparison reports exact returned Moon, D1/D9, and all D1 planet sign/house labels', () => {
  const comparison = buildJyotishaKundaliComparison(person({ d1: 0, d9: 4 }), person({ moonRashi: 'Mesha', nakshatra: 'Ashwini', pada: 2, d1: 2, d9: null }));
  assert.deepEqual(comparison.rows.map(({ key, status }) => [key, status]), [
    ['moonRashi', 'same'],
    ['moonNakshatra', 'different'],
    ['d1Lagna', 'different'],
    ['d9Lagna', 'unavailable'],
    ...['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Rahu', 'Ketu'].map((planet) => [`d1Planet-${planet}`, 'different']),
    ...['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Rahu', 'Ketu'].map((planet) => [`d9Planet-${planet}`, 'unavailable']),
  ]);
  assert.deepEqual(comparison.rows.find(({ key }) => key === 'd1Planet-Sun'), {
    key: 'd1Planet-Sun', planet: 'Sun', division: 'D1', label: 'D1 Sun placement', primary: 'Mesha · House 1', comparison: 'Mithuna · House 1', status: 'different',
  });
  assert.equal(comparison.primary.d1Available, true);
  assert.equal(comparison.primary.d9Available, true);
  assert.equal(comparison.comparison.d9Available, false, 'a missing access-filtered D9 stays unavailable');
  assert.equal(comparison.compatibilityScore, null);
  assert.equal(comparison.compatibilityConclusion, null);
  assert.equal(comparison.type, 'returned_chart_fact_comparison');
  assert.match(comparison.disclosure, /not a compatibility assessment, Manglik assessment/);
});

test('unreturned, malformed, or unrecognized facts are unavailable rather than inferred', () => {
  const incomplete = {
    birthSummary: { moonRashi: 'Invented Rashi', moonNakshatra: { name: 'Invented Nakshatra', pada: 9 } },
    d1Chart: { division: 'D1', ascendantSignIndex: 99, ascendantSign: 'Invented', houses: [] },
    d9Chart: null,
  };
  const comparison = buildJyotishaKundaliComparison(incomplete, { birthSummary: {}, d1Chart: null, d9Chart: null });
  assert.ok(comparison.rows.every((row) => row.status === 'unavailable'));
  assert.ok(comparison.rows.every((row) => row.primary === null && row.comparison === null));
  assert.equal(comparison.primary.d1Available, false);
  assert.equal(comparison.primary.d9Available, false);
  assert.ok(comparison.unavailableMethods.some((item) => /Ashtakoota \/ 36-guna/.test(item)));
  assert.ok(comparison.unavailableMethods.some((item) => /Manglik dosha and other traditional koota, dosha, cancellation, and exception rules/.test(item)));
});

test('gender or other profile metadata cannot change the returned-facts-only result', () => {
  const first = person({ moonRashi: 'Karka', nakshatra: 'Pushya', pada: 3 });
  const second = person({ moonRashi: 'Karka', nakshatra: 'Pushya', pada: 3 });
  const baseline = buildJyotishaKundaliComparison(first, second);
  first.gender = 'female';
  second.gender = 'male';
  const withProfileMetadata = buildJyotishaKundaliComparison(first, second);
  assert.deepEqual(withProfileMetadata.rows, baseline.rows);
  assert.equal('gender' in withProfileMetadata.primary, false);
  assert.equal('gender' in withProfileMetadata.comparison, false);
  assert.equal(withProfileMetadata.compatibilityScore, null);
});

test('D1 planet placement comparison uses only chart cells returned for both people', () => {
  const first = person({ d1: 0 });
  const second = person({ d1: 0 });
  const baseline = buildJyotishaKundaliComparison(first, second);
  assert.equal(baseline.rows.find(({ key }) => key === 'd1Planet-Moon').status, 'same');

  second.d1Chart.houses[0].planets = second.d1Chart.houses[0].planets.filter((planet) => planet !== 'Sun');
  const invalidSecondChart = buildJyotishaKundaliComparison(first, second);
  assert.equal(invalidSecondChart.comparison.d1Available, false);
  assert.equal(invalidSecondChart.rows.find(({ key }) => key === 'd1Planet-Sun').status, 'unavailable');
  assert.equal(invalidSecondChart.rows.find(({ key }) => key === 'd1Planet-Moon').status, 'unavailable');
  assert.equal(invalidSecondChart.compatibilityScore, null);
  assert.equal(invalidSecondChart.compatibilityConclusion, null);
});

test('returned D9 planetary signs and houses compare exactly for all nine planets', () => {
  const first = person({ d9: 3 });
  const second = person({ d9: 1 });
  const comparison = buildJyotishaKundaliComparison(first, second);
  const d9Rows = comparison.rows.filter(({ key }) => key.startsWith('d9Planet-'));

  assert.deepEqual(d9Rows.map(({ planet, status }) => [planet, status]), PLANETS.map((planet) => [planet, 'different']));
  assert.deepEqual(d9Rows.find(({ planet }) => planet === 'Sun'), {
    key: 'd9Planet-Sun', planet: 'Sun', division: 'D9', label: 'D9 Sun placement',
    primary: 'Karka · House 1', comparison: 'Vrishabha · House 1', status: 'different',
  });
  const identical = buildJyotishaKundaliComparison(first, person({ d9: 3 }));
  assert.ok(identical.rows.filter(({ key }) => key.startsWith('d9Planet-')).every(({ status }) => status === 'same'));
});

test('absent or conflicting D9 placements remain unavailable', () => {
  const missing = buildJyotishaKundaliComparison(person({ d9: 3 }), person({ d9: null }));
  assert.ok(missing.rows.filter(({ key }) => key.startsWith('d9Planet-')).every(({ status, comparison }) => status === 'unavailable' && comparison === null));

  const conflictingMetadata = person({ d9: 3 });
  conflictingMetadata.d9Chart.placements = [{ planet: 'Sun', sign: 'Mesha', house: 1 }];
  const corroborated = buildJyotishaKundaliComparison(conflictingMetadata, person({ d9: 3 }));
  assert.equal(corroborated.primary.d9Available, true, 'the validated house chart remains returned');
  assert.equal(corroborated.rows.find(({ key }) => key === 'd9Planet-Sun').status, 'unavailable');
  assert.equal(corroborated.rows.find(({ key }) => key === 'd9Planet-Sun').primary, null);
  assert.equal(corroborated.rows.find(({ key }) => key === 'd9Planet-Moon').status, 'same');

  const duplicatePlanet = person({ d9: 3 });
  duplicatePlanet.d9Chart.houses[1].planets.push('Sun');
  const invalidChart = buildJyotishaKundaliComparison(duplicatePlanet, person({ d9: 3 }));
  assert.equal(invalidChart.primary.d9Available, false);
  assert.ok(invalidChart.rows.filter(({ key }) => key.startsWith('d9Planet-')).every(({ status, primary }) => status === 'unavailable' && primary === null));
});
