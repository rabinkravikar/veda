import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  getLinkedHouseData,
  getLinkedPlanetData,
  getLinkedSignData,
  getNakshatraData,
  getReturnedVargaCharts,
} from '../src/utils/jyotisha-explorer-data.js';

const fixture = {
  birthSummary: {
    lagna: { sign: 'Mesha', nakshatra: 'Ashwini', pada: 2 },
    moonNakshatra: { name: 'Bharani', pada: 4 },
  },
  planetaryPositions: [
    { name: 'Mars', longitude: 11, sign: 'Mesha', degreeInSign: 11, signLord: 'Mars', nakshatra: 'Ashwini', nakshatraLord: 'Ketu', pada: 2, house: 1 },
    { name: 'Moon', longitude: 25, sign: 'Mesha', degreeInSign: 25, signLord: 'Mars', nakshatra: 'Bharani', nakshatraLord: 'Venus', pada: 4, house: 1 },
  ],
  d1Chart: {
    division: 'D1',
    houses: [{ house: 1, sign: 'Mesha', isLagna: true, planets: ['Mars', 'Moon'] }],
    placements: [
      { planet: 'Mars', sign: 'Mesha', degreeInVarga: 11, vargaSegment: { number: 1, startDegree: 0, endDegree: 30 } },
      { planet: 'Moon', sign: 'Mesha', degreeInVarga: 25 },
    ],
  },
  d9Chart: {
    division: 'D9',
    houses: [{ house: 7, sign: 'Tula', isLagna: false, planets: ['Mars'] }],
    placements: [{ planet: 'Mars', sign: 'Tula', degreeInVarga: 9, vargaSegment: { number: 4, startDegree: 10, endDegree: 13.333 } }],
  },
  extendedDivisionalCharts: [
    { division: 'D2', houses: [{ house: 1, sign: 'Karka', isLagna: true, planets: ['Mars'] }], placements: [{ planet: 'Mars', sign: 'Karka', degreeInVarga: 22 }] },
    { division: 'D2', houses: [], placements: [] },
    { division: 'D99', houses: [], placements: [] },
  ],
  currentTransits: {
    calculatedAt: '2026-12-08T00:00:00.000Z',
    positions: [{ name: 'Mars', longitude: 200, sign: 'Tula', degreeInSign: 20, motionDirection: 'direct' }],
  },
  vimshottariDasha: { current: {
    mahadasha: { lord: 'Jupiter', start: '2026-01-01T00:00:00.000Z', end: '2027-01-01T00:00:00.000Z' },
    antardasha: { lord: 'Mars', start: '2026-06-01T00:00:00.000Z', end: '2026-12-15T00:00:00.000Z' },
    pratyantardasha: { lord: 'Venus', start: '2026-11-01T00:00:00.000Z', end: '2026-12-15T00:00:00.000Z' },
  } },
};

test('explorer returns only server-provided divisional charts in standard order and ignores duplicates or unknown divisions', () => {
  assert.deepEqual(getReturnedVargaCharts(fixture).map((chart) => chart.division), ['D1', 'D2', 'D9']);
  assert.deepEqual(getReturnedVargaCharts({}).map((chart) => chart.division), []);
});

test('planet lookups connect natal data, all returned vargas, current transit, current dasha, and same returned Nakshatra', () => {
  const linked = getLinkedPlanetData(fixture, 'Mars');
  assert.equal(linked.natal.nakshatra, 'Ashwini');
  assert.deepEqual(linked.chartPlacements.map(({ division, placement, house }) => [division, placement?.sign, house?.house]), [
    ['D1', 'Mesha', 1],
    ['D2', 'Karka', 1],
    ['D9', 'Tula', 7],
  ]);
  assert.equal(linked.transit.sign, 'Tula');
  assert.deepEqual(linked.currentDashaRoles.map(({ level }) => level), ['antardasha']);
  assert.deepEqual(linked.planetsInSameNakshatra.map((planet) => planet.name), ['Mars']);
  assert.equal(getLinkedPlanetData(fixture, 'Saturn'), null);
  assert.equal(getLinkedPlanetData(fixture, ''), null);
});

test('house and sign lookups connect matching returned cells across charts without synthesizing transit houses', () => {
  assert.deepEqual(getLinkedHouseData(fixture, 1).map(({ division, house }) => [division, house.sign]), [
    ['D1', 'Mesha'],
    ['D2', 'Karka'],
  ]);
  assert.deepEqual(getLinkedSignData(fixture, 'Tula').map(({ division, house }) => [division, house.house]), [['D9', 7]]);
  assert.deepEqual(getLinkedHouseData({}, 1), []);
});

test('Nakshatra grouping includes only exact server-returned planet matches and returned Moon/Lagna labels', () => {
  assert.deepEqual(getNakshatraData(fixture, 'Bharani'), {
    nakshatra: 'Bharani',
    planets: [fixture.planetaryPositions[1]],
    markers: ['Moon'],
  });
  assert.deepEqual(getNakshatraData(fixture, 'Ashwini').markers, ['Lagna']);
  assert.deepEqual(getNakshatraData({ birthSummary: fixture.birthSummary }, 'Bharani'), { nakshatra: 'Bharani', planets: [], markers: ['Moon'] });
  assert.deepEqual(getNakshatraData(fixture, 'Unknown'), { nakshatra: 'Unknown', planets: [], markers: [] });
  assert.deepEqual(getNakshatraData({}, 'Ashwini'), { nakshatra: 'Ashwini', planets: [], markers: [] });
});
