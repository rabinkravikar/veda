import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  getAgeIndexedDashaTimeline,
  getExplorerSelectorData,
  getLinkedHouseData,
  getLinkedPlanetData,
  getLinkedSignData,
  getNakshatraData,
  getReturnedPlanetChartCell,
  getReturnedNatalPlanetCell,
  getReturnedChartSelection,
  getReturnedPlanetDivision,
  getReturnedSignSelection,
  getReturnedHouseSelection,
  getReturnedVargaCharts,
  getTransitHouseProjection,
  getTransitNatalSameSignComparison,
} from '../src/utils/jyotisha-explorer-data.js';
import { RASHI_NAMES } from '../src/utils/jyotisha-transit-snapshot.js';
import { inspectVimshottariDashaSnapshot } from '../../shared/jyotisha-dasha-snapshot.js';

const transitPlanets = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
const validCurrentTransits = () => ({
  calculatedAt: '2026-12-08T00:00:00.000Z',
  positions: transitPlanets.map((name, index) => {
    const longitude = name === 'Mars' ? 200 : 2.25 + index * 37.125;
    const signIndex = Math.floor(longitude / 30);
    const dailyMotionDegPerDay = name === 'Mars' ? -0.524234 : 0.985647;
    return {
      name, longitude, signIndex, sign: RASHI_NAMES[signIndex],
      degreeInSign: longitude - signIndex * 30, motionDirection: dailyMotionDegPerDay < 0 ? 'retrograde' : 'direct',
      dailyMotionDegPerDay, interpretation: 'untrusted detail',
    };
  }),
});

const validD1Chart = () => ({
  division: 'D1',
  ascendantSignIndex: 0,
  ascendantSign: RASHI_NAMES[0],
  houses: RASHI_NAMES.map((sign, index) => ({
    house: index + 1,
    signIndex: index,
    sign,
    isLagna: index === 0,
    planets: transitPlanets[index] ? [transitPlanets[index]] : [],
  })),
});

const returnedChart = (division, ascendantSignIndex, planetsByHouse, placements = []) => ({
  division,
  ascendantSignIndex,
  ascendantSign: RASHI_NAMES[ascendantSignIndex],
  houses: RASHI_NAMES.map((_, index) => {
    const signIndex = (ascendantSignIndex + index) % 12;
    return {
      house: index + 1,
      signIndex,
      sign: RASHI_NAMES[signIndex],
      isLagna: index === 0,
      planets: planetsByHouse[index + 1] || [],
    };
  }),
  placements,
});

const dashaAsOf = new Date(Date.now() - 60_000).toISOString();
const fixture = {
  birthSummary: {
    lagna: { sign: 'Mesha', nakshatra: 'Ashwini', pada: 2 },
    moonNakshatra: { name: 'Bharani', pada: 4 },
  },
  planetaryPositions: [
    { name: 'Mars', longitude: 11, sign: 'Mesha', degreeInSign: 11, signLord: 'Mars', nakshatra: 'Ashwini', nakshatraLord: 'Ketu', pada: 2, house: 1 },
    { name: 'Moon', longitude: 25, sign: 'Mesha', degreeInSign: 25, signLord: 'Mars', nakshatra: 'Bharani', nakshatraLord: 'Venus', pada: 4, house: 1 },
  ],
  d1Chart: returnedChart('D1', 0, {
    1: ['Mars', 'Moon'], 2: ['Sun'], 3: ['Mercury'], 4: ['Venus'], 5: ['Jupiter'],
    6: ['Saturn'], 7: ['Rahu'], 8: ['Ketu'],
  }, [
    { planet: 'Mars', sign: 'Mesha', house: 1, degreeInVarga: 11, vargaSegment: { number: 1, startDegree: 0, endDegree: 30 } },
    { planet: 'Moon', sign: 'Mesha', house: 1, degreeInVarga: 25 },
  ]),
  d9Chart: returnedChart('D9', 0, {
    1: ['Sun'], 2: ['Moon'], 3: ['Mercury'], 4: ['Venus'], 5: ['Jupiter'],
    6: ['Saturn'], 7: ['Mars'], 8: ['Rahu'], 9: ['Ketu'],
  }, [{ planet: 'Mars', sign: 'Tula', house: 7, degreeInVarga: 9, vargaSegment: { number: 4, startDegree: 10, endDegree: 13.333 } }]),
  extendedDivisionalCharts: [
    returnedChart('D2', 3, {
      1: ['Mars'], 2: ['Moon'], 3: ['Sun'], 4: ['Mercury'], 5: ['Venus'],
      6: ['Jupiter'], 7: ['Saturn'], 8: ['Rahu'], 9: ['Ketu'],
    }, [{ planet: 'Mars', sign: 'Karka', house: 1, degreeInVarga: 22 }]),
    { division: 'D2', houses: [], placements: [] },
    { division: 'D99', houses: [], placements: [] },
  ],
  currentTransits: validCurrentTransits(),
  vimshottariDasha: { asOf: dashaAsOf, current: {
    mahadasha: { lord: 'Jupiter', start: '2000-01-01T00:00:00.000Z', end: '2100-01-01T00:00:00.000Z' },
    antardasha: { lord: 'Mars', start: '2000-01-01T00:00:00.000Z', end: '2100-01-01T00:00:00.000Z' },
    pratyantardasha: { lord: 'Venus', start: '2000-01-01T00:00:00.000Z', end: '2100-01-01T00:00:00.000Z' },
  } },
};

