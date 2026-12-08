import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ASHTAKAVARGA_CONTRIBUTORS,
  ASHTAKAVARGA_EXPECTED_TOTALS,
  ASHTAKAVARGA_PLANETS,
  ASHTAKAVARGA_RULES,
  ASHTAKAVARGA_SARVA_TOTAL,
  calculateAshtakavargaFromSignIndices,
} from '../src/services/ashtakavarga.service.js';
import { calculateVedicKundali, RASHIS } from '../src/services/jyotisha.service.js';

const expectedRules = {
  Sun: {
    Sun: [1, 2, 4, 7, 8, 9, 10, 11], Moon: [3, 6, 10, 11], Mars: [1, 2, 4, 7, 8, 9, 10, 11], Mercury: [3, 5, 6, 9, 10, 11, 12],
    Jupiter: [5, 6, 9, 11], Venus: [6, 7, 12], Saturn: [1, 2, 4, 7, 8, 9, 10, 11], Lagna: [3, 4, 6, 10, 11, 12],
  },
  Moon: {
    Sun: [3, 6, 7, 8, 10, 11], Moon: [1, 3, 6, 7, 9, 10, 11], Mars: [2, 3, 5, 6, 10, 11], Mercury: [1, 3, 4, 5, 7, 8, 10, 11],
    Jupiter: [1, 2, 4, 7, 8, 10, 11], Venus: [3, 4, 5, 7, 9, 10, 11], Saturn: [3, 5, 6, 11], Lagna: [3, 6, 10, 11],
  },
  Mars: {
    Sun: [3, 5, 6, 10, 11], Moon: [3, 6, 11], Mars: [1, 2, 4, 7, 8, 10, 11], Mercury: [3, 5, 6, 11],
    Jupiter: [6, 10, 11, 12], Venus: [6, 8, 11, 12], Saturn: [1, 4, 7, 8, 9, 10, 11], Lagna: [1, 3, 6, 10, 11],
  },
  Mercury: {
    Sun: [5, 6, 9, 11, 12], Moon: [2, 4, 6, 8, 10, 11], Mars: [1, 2, 4, 7, 8, 9, 10, 11], Mercury: [1, 3, 5, 6, 9, 10, 11, 12],
    Jupiter: [6, 8, 11, 12], Venus: [1, 2, 3, 4, 5, 8, 9, 11], Saturn: [1, 2, 4, 7, 8, 9, 10, 11], Lagna: [1, 2, 4, 6, 8, 10, 11],
  },
  Jupiter: {
    Sun: [1, 2, 3, 4, 7, 8, 9, 10, 11], Moon: [2, 5, 7, 9, 11], Mars: [1, 2, 4, 7, 8, 10, 11], Mercury: [1, 2, 4, 5, 6, 9, 10, 11],
    Jupiter: [1, 2, 3, 4, 7, 8, 10, 11], Venus: [2, 5, 6, 9, 10, 11], Saturn: [3, 5, 6, 12], Lagna: [1, 2, 4, 5, 6, 7, 9, 10, 11],
  },
  Venus: {
    Sun: [8, 11, 12], Moon: [1, 2, 3, 4, 5, 8, 9, 11, 12], Mars: [3, 4, 6, 9, 11, 12], Mercury: [3, 5, 6, 9, 11],
    Jupiter: [5, 8, 9, 10, 11], Venus: [1, 2, 3, 4, 5, 8, 9, 10, 11], Saturn: [3, 4, 5, 8, 9, 10, 11], Lagna: [1, 2, 3, 4, 5, 8, 9, 11],
  },
  Saturn: {
    Sun: [1, 2, 4, 7, 8, 10, 11], Moon: [3, 6, 11], Mars: [3, 5, 6, 10, 11, 12], Mercury: [6, 8, 9, 10, 11, 12],
    Jupiter: [5, 6, 11, 12], Venus: [6, 11, 12], Saturn: [3, 5, 6, 11], Lagna: [1, 3, 4, 6, 10, 11],
  },
};

const sampleSigns = { Sun: 8, Saturn: 8, Moon: 10, Mars: 7, Mercury: 9, Venus: 9, Jupiter: 2, Lagna: 11 };

