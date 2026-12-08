import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildJyotishaKundaliComparison } from '../src/utils/jyotisha-kundali-matching.js';

const RASHIS = ['Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya', 'Tula', 'Vrischika', 'Dhanu', 'Makara', 'Kumbha', 'Meena'];
const PLANETS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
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

 test('comparison reports only exact equality of returned Moon and validated D1/D9 labels', () => {
  const comparison = buildJyotishaKundaliComparison(person({ d1: 0, d9: 4 }), person({ moonRashi: 'Mesha', nakshatra: 'Ashwini', pada: 2, d1: 2, d9: null }));
  assert.deepEqual(comparison.rows.map(({ key, status }) => [key, status]), [
    ['moonRashi', 'same'],
    ['moonNakshatra', 'different'],
    ['d1Lagna', 'different'],
    ['d9Lagna', 'unavailable'],
  ]);
  assert.equal(comparison.primary.d1Available, true);
  assert.equal(comparison.primary.d9Available, true);
  assert.equal(comparison.comparison.d9Available, false, 'a missing access-filtered D9 stays unavailable');
  assert.equal(comparison.compatibilityScore, null);
  assert.equal(comparison.compatibilityConclusion, null);
  assert.equal(comparison.type, 'returned_chart_fact_comparison');
  assert.match(comparison.disclosure, /not a compatibility assessment/);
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
  assert.ok(comparison.unavailableMethods.some((item) => /koota, dosha, cancellation, and exception rules/.test(item)));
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