const dashaOrder = ['Ketu', 'Venus', 'Sun', 'Moon', 'Mars', 'Rahu', 'Jupiter', 'Saturn', 'Mercury'];
const dashaYears = { Ketu: 7, Venus: 20, Sun: 6, Moon: 10, Mars: 7, Rahu: 18, Jupiter: 16, Saturn: 19, Mercury: 17 };
const dashaYearMs = 365.2425 * 86400000;
const agePeriod = (lord, startMs, endMs, birthMs, horizonEndMs, nested = {}) => ({
  lord,
  start: new Date(startMs).toISOString(),
  end: new Date(endMs).toISOString(),
  ageStartYears: Math.round(((Math.max(startMs, birthMs) - birthMs) / dashaYearMs) * 1e6) / 1e6,
  ageEndYears: Math.round(((Math.min(endMs, horizonEndMs) - birthMs) / dashaYearMs) * 1e6) / 1e6,
  startsBeforeBirth: startMs < birthMs,
  endsAfterHorizon: endMs > horizonEndMs,
  ...nested,
});
const fullAgeTimelineFixture = (elapsedBeforeBirthYears = 2, firstMahadashaIndex = 0) => {
  const birthInstant = '2000-01-01T00:00:00.000Z';
  const birthMs = Date.parse(birthInstant);
  const horizonEndMs = birthMs + 120 * dashaYearMs;
  let mahaStart = birthMs - elapsedBeforeBirthYears * dashaYearMs;
  const periods = [];
  for (let mahaIndex = 0; mahaIndex < 10; mahaIndex += 1) {
    const mahaLord = dashaOrder[(firstMahadashaIndex + mahaIndex) % 9];
    const mahaEnd = mahaStart + dashaYears[mahaLord] * dashaYearMs;
    const antardashas = [];
    let antarStart = mahaStart;
    for (let antarIndex = 0; antarIndex < 9; antarIndex += 1) {
      const antarLord = dashaOrder[(firstMahadashaIndex + mahaIndex + antarIndex) % 9];
      const antarEnd = antarStart + dashaYears[mahaLord] * dashaYears[antarLord] / 120 * dashaYearMs;
      const pratyantardashas = [];
      let subStart = antarStart;
      for (let subIndex = 0; subIndex < 9; subIndex += 1) {
        const subLord = dashaOrder[(firstMahadashaIndex + mahaIndex + antarIndex + subIndex) % 9];
        const subEnd = subStart + (antarEnd - antarStart) * dashaYears[subLord] / 120;
        if (Math.min(subEnd, horizonEndMs) > Math.max(subStart, birthMs)) pratyantardashas.push(agePeriod(subLord, subStart, subEnd, birthMs, horizonEndMs));
        subStart = subEnd;
      }
      if (Math.min(antarEnd, horizonEndMs) > Math.max(antarStart, birthMs)) {
        antardashas.push(agePeriod(antarLord, antarStart, antarEnd, birthMs, horizonEndMs, { pratyantardashas }));
      }
      antarStart = antarEnd;
    }
    if (Math.min(mahaEnd, horizonEndMs) > Math.max(mahaStart, birthMs)) periods.push(agePeriod(mahaLord, mahaStart, mahaEnd, birthMs, horizonEndMs, { antardashas }));
    mahaStart = mahaEnd;
  }
  const birthMahadasha = periods[0];
  return { vimshottariDasha: {
    birthMahadashaLord: dashaOrder[firstMahadashaIndex],
    birthMahadashaBalanceYears: Number((dashaYears[dashaOrder[firstMahadashaIndex]] - elapsedBeforeBirthYears).toFixed(4)),
    atBirth: { mahadasha: { lord: birthMahadasha.lord, start: birthMahadasha.start, end: birthMahadasha.end } },
    ageIndexedTimeline: { birthInstant, horizonAgeYears: 120, ageBasis: 'elapsed_mean_solar_years_from_exact_birth_instant', periods },
  } };
};

test('explorer returns only server-provided divisional charts in standard order and ignores duplicates or unknown divisions', () => {
  assert.deepEqual(getReturnedVargaCharts(fixture).map((chart) => chart.division), ['D1', 'D2', 'D9']);
  assert.deepEqual(getReturnedVargaCharts({}).map((chart) => chart.division), []);
});

test('Nakshatra planet chart links prefer returned D1 and otherwise require a matching returned Varga', () => {
  assert.equal(getReturnedPlanetDivision(fixture, 'Mars'), 'D1');
  assert.equal(getReturnedPlanetDivision({ d9Chart: fixture.d9Chart }, 'Mars'), 'D9');
  assert.equal(getReturnedPlanetDivision({
    planetaryPositions: fixture.planetaryPositions,
    d1Chart: { division: 'D1', houses: [{ house: 1, planets: [] }], placements: [] },
  }, 'Mars'), null);
  const placementWithoutCell = { division: 'D9', houses: [{ house: 7, sign: 'Tula', planets: [] }], placements: [{ planet: 'Mars', sign: 'Tula' }] };
  assert.equal(getReturnedPlanetDivision({ d9Chart: placementWithoutCell }, 'Mars'), null);
  const conflictingPlacement = structuredClone(fixture.d9Chart);
  conflictingPlacement.placements[0].house = 8;
  assert.equal(getReturnedPlanetDivision({ d9Chart: conflictingPlacement }, 'Mars'), null);
  const duplicatePlanetCell = structuredClone(fixture.d9Chart);
  duplicatePlanetCell.houses.push({ house: 8, sign: 'Vrischika', planets: ['Mars'] });
  assert.equal(getReturnedPlanetDivision({ d9Chart: duplicatePlanetCell }, 'Mars'), null);
  assert.equal(getReturnedPlanetDivision(fixture, 'Pluto'), null);
  assert.equal(getReturnedPlanetDivision(fixture, ''), null);
});