test('all seven BAV contributor matrices match the reviewed rule set and fixed totals', () => {
  assert.deepEqual(ASHTAKAVARGA_PLANETS, ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn']);
  assert.deepEqual(ASHTAKAVARGA_CONTRIBUTORS, ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Lagna']);
  assert.deepEqual(ASHTAKAVARGA_RULES, expectedRules);
  assert.deepEqual(ASHTAKAVARGA_EXPECTED_TOTALS, { Sun: 48, Moon: 49, Mars: 39, Mercury: 54, Jupiter: 56, Venus: 52, Saturn: 39 });
  for (const planet of ASHTAKAVARGA_PLANETS) {
    assert.deepEqual(Object.keys(ASHTAKAVARGA_RULES[planet]), ASHTAKAVARGA_CONTRIBUTORS);
    const total = Object.values(ASHTAKAVARGA_RULES[planet]).reduce((sum, offsets) => sum + offsets.length, 0);
    assert.equal(total, ASHTAKAVARGA_EXPECTED_TOTALS[planet], `${planet} fixed BAV total`);
    for (const offsets of Object.values(ASHTAKAVARGA_RULES[planet])) {
      assert.ok(offsets.every((offset) => Number.isInteger(offset) && offset >= 1 && offset <= 12));
      assert.equal(new Set(offsets).size, offsets.length, 'a contributor cannot bind the same relative sign twice');
    }
  }
  assert.equal(Object.values(ASHTAKAVARGA_EXPECTED_TOTALS).reduce((sum, value) => sum + value, 0), ASHTAKAVARGA_SARVA_TOTAL);
});

test('sample reproduces published Sun BAV and sign-level SAV under the disclosed house-4 Venus variant', () => {
  const result = calculateAshtakavargaFromSignIndices(sampleSigns);
  assert.equal(result.version, 'parashari-sign-based-bav-v1-house4-variant');
  assert.match(result.convention, /Mars-to-Venus BAV offset uses house 4.*some published tables use house 5/);
  assert.deepEqual(result.bhinnaAshtakavarga.find((row) => row.planet === 'Sun').bySign, [2, 3, 6, 5, 4, 4, 4, 4, 7, 3, 3, 3]);
  assert.deepEqual(result.sarvashtakavarga.bySign, [29, 30, 30, 24, 27, 30, 31, 29, 32, 25, 21, 29]);
  assert.equal(result.sarvashtakavarga.total, 337);
  assert.ok(result.bhinnaAshtakavarga.every((row) => row.bySign.length === 12 && row.bySign.every(Number.isInteger)));
  assert.ok(result.bhinnaAshtakavarga.every((row) => row.total === ASHTAKAVARGA_EXPECTED_TOTALS[row.planet]));
  assert.deepEqual(result.sarvashtakavarga.bySign, Array.from({ length: 12 }, (_, signIndex) =>
    result.bhinnaAshtakavarga.reduce((sum, row) => sum + row.bySign[signIndex], 0)
  ));
  assert.throws(() => calculateAshtakavargaFromSignIndices({}), /sign index.*Sun/i);
  assert.throws(() => calculateAshtakavargaFromSignIndices({ ...sampleSigns, Lagna: 12 }), /sign index.*Lagna/i);
});

test('local Kundali includes numeric BAV/SAV and keeps ephemeris limits and prediction boundary explicit', () => {
  const chart = calculateVedicKundali({
    name: 'Example', dateOfBirth: '1996-04-14', exactBirthTime: '07:30', birthCountry: 'Nepal', birthCity: 'Kathmandu',
    latitude: 27.7172, longitude: 85.324, elevationMeters: 1400, timeZone: 'Asia/Kathmandu',
  }, new Date('2026-12-08T00:00:00.000Z'));
  const data = chart.featureData.ashtakavarga;
  assert.deepEqual(data.signOrder, RASHIS);
  assert.deepEqual(data.bhinnaAshtakavarga.map((row) => row.planet), ASHTAKAVARGA_PLANETS);
  assert.equal(data.sarvashtakavarga.total, ASHTAKAVARGA_SARVA_TOTAL);
  assert.match(data.convention, /no shodhana, transit interpretation, or prediction/i);
  assert.match(chart.engine.validation, /not been independently certified/i);
  assert.equal(chart.notConfigured.some((item) => item.feature === 'ashtakavarga'), false);
  assert.ok(chart.notConfigured.some((item) => item.feature === 'shadbala'));
  assert.equal(data.predictions, undefined);
  assert.equal(data.interpretation, undefined);
});
