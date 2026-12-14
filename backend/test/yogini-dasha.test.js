import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildYoginiAntardashas,
  calculateYoginiDashaFacts,
  YOGINI_DASHA_CYCLE_YEARS,
  YOGINI_DASHA_ORDER,
  YOGINI_DASHA_YEARS,
  validateYoginiDashaFacts,
} from '../../shared/yogini-dasha.js';

const near = (actual, expected, tolerance = 1e-9) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`);

test('Yogini start rule maps every birth Nakshatra to the source-supported repeating sequence', () => {
  const firstLords = [
    'Bhramari', 'Bhadrika', 'Ulka', 'Siddha', 'Sankata', 'Mangala', 'Pingala', 'Dhanya',
  ];
  for (let nakshatra = 1; nakshatra <= 27; nakshatra += 1) {
    const facts = calculateYoginiDashaFacts(nakshatra, 0);
    assert.equal(facts.birthMahadashaLord, firstLords[(nakshatra - 1) % 8], `Nakshatra ${nakshatra}`);
    assert.deepEqual(facts.mahadashaSequence.map(({ lord }) => lord), Array.from({ length: 8 }, (_, offset) => (
      YOGINI_DASHA_ORDER[(YOGINI_DASHA_ORDER.indexOf(facts.birthMahadashaLord) + offset) % 8]
    )));
  }
  assert.equal(calculateYoginiDashaFacts(1, 0).birthMahadashaLord, 'Bhramari', 'Ashwini starts Bhramari under the +3 / remainder convention');
  assert.equal(calculateYoginiDashaFacts(5, 0).birthMahadashaLord, 'Sankata', 'remainder zero selects the eighth Yogini');
  assert.equal(calculateYoginiDashaFacts(6, 0).birthMahadashaLord, 'Mangala');
  assert.equal(calculateYoginiDashaFacts(27, 0).birthMahadashaLord, 'Ulka');
});

test('birth balance is proportional to elapsed Nakshatra and Mahadasha periods sum to 36 years', () => {
  const facts = calculateYoginiDashaFacts(6, 0.25);
  assert.equal(facts.birthMahadashaLord, 'Mangala');
  assert.equal(facts.birthMahadashaYears, 1);
  assert.equal(facts.birthMahadashaElapsedYears, 0.25);
  assert.equal(facts.birthMahadashaBalanceYears, 0.75);
  assert.equal(facts.birthNakshatraName, 'Ardra');
  assert.equal(facts.cycleYears, YOGINI_DASHA_CYCLE_YEARS);
  assert.equal(facts.mahadashaSequence.reduce((sum, period) => sum + period.years, 0), 36);
});

test('Antardashas start with the Mahadasha lord, proceed cyclically, and follow the /36 durations', () => {
  for (const mahadashaLord of YOGINI_DASHA_ORDER) {
    const periods = buildYoginiAntardashas(mahadashaLord);
    assert.equal(periods.length, 8);
    const index = YOGINI_DASHA_ORDER.indexOf(mahadashaLord);
    assert.deepEqual(periods.map(({ lord }) => lord), Array.from({ length: 8 }, (_, offset) => YOGINI_DASHA_ORDER[(index + offset) % 8]));
    for (const period of periods) {
      near(period.durationYears, YOGINI_DASHA_YEARS[mahadashaLord] * YOGINI_DASHA_YEARS[period.lord] / 36);
    }
    near(periods.reduce((sum, period) => sum + period.durationYears, 0), YOGINI_DASHA_YEARS[mahadashaLord]);
  }
});

test('Yogini calculation rejects invalid Nakshatra and elapsed fractions and validates canonical payloads', () => {
  assert.throws(() => calculateYoginiDashaFacts(0, 0.5), /1 to 27/);
  assert.throws(() => calculateYoginiDashaFacts(28, 0.5), /1 to 27/);
  assert.throws(() => calculateYoginiDashaFacts(1, -0.1), /less than 1/);
  assert.throws(() => calculateYoginiDashaFacts(1, 1), /less than 1/);
  assert.throws(() => buildYoginiAntardashas('Pluto'), /eight Yogini/);

  const facts = calculateYoginiDashaFacts(18, 0.413);
  assert.deepEqual(validateYoginiDashaFacts(facts), facts);
  const tampered = structuredClone(facts);
  tampered.birthMahadashaAntardashas[1].durationYears += 0.5;
  assert.equal(validateYoginiDashaFacts(tampered), null);
  const wrongRule = { ...facts, ruleVersion: 'other-rule' };
  assert.equal(validateYoginiDashaFacts(wrongRule), null);
});