test('natal Rashi and house links require an exact returned D1 cell containing that planet', () => {
  assert.deepEqual(getReturnedNatalPlanetCell(fixture, 'Mars'), { division: 'D1', house: 1, sign: 'Mesha' });
  assert.deepEqual(getReturnedNatalPlanetCell(fixture, 'Moon'), { division: 'D1', house: 1, sign: 'Mesha' });
  assert.equal(getReturnedNatalPlanetCell(fixture, 'Pluto'), null);
  assert.equal(getReturnedNatalPlanetCell({ planetaryPositions: fixture.planetaryPositions, d9Chart: fixture.d9Chart }, 'Mars'), null);
  assert.equal(getReturnedNatalPlanetCell({
    ...fixture,
    planetaryPositions: fixture.planetaryPositions.map((planet) => planet.name === 'Mars' ? { ...planet, sign: 'Tula' } : planet),
  }, 'Mars'), null);
  assert.equal(getReturnedNatalPlanetCell({
    ...fixture,
    planetaryPositions: fixture.planetaryPositions.map((planet) => planet.name === 'Mars' ? { ...planet, house: 7 } : planet),
  }, 'Mars'), null);
  const missingD1Planet = structuredClone(fixture);
  missingD1Planet.d1Chart.houses[0].planets = ['Moon'];
  assert.equal(getReturnedNatalPlanetCell(missingD1Planet, 'Mars'), null);
  assert.equal(getReturnedNatalPlanetCell(fixture, ''), null);
});

test('Varga sign/house link target requires one matching returned cell and no conflicting placement', () => {
  assert.deepEqual(getReturnedPlanetChartCell(fixture, 'Mars', 'D1'), { division: 'D1', house: 1, sign: 'Mesha' });
  assert.deepEqual(getReturnedPlanetChartCell(fixture, 'Mars', 'D9'), { division: 'D9', house: 7, sign: 'Tula' });
  assert.equal(getReturnedPlanetChartCell(fixture, 'Mars', 'D4'), null);
  assert.equal(getReturnedPlanetChartCell(fixture, 'Pluto', 'D9'), null);
  assert.equal(getReturnedPlanetChartCell(fixture, '', 'D9'), null);

  const noPlacementArray = structuredClone(fixture);
  delete noPlacementArray.d9Chart.placements;
  assert.deepEqual(getReturnedPlanetChartCell(noPlacementArray, 'Mars', 'D9'), { division: 'D9', house: 7, sign: 'Tula' });

  const conflictingSign = structuredClone(fixture);
  conflictingSign.d9Chart.placements[0].sign = 'Mesha';
  assert.equal(getReturnedPlanetChartCell(conflictingSign, 'Mars', 'D9'), null);

  const conflictingHouse = structuredClone(fixture);
  conflictingHouse.d9Chart.placements[0].house = 8;
  assert.equal(getReturnedPlanetChartCell(conflictingHouse, 'Mars', 'D9'), null);

  const duplicateCell = structuredClone(fixture);
  duplicateCell.d9Chart.houses.push({ house: 8, sign: 'Vrischika', planets: ['Mars'] });
  assert.equal(getReturnedPlanetChartCell(duplicateCell, 'Mars', 'D9'), null);

  const duplicateHouseNumber = structuredClone(fixture);
  duplicateHouseNumber.d9Chart.houses.push({ house: 7, sign: 'Vrischika', planets: ['Saturn'] });
  assert.equal(getReturnedPlanetChartCell(duplicateHouseNumber, 'Mars', 'D9'), null);

  const duplicateSign = structuredClone(fixture);
  duplicateSign.d9Chart.houses.push({ house: 8, sign: 'Tula', planets: ['Saturn'] });
  assert.equal(getReturnedPlanetChartCell(duplicateSign, 'Mars', 'D9'), null);
});

test('explorer chart facts and planet-detail rows require a validated chart and matching cell', () => {
  const incomplete = {
    d1Chart: {
      division: 'D1',
      houses: [{ house: 1, sign: 'Mesha', signIndex: 0, isLagna: true, planets: ['Mars'] }],
      placements: [{ planet: 'Mars', sign: 'Mesha', house: 1, degreeInVarga: 11 }],
    },
  };
  assert.deepEqual(getExplorerSelectorData(incomplete).charts, []);
  assert.deepEqual(getLinkedHouseData(incomplete, 1), []);
  assert.deepEqual(getLinkedSignData(incomplete, 'Mesha'), []);
  assert.equal(getReturnedPlanetChartCell(incomplete, 'Mars', 'D1'), null);
  assert.equal(getLinkedPlanetData(incomplete, 'Mars'), null);

  const conflicting = { d1Chart: validD1Chart() };
  conflicting.d1Chart.placements = [{ planet: 'Mars', sign: 'Tula', house: 3, degreeInVarga: 9 }];
  assert.equal(getReturnedPlanetChartCell(conflicting, 'Mars', 'D1'), null);
  assert.equal(getLinkedPlanetData(conflicting, 'Mars'), null,
    'a conflicting returned placement cannot remain visible after its chart-cell target is rejected');
});

