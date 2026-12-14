import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildCurrentSaturnMoonTransitClassification,
  formatSaturnMoonTransitClassification,
} from '../../shared/jyotisha-saturn-moon-transit.js';

const signs = ['Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya', 'Tula', 'Vrischika', 'Dhanu', 'Makara', 'Kumbha', 'Meena'];
const planetNames = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];

const d1Chart = (moonSignIndex) => {
  const planetsBySign = Array.from({ length: 12 }, () => []);
  const natalSignByPlanet = [0, moonSignIndex, 2, 3, 4, 5, 6, 7, 8];
  planetNames.forEach((name, index) => planetsBySign[natalSignByPlanet[index]].push(name));
  return {
    division: 'D1',
    ascendantSignIndex: 0,
    ascendantSign: signs[0],
    houses: signs.map((sign, index) => ({
      house: index + 1,
      signIndex: index,
      sign,
      isLagna: index === 0,
      planets: planetsBySign[index],
    })),
  };
};

const transitSnapshot = (saturnSignIndex) => ({
  calculatedAt: '2026-12-08T00:00:00.000Z',
  positions: planetNames.map((name, index) => {
    const signIndex = name === 'Saturn' ? saturnSignIndex : index;
    const degreeInSign = index + 1;
    return {
      name,
      longitude: signIndex * 30 + degreeInSign,
      signIndex,
      sign: signs[signIndex],
      degreeInSign,
    };
  }),
});

test('classifies all 12 Saturn sign counts from the validated natal Moon sign', () => {
  const moonSignIndex = 5;
  const d1 = d1Chart(moonSignIndex);
  for (let relativeHouse = 1; relativeHouse <= 12; relativeHouse += 1) {
    const saturnSignIndex = (moonSignIndex + relativeHouse - 1) % 12;
    const classification = buildCurrentSaturnMoonTransitClassification(d1, transitSnapshot(saturnSignIndex));
    const expectedStatus = [12, 1, 2].includes(relativeHouse)
      ? 'sade_sati'
      : [4, 8].includes(relativeHouse) ? 'dhaiya' : 'none';
    assert.equal(classification?.relativeHouse, relativeHouse, `relative sign count ${relativeHouse}`);
    assert.equal(classification?.status, expectedStatus, `relative sign count ${relativeHouse}`);
    assert.equal(classification?.natalMoonSign, signs[moonSignIndex]);
    assert.equal(classification?.saturnSign, signs[saturnSignIndex]);
  }
});

test('fails closed when either chart input is missing, invalid, or lacks its required sign', () => {
  const validD1 = d1Chart(1);
  const validTransit = transitSnapshot(8);
  assert.equal(buildCurrentSaturnMoonTransitClassification(null, validTransit), null);
  assert.equal(buildCurrentSaturnMoonTransitClassification(validD1, null), null);

  const missingMoon = d1Chart(1);
  missingMoon.houses[1].planets = missingMoon.houses[1].planets.filter((name) => name !== 'Moon');
  assert.equal(buildCurrentSaturnMoonTransitClassification(missingMoon, validTransit), null);

  const malformedD1 = d1Chart(1);
  malformedD1.houses[0].signIndex = 4;
  assert.equal(buildCurrentSaturnMoonTransitClassification(malformedD1, validTransit), null);

  const wrongDivision = d1Chart(1);
  wrongDivision.division = 'D9';
  assert.equal(buildCurrentSaturnMoonTransitClassification(wrongDivision, validTransit), null);

  const missingSaturn = transitSnapshot(8);
  missingSaturn.positions = missingSaturn.positions.filter((planet) => planet.name !== 'Saturn');
  assert.equal(buildCurrentSaturnMoonTransitClassification(validD1, missingSaturn), null);

  const mismatchedSaturnSign = transitSnapshot(8);
  const saturn = mismatchedSaturnSign.positions.find((planet) => planet.name === 'Saturn');
  saturn.sign = signs[7];
  assert.equal(buildCurrentSaturnMoonTransitClassification(validD1, mismatchedSaturnSign), null);
});

test('formats verified labels in English and Nepali and rejects malformed classifier output', () => {
  const classification = buildCurrentSaturnMoonTransitClassification(d1Chart(1), transitSnapshot(8));
  const label = formatSaturnMoonTransitClassification(classification);
  assert.equal(label.en, 'Dhaiya sign-count: Saturn in Dhanu is 8th from natal Moon Vrishabha.');
  assert.equal(label.ne, 'ढैय्या राशि-गणना: जन्म चन्द्र राशि Vrishabha बाट शनि Dhanu ८औँ राशिमा।');
  assert.doesNotMatch(label.en, /date|duration|outcome|prediction/i);
  assert.doesNotMatch(label.ne, /मिति|अवधि|परिणाम|भविष्यवाणी/);
  assert.equal(formatSaturnMoonTransitClassification(null), null);
  assert.equal(formatSaturnMoonTransitClassification({ ...classification, relativeHouse: 13 }), null);
  assert.equal(formatSaturnMoonTransitClassification({ ...classification, saturnSign: 'Invented' }), null);
});
