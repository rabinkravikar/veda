import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildVimshottariAntardashas,
  calculateVimshottariBirthFacts,
  VIMSHOTTARI_CYCLE_YEARS,
  VIMSHOTTARI_ORDER,
  VIMSHOTTARI_YEARS,
} from '../../shared/vimshottari-dasha.js';

const near = (actual, expected, tolerance = 1e-10) => assert.ok(
  Math.abs(actual - expected) <= tolerance,
  `${actual} is not within ${tolerance} of ${expected}`,
);

const expectedOrder = ['Ketu', 'Venus', 'Sun', 'Moon', 'Mars', 'Rahu', 'Jupiter', 'Saturn', 'Mercury'];
const expectedYears = [7, 20, 6, 10, 7, 18, 16, 19, 17];

test('BPHS Vimshottari fixture pins the nine-lord order and conventional 120-year totals', () => {
  assert.deepEqual(VIMSHOTTARI_ORDER, expectedOrder);
  assert.deepEqual(expectedOrder.map((lord) => VIMSHOTTARI_YEARS[lord]), expectedYears);
  assert.equal(VIMSHOTTARI_CYCLE_YEARS, 120);
  assert.equal(expectedYears.reduce((sum, years) => sum + years, 0), 120);

  const expectedNakshatraLords = Array.from({ length: 27 }, (_, index) => expectedOrder[index % 9]);
  for (let nakshatraIndex = 0; nakshatraIndex < 27; nakshatraIndex += 1) {
    const facts = calculateVimshottariBirthFacts(nakshatraIndex, 0);
    assert.equal(facts.birthMahadashaLord, expectedNakshatraLords[nakshatraIndex], `Nakshatra index ${nakshatraIndex}`);
    assert.equal(facts.birthMahadashaYears, expectedYears[nakshatraIndex % 9]);
    assert.equal(facts.birthMahadashaBalanceYears, expectedYears[nakshatraIndex % 9]);
  }
});

test('BPHS birth-balance fixture uses only a supplied Nakshatra fraction', () => {
  const facts = calculateVimshottariBirthFacts(26, 0.25);
  assert.equal(facts.birthMahadashaLord, 'Mercury');
  assert.equal(facts.birthMahadashaYears, 17);
  assert.equal(facts.birthMahadashaElapsedYears, 4.25);
  assert.equal(facts.birthMahadashaBalanceYears, 12.75);
  assert.equal(facts.birthMahadashaElapsedYears + facts.birthMahadashaBalanceYears, 17);
  assert.deepEqual(facts.mahadashaSequence.map(({ lord }) => lord), [
    'Mercury', 'Ketu', 'Venus', 'Sun', 'Moon', 'Mars', 'Rahu', 'Jupiter', 'Saturn',
  ]);
});

test('Manasagari Vimshottari Antardasha fixture pins order, /120 years and Mahadasha conservation', () => {
  const expectedSunAntardashas = [
    ['Sun', 0.3], ['Moon', 0.5], ['Mars', 0.35], ['Rahu', 0.9], ['Jupiter', 0.8],
    ['Saturn', 0.95], ['Mercury', 0.85], ['Ketu', 0.35], ['Venus', 1],
  ];
  const sunAntardashas = buildVimshottariAntardashas('Sun');
  assert.deepEqual(sunAntardashas.map(({ lord }) => lord), expectedSunAntardashas.map(([lord]) => lord));
  sunAntardashas.forEach((period, index) => near(period.durationYears, expectedSunAntardashas[index][1]));
  near(sunAntardashas.reduce((sum, period) => sum + period.durationYears, 0), 6);

  for (const mahadashaLord of expectedOrder) {
    const antardashas = buildVimshottariAntardashas(mahadashaLord);
    assert.equal(antardashas.length, 9);
    near(antardashas.reduce((sum, period) => sum + period.durationYears, 0), VIMSHOTTARI_YEARS[mahadashaLord]);
  }
});

test('Vimshottari arithmetic rejects invalid isolated inputs', () => {
  assert.throws(() => calculateVimshottariBirthFacts(-1, 0.5), /0 to 26/);
  assert.throws(() => calculateVimshottariBirthFacts(27, 0.5), /0 to 26/);
  assert.throws(() => calculateVimshottariBirthFacts(0, -0.1), /less than 1/);
  assert.throws(() => calculateVimshottariBirthFacts(0, 1), /less than 1/);
  assert.throws(() => buildVimshottariAntardashas('Pluto'), /nine Vimshottari/);
});