test('direct selector options contain only returned items and link each item to an actual returned chart', () => {
  const selectors = getExplorerSelectorData(fixture);
  assert.deepEqual(selectors.charts.map((chart) => chart.division), ['D1', 'D2', 'D9']);
  assert.deepEqual(selectors.planets, [
    { name: 'Sun', division: 'D1' },
    { name: 'Moon', division: 'D1' },
    { name: 'Mercury', division: 'D1' },
    { name: 'Venus', division: 'D1' },
    { name: 'Mars', division: 'D1' },
    { name: 'Jupiter', division: 'D1' },
    { name: 'Saturn', division: 'D1' },
    { name: 'Rahu', division: 'D1' },
    { name: 'Ketu', division: 'D1' },
  ]);
  assert.deepEqual(selectors.signs.map(({ division, sign, house }) => [division, sign, house]),
    RASHI_NAMES.map((sign, index) => ['D1', sign, index + 1]));
  assert.deepEqual(selectors.houses.map(({ division, house, sign }) => [division, house, sign]),
    RASHI_NAMES.map((sign, index) => ['D1', index + 1, sign]));
  assert.deepEqual(selectors.nakshatras, [
    { name: 'Ashwini', planets: ['Mars'], moon: false, lagna: true },
    { name: 'Bharani', planets: ['Moon'], moon: true, lagna: false },
  ]);
  assert.deepEqual(getExplorerSelectorData({}).charts, []);
  const noReturnedPlanetCell = {
    planetaryPositions: [{ name: 'Saturn' }],
    d1Chart: { division: 'D1', houses: [{ house: 1, sign: 'Mesha', planets: [] }], placements: [{ planet: 'Saturn', sign: 'Mesha' }] },
  };
  assert.deepEqual(getExplorerSelectorData(noReturnedPlanetCell).planets, [{ name: 'Saturn', division: '' }], 'returned planet remains visible without an unsafe chart target');
});

test('chart-switch selection resets to an item returned in that chart and clears when no house is returned', () => {
  assert.deepEqual(getReturnedChartSelection(fixture.d9Chart), { type: 'house', house: 1, division: 'D9' });
  assert.equal(getReturnedChartSelection({ division: 'D20', houses: [] }), null);
  assert.equal(getReturnedChartSelection(null), null);
});

test('sign selection opens only an exact sign returned in the target divisional chart', () => {
  assert.deepEqual(getReturnedSignSelection(fixture.d9Chart, 'Tula'), { type: 'sign', sign: 'Tula', division: 'D9' });
  assert.deepEqual(getReturnedSignSelection(fixture.d9Chart, 'Mesha'), { type: 'sign', sign: 'Mesha', division: 'D9' });
  assert.equal(getReturnedSignSelection(fixture.d9Chart, 'Aries'), null);
  assert.equal(getReturnedSignSelection({ division: 'D9', houses: [] }, 'Tula'), null);
  assert.equal(getReturnedSignSelection(fixture.d9Chart, ''), null);
  assert.equal(getReturnedSignSelection(null, 'Tula'), null);
  const duplicateSign = structuredClone(fixture.d9Chart);
  duplicateSign.houses.push({ house: 8, sign: 'Tula', planets: [] });
  assert.equal(getReturnedSignSelection(duplicateSign, 'Tula'), null);
  const duplicateHouseNumber = structuredClone(fixture.d9Chart);
  duplicateHouseNumber.houses.push({ house: 7, sign: 'Vrischika', planets: [] });
  assert.equal(getReturnedSignSelection(duplicateHouseNumber, 'Tula'), null);
});

test('house selection requires one returned target cell and a valid house number', () => {
  assert.deepEqual(getReturnedHouseSelection(fixture.d9Chart, 1), { type: 'house', house: 1, division: 'D9' });
  assert.deepEqual(getReturnedHouseSelection(fixture.d9Chart, 7), { type: 'house', house: 7, division: 'D9' });
  assert.equal(getReturnedHouseSelection(fixture.d9Chart, 0), null);
  assert.equal(getReturnedHouseSelection(fixture.d9Chart, 13), null);
  assert.equal(getReturnedHouseSelection(fixture.d9Chart, 7.5), null);
  assert.equal(getReturnedHouseSelection(null, 7), null);
  const duplicateHouse = structuredClone(fixture.d9Chart);
  duplicateHouse.houses.push({ house: 7, sign: 'Vrischika', planets: [] });
  assert.equal(getReturnedHouseSelection(duplicateHouse, 7), null);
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
  assert.equal(linked.transit.longitude, 200);
  assert.equal(linked.transit.motionDirection, 'retrograde');
  assert.equal(linked.transit.dailyMotionDegPerDay, -0.524234);
  assert.equal('interpretation' in linked.transit, false);
  assert.equal(linked.currentDashaSnapshotStatus, 'valid');
  assert.equal(linked.currentDashaAsOf, fixture.vimshottariDasha.asOf);
  assert.deepEqual(linked.currentDashaRoles.map(({ level }) => level), ['antardasha']);
  assert.deepEqual(linked.planetsInSameNakshatra.map((planet) => planet.name), ['Mars']);
  const saturn = getLinkedPlanetData(fixture, 'Saturn');
  assert.equal(saturn.natal, null);
  assert.equal(saturn.transit.name, 'Saturn');
  assert.equal(getLinkedPlanetData(fixture, ''), null);

  const legacy = structuredClone(fixture);
  delete legacy.vimshottariDasha.asOf;
  const legacyLinked = getLinkedPlanetData(legacy, 'Mars');
  assert.equal(legacyLinked.currentDashaRoles.length, 0);
  assert.equal(legacyLinked.currentDashaSnapshotStatus, 'unverifiable');

  const stale = structuredClone(fixture);
  const now = Date.now();
  stale.vimshottariDasha.asOf = new Date(now - 120_000).toISOString();
  stale.vimshottariDasha.current.pratyantardasha.start = new Date(now - 86_400_000).toISOString();
  stale.vimshottariDasha.current.pratyantardasha.end = new Date(now - 60_000).toISOString();
  const staleLinked = getLinkedPlanetData(stale, 'Mars');
  assert.equal(staleLinked.currentDashaRoles.length, 0);
  assert.equal(staleLinked.currentDashaSnapshotStatus, 'stale');
});

test('explorer exposes whole-sign transit houses only from validated D1 and transit snapshots', () => {
  const featureData = { ...fixture, d1Chart: validD1Chart() };
  const projection = getTransitHouseProjection(featureData);
  assert.deepEqual(projection.referenceSigns, { lagna: 'Mesha', moon: 'Vrishabha' });
  const marsPlacement = { name: 'Mars', fromLagna: 7, fromMoon: 6 };
  assert.deepEqual(projection.positions.find(({ name }) => name === 'Mars'), marsPlacement);

  const linked = getLinkedPlanetData(featureData, 'Mars');
  assert.deepEqual(linked.transitHouse, marsPlacement);
  assert.deepEqual(linked.transitHouseReferenceSigns, projection.referenceSigns);

  const missingD1 = { ...featureData, d1Chart: null };
  assert.equal(getTransitHouseProjection(missingD1), null);
  assert.equal(getLinkedPlanetData(missingD1, 'Mars').transit.name, 'Mars', 'validated transit positions remain available without D1');
  assert.equal(getLinkedPlanetData(missingD1, 'Mars').transitHouse, null);

  const invalidD1 = validD1Chart();
  invalidD1.houses[0].signIndex = 4;
  assert.equal(getTransitHouseProjection({ ...featureData, d1Chart: invalidD1 }), null);

  const d1WithoutMoon = validD1Chart();
  d1WithoutMoon.houses.find((house) => house.planets.includes('Moon')).planets = [];
  assert.equal(getTransitHouseProjection({ ...featureData, d1Chart: d1WithoutMoon }), null);

  const malformedTransits = structuredClone(featureData.currentTransits);
  malformedTransits.positions[0].sign = 'Kumbha';
  assert.equal(getTransitHouseProjection({ ...featureData, currentTransits: malformedTransits }), null);
});

test('explorer compares natal D1 and transit signs only from complete validated inputs', () => {
  const featureData = { ...fixture, d1Chart: validD1Chart() };
  const comparison = getTransitNatalSameSignComparison(featureData);
  assert.deepEqual(comparison.positions.find(({ name }) => name === 'Mars'), {
    name: 'Mars', sign: 'Tula', natalPlanetsSameSign: ['Saturn'],
  });
  assert.deepEqual(comparison.positions.find(({ name }) => name === 'Sun'), {
    name: 'Sun', sign: 'Mesha', natalPlanetsSameSign: ['Sun'],
  });
  assert.deepEqual(comparison.positions.find(({ name }) => name === 'Ketu').natalPlanetsSameSign, []);
  assert.equal('interpretation' in comparison.positions[0], false);

  assert.equal(getTransitNatalSameSignComparison({ ...featureData, d1Chart: null }), null);
  const invalidD1 = validD1Chart();
  invalidD1.houses[0].signIndex = 4;
  assert.equal(getTransitNatalSameSignComparison({ ...featureData, d1Chart: invalidD1 }), null);
  const invalidTransits = structuredClone(featureData.currentTransits);
  invalidTransits.positions[0].sign = 'Kumbha';
  assert.equal(getTransitNatalSameSignComparison({ ...featureData, currentTransits: invalidTransits }), null);
});

test('linked planet transit details fail closed unless the full timestamped snapshot is valid', () => {
  const cases = [
    ['partial planets', (snapshot) => snapshot.positions.pop()],
    ['duplicate planet', (snapshot) => { snapshot.positions[1].name = snapshot.positions[0].name; }],
    ['malformed timestamp', (snapshot) => { snapshot.calculatedAt = '2026-12-08'; }],
    ['invalid longitude', (snapshot) => { snapshot.positions[0].longitude = 360; }],
    ['mismatched sign', (snapshot) => { snapshot.positions[0].sign = 'Kumbha'; }],
    ['mismatched degree', (snapshot) => { snapshot.positions[0].degreeInSign = 29; }],
  ];

  for (const [label, mutate] of cases) {
    const currentTransits = JSON.parse(JSON.stringify(fixture.currentTransits));
    mutate(currentTransits);
    const linked = getLinkedPlanetData({ ...fixture, currentTransits }, 'Mars');
    assert.ok(linked, `${label}: natal and chart details remain available`);
    assert.equal(linked.transit, null, `${label}: no raw transit value is exposed`);
    assert.equal(linked.transitHouse, null, `${label}: no transit house is exposed`);
  }
});

test('linked transit details preserve finite speed only and omit missing or non-finite estimates', () => {
  const currentTransits = structuredClone(fixture.currentTransits);
  currentTransits.positions.find(({ name }) => name === 'Mars').dailyMotionDegPerDay = Number.POSITIVE_INFINITY;
  delete currentTransits.positions.find(({ name }) => name === 'Sun').dailyMotionDegPerDay;
  const mars = getLinkedPlanetData({ ...fixture, currentTransits }, 'Mars').transit;
  const sun = getLinkedPlanetData({ ...fixture, currentTransits }, 'Sun').transit;
  assert.equal(mars.motionDirection, 'retrograde');
  assert.equal(Object.hasOwn(mars, 'dailyMotionDegPerDay'), false);
  assert.equal(sun.motionDirection, 'direct');
  assert.equal(Object.hasOwn(sun, 'dailyMotionDegPerDay'), false);
});

test('house and sign lookups connect matching returned cells across charts', () => {
  assert.deepEqual(getLinkedHouseData(fixture, 1).map(({ division, house }) => [division, house.sign]), [
    ['D1', 'Mesha'],
    ['D2', 'Karka'],
    ['D9', 'Mesha'],
  ]);
  assert.deepEqual(getLinkedSignData(fixture, 'Tula').map(({ division, house }) => [division, house.house]), [['D1', 7], ['D2', 4], ['D9', 7]]);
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

test('age-indexed Vimshottari projection validates a complete birth-to-120 nested schedule', () => {
  const data = fullAgeTimelineFixture();
  const timeline = getAgeIndexedDashaTimeline(data);
  assert.equal(timeline.periods.length, 10);
  assert.equal(timeline.periods[0].lord, 'Ketu');
  assert.equal(timeline.periods[0].ageStartYears, 0);
  assert.equal(timeline.periods[0].startsBeforeBirth, true);
  assert.equal(timeline.periods.at(-1).ageEndYears, 120);
  assert.equal(timeline.periods.at(-1).endsAfterHorizon, true);
  assert.deepEqual(timeline.periods.slice(0, 9).map((period) => period.lord), dashaOrder);
  assert.equal(timeline.periods[1].antardashas.length, 9);
  assert.equal(timeline.periods[1].antardashas[0].pratyantardashas.length, 9);
  assert.equal('untrustedExtra' in timeline, false);
  assert.equal(getAgeIndexedDashaTimeline({}), null);
});

test('age-indexed timeline rejects a returned Moon Nakshatra lord conflict and preserves missing legacy metadata', () => {
  const matching = fullAgeTimelineFixture();
  matching.birthSummary = { moonNakshatra: { name: 'Ashwini', lord: 'Ketu' } };
  matching.vimshottariDasha.nakshatra = 'Ashwini';
  assert.ok(getAgeIndexedDashaTimeline(matching));

  const conflictingNakshatra = structuredClone(matching);
  conflictingNakshatra.birthSummary.moonNakshatra.name = 'Magha';
  assert.equal(getAgeIndexedDashaTimeline(conflictingNakshatra), null, 'distinct returned Nakshatras fail even when both share Ketu as lord');

  const conflicting = structuredClone(matching);
  conflicting.birthSummary.moonNakshatra.lord = 'Venus';
  assert.equal(getAgeIndexedDashaTimeline(conflicting), null);

  const malformed = structuredClone(matching);
  malformed.birthSummary.moonNakshatra.lord = ' ';
  assert.equal(getAgeIndexedDashaTimeline(malformed), null);

  const wrongType = structuredClone(matching);
  wrongType.birthSummary.moonNakshatra.lord = 7;
  assert.equal(getAgeIndexedDashaTimeline(wrongType), null);

  const legacy = fullAgeTimelineFixture();
  legacy.birthSummary = { moonNakshatra: { name: 'Ashwini' } };
  assert.ok(getAgeIndexedDashaTimeline(legacy));
});

test('age-indexed timeline anchors returned Dasha identity and balance to one Moon longitude', () => {
  const matching = fullAgeTimelineFixture(0);
  matching.birthSummary = { moonNakshatra: { name: 'Ashwini', lord: 'Ketu' } };
  matching.vimshottariDasha.nakshatra = 'Ashwini';
  matching.planetaryPositions = [{
    name: 'Moon', longitude: 0.000004, nakshatra: 'Ashwini', nakshatraIndex: 1, nakshatraLord: 'Ketu',
  }];
  assert.ok(getAgeIndexedDashaTimeline(matching), 'a longitude within serialization tolerance of 0° can match the next Nakshatra');

  const wrongLongitude = structuredClone(matching);
  wrongLongitude.planetaryPositions[0].longitude = 30;
  assert.equal(getAgeIndexedDashaTimeline(wrongLongitude), null);

  const sameLordNameConflict = structuredClone(matching);
  sameLordNameConflict.birthSummary.moonNakshatra.name = 'Magha';
  sameLordNameConflict.vimshottariDasha.nakshatra = 'Magha';
  assert.equal(getAgeIndexedDashaTimeline(sameLordNameConflict), null, 'longitude rejects a different Nakshatra even when its Dasha lord is also Ketu');

  const wrongBalance = structuredClone(matching);
  wrongBalance.vimshottariDasha.birthMahadashaBalanceYears = 6.9;
  assert.equal(getAgeIndexedDashaTimeline(wrongBalance), null);

  const malformedLongitude = structuredClone(matching);
  malformedLongitude.planetaryPositions[0].longitude = 360;
  assert.equal(getAgeIndexedDashaTimeline(malformedLongitude), null);

  const duplicateMoon = structuredClone(matching);
  duplicateMoon.planetaryPositions.push(structuredClone(duplicateMoon.planetaryPositions[0]));
  assert.equal(getAgeIndexedDashaTimeline(duplicateMoon), null);

  const roundedUpperBoundary = fullAgeTimelineFixture(0, 1);
  roundedUpperBoundary.birthSummary = { moonNakshatra: { name: 'Bharani', lord: 'Venus' } };
  roundedUpperBoundary.vimshottariDasha.nakshatra = 'Bharani';
  roundedUpperBoundary.planetaryPositions = [{
    name: 'Moon', longitude: 13.33333, nakshatra: 'Bharani', nakshatraIndex: 2, nakshatraLord: 'Venus',
  }];
  assert.ok(getAgeIndexedDashaTimeline(roundedUpperBoundary), 'the rounded longitude just below 13⅓° can match the next Nakshatra');

  const legacyWithoutLongitude = structuredClone(matching);
  delete legacyWithoutLongitude.planetaryPositions[0].longitude;
  assert.ok(getAgeIndexedDashaTimeline(legacyWithoutLongitude), 'partial legacy Moon metadata remains eligible when available labels agree');
  const legacyWithoutMoon = structuredClone(matching);
  delete legacyWithoutMoon.planetaryPositions;
  assert.ok(getAgeIndexedDashaTimeline(legacyWithoutMoon), 'legacy snapshots with no returned Moon position remain eligible');
});

test('age-indexed timeline cross-checks returned birth balance and at-birth Mahadasha boundaries', () => {
  const matching = fullAgeTimelineFixture(1.234567);
  assert.ok(getAgeIndexedDashaTimeline(matching));

  const birthMs = Date.parse(matching.vimshottariDasha.ageIndexedTimeline.birthInstant);
  const periodAt = (periods, instantMs) => periods.find((period) => instantMs >= Date.parse(period.start) && instantMs < Date.parse(period.end));
  const birthMahadasha = periodAt(matching.vimshottariDasha.ageIndexedTimeline.periods, birthMs);
  const birthAntardasha = periodAt(birthMahadasha.antardashas, birthMs);
  const birthPratyantardasha = periodAt(birthAntardasha.pratyantardashas, birthMs);
  matching.vimshottariDasha.atBirth.antardasha = {
    lord: birthAntardasha.lord, start: birthAntardasha.start, end: birthAntardasha.end,
  };
  matching.vimshottariDasha.atBirth.pratyantardasha = {
    lord: birthPratyantardasha.lord, start: birthPratyantardasha.start, end: birthPratyantardasha.end,
  };
  assert.ok(getAgeIndexedDashaTimeline(matching), 'all returned birth subperiods agree with their nested timeline intervals');

  const wrongAntardasha = structuredClone(matching);
  wrongAntardasha.vimshottariDasha.atBirth.antardasha.end = new Date(
    Date.parse(wrongAntardasha.vimshottariDasha.atBirth.antardasha.end) + 1000,
  ).toISOString();
  assert.equal(getAgeIndexedDashaTimeline(wrongAntardasha), null);

  const wrongPratyantardasha = structuredClone(matching);
  wrongPratyantardasha.vimshottariDasha.atBirth.pratyantardasha.lord = 'Rahu';
  assert.equal(getAgeIndexedDashaTimeline(wrongPratyantardasha), null);

  const malformedPratyantardasha = structuredClone(matching);
  malformedPratyantardasha.vimshottariDasha.atBirth.pratyantardasha = { lord: birthPratyantardasha.lord };
  assert.equal(getAgeIndexedDashaTimeline(malformedPratyantardasha), null);

  const omittedLegacySubperiods = structuredClone(matching);
  delete omittedLegacySubperiods.vimshottariDasha.atBirth.antardasha;
  delete omittedLegacySubperiods.vimshottariDasha.atBirth.pratyantardasha;
  assert.ok(getAgeIndexedDashaTimeline(omittedLegacySubperiods), 'legacy snapshots without nested at-birth fields remain eligible');

  const exactBoundary = fullAgeTimelineFixture(0);
  const boundaryBirthMs = Date.parse(exactBoundary.vimshottariDasha.ageIndexedTimeline.birthInstant);
  const boundaryMaha = periodAt(exactBoundary.vimshottariDasha.ageIndexedTimeline.periods, boundaryBirthMs);
  const boundaryAntar = periodAt(boundaryMaha.antardashas, boundaryBirthMs);
  const boundaryPratyantar = periodAt(boundaryAntar.pratyantardashas, boundaryBirthMs);
  exactBoundary.vimshottariDasha.atBirth.antardasha = {
    lord: boundaryAntar.lord, start: boundaryAntar.start, end: boundaryAntar.end,
  };
  exactBoundary.vimshottariDasha.atBirth.pratyantardasha = {
    lord: boundaryPratyantar.lord, start: boundaryPratyantar.start, end: boundaryPratyantar.end,
  };
  assert.ok(getAgeIndexedDashaTimeline(exactBoundary), 'period selection uses the half-open interval at an exact birth boundary');

  const wrongBalance = structuredClone(matching);
  wrongBalance.vimshottariDasha.birthMahadashaBalanceYears = 4.9;
  assert.equal(getAgeIndexedDashaTimeline(wrongBalance), null);

  const wrongBirthBoundary = structuredClone(matching);
  wrongBirthBoundary.vimshottariDasha.atBirth.mahadasha.end = new Date(
    Date.parse(wrongBirthBoundary.vimshottariDasha.atBirth.mahadasha.end) + 1000,
  ).toISOString();
  assert.equal(getAgeIndexedDashaTimeline(wrongBirthBoundary), null);

  const legacy = structuredClone(matching);
  delete legacy.vimshottariDasha.birthMahadashaBalanceYears;
  delete legacy.vimshottariDasha.atBirth;
  assert.ok(getAgeIndexedDashaTimeline(legacy), 'missing legacy birth metadata does not invalidate the returned timeline');
});

test('current Dasha stack reconciles to the explicit age-indexed schedule at asOf and preserves legacy omissions', () => {
  const makeAt = (asOfMs) => {
    const dasha = fullAgeTimelineFixture(0, 0).vimshottariDasha;
    const at = (periods) => periods.find((period) => asOfMs >= Date.parse(period.start) && asOfMs < Date.parse(period.end)) || null;
    const mahadasha = at(dasha.ageIndexedTimeline.periods);
    const antardasha = at(mahadasha?.antardashas || []);
    const pratyantardasha = at(antardasha?.pratyantardashas || []);
    assert.ok(mahadasha && antardasha && pratyantardasha);
    const publicPeriod = ({ lord, start, end }) => ({ lord, start, end });
    dasha.asOf = new Date(asOfMs).toISOString();
    dasha.calculationConvention = 'Vimshottari 120-year cycle; year = 365.2425 days; synthetic fixture.';
    dasha.current = {
      mahadasha: publicPeriod(mahadasha),
      antardasha: publicPeriod(antardasha),
      pratyantardasha: publicPeriod(pratyantardasha),
    };
    return dasha;
  };

  const birthMs = Date.parse('2000-01-01T00:00:00.000Z');
  const exactBoundary = makeAt(birthMs);
  assert.equal(inspectVimshottariDashaSnapshot(exactBoundary, new Date(birthMs)).status, 'valid', 'half-open intervals select the period beginning at birth');

  const asOfMs = birthMs + 86400000;
  const matching = makeAt(asOfMs);
  assert.equal(inspectVimshottariDashaSnapshot(matching, new Date(asOfMs)).status, 'valid');

  const shiftedCurrent = structuredClone(matching);
  for (const key of ['start', 'end']) {
    shiftedCurrent.current.pratyantardasha[key] = new Date(Date.parse(shiftedCurrent.current.pratyantardasha[key]) + 1000).toISOString();
  }
  const mismatch = inspectVimshottariDashaSnapshot(shiftedCurrent, new Date(asOfMs));
  assert.equal(mismatch.status, 'unverifiable');
  assert.equal(mismatch.reason, 'current_schedule_mismatch', 'a same-duration current period must match the returned schedule boundaries exactly');

  const withoutTimeline = structuredClone(shiftedCurrent);
  delete withoutTimeline.ageIndexedTimeline;
  assert.equal(inspectVimshottariDashaSnapshot(withoutTimeline, new Date(asOfMs)).status, 'valid', 'legacy snapshots without the optional schedule retain existing checks');

  const withoutConvention = structuredClone(shiftedCurrent);
  delete withoutConvention.calculationConvention;
  assert.equal(inspectVimshottariDashaSnapshot(withoutConvention, new Date(asOfMs)).status, 'valid', 'legacy snapshots without an explicit convention retain existing checks');

  const malformedTimeline = structuredClone(matching);
  malformedTimeline.ageIndexedTimeline.periods = [];
  const invalidSchedule = inspectVimshottariDashaSnapshot(malformedTimeline, new Date(asOfMs));
  assert.equal(invalidSchedule.status, 'unverifiable');
  assert.equal(invalidSchedule.reason, 'invalid_timeline_at_as_of');
});

test('age-indexed Vimshottari projection accepts a complete 9-period cycle ending exactly at age 120', () => {
  const data = fullAgeTimelineFixture(0);
  const timeline = getAgeIndexedDashaTimeline(data);
  assert.ok(timeline);
  assert.equal(timeline.periods.length, 9);
  assert.equal(timeline.periods[0].ageStartYears, 0);
  assert.equal(timeline.periods.at(-1).ageEndYears, 120);
  assert.equal(timeline.periods.at(-1).endsAfterHorizon, false);
  assert.equal(timeline.periods.at(-1).end, new Date(Date.parse(timeline.birthInstant) + 120 * dashaYearMs).toISOString());
});

test('age-indexed Vimshottari projection rejects discontinuities and inconsistent birth/horizon ages', () => {
  const broken = fullAgeTimelineFixture();
  broken.vimshottariDasha.ageIndexedTimeline.periods[1].start = '2020-01-01T00:00:00.000Z';
  assert.equal(getAgeIndexedDashaTimeline(broken), null);

  const wrongAge = fullAgeTimelineFixture();
  wrongAge.vimshottariDasha.ageIndexedTimeline.periods[0].ageEndYears += 0.1;
  assert.equal(getAgeIndexedDashaTimeline(wrongAge), null);

  const wrongRole = fullAgeTimelineFixture();
  wrongRole.vimshottariDasha.ageIndexedTimeline.periods[0].antardashas[0].pratyantardashas[0].lord = 'Pluto';
  assert.equal(getAgeIndexedDashaTimeline(wrongRole), null);

  const missingAntar = fullAgeTimelineFixture();
  missingAntar.vimshottariDasha.ageIndexedTimeline.periods[1].antardashas.splice(4, 1);
  assert.equal(getAgeIndexedDashaTimeline(missingAntar), null);

  const reorderedAntar = fullAgeTimelineFixture();
  reorderedAntar.vimshottariDasha.ageIndexedTimeline.periods[1].antardashas.reverse();
  assert.equal(getAgeIndexedDashaTimeline(reorderedAntar), null);

  const missingPratyantar = fullAgeTimelineFixture();
  missingPratyantar.vimshottariDasha.ageIndexedTimeline.periods[1].antardashas[0].pratyantardashas.splice(3, 1);
  assert.equal(getAgeIndexedDashaTimeline(missingPratyantar), null);
});
