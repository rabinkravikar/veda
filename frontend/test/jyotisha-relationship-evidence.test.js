import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildJyotishaRelationshipEvidence, RELATIONSHIP_EVIDENCE_HOUSES } from '../src/utils/jyotisha-relationship-evidence.js';

const RASHIS = ['Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya', 'Tula', 'Vrischika', 'Dhanu', 'Makara', 'Kumbha', 'Meena'];
const RASHI_LORDS = ['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter'];
const PLANETS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
const NAKSHATRAS = ['Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha', 'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishtha', 'Shatabhisha', 'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati'];
const DEGREES = [29.125, 12.5, 8.75, 17.25, 2.5, 21.125, 4.75, 28.9, 1.1];
const longitudeFor = (signIndex, degree) => signIndex * 30 + degree;
const nakshatraFor = (longitude) => {
  const span = 360 / 27;
  const index = Math.min(26, Math.floor(longitude / span));
  return { name: NAKSHATRAS[index], pada: Math.floor((longitude - index * span) / (span / 4)) + 1 };
};

const planetaryPositions = () => PLANETS.map((name, index) => {
  const signIndex = index;
  const longitude = longitudeFor(signIndex, DEGREES[index]);
  const nakshatra = nakshatraFor(longitude);
  return { name, longitude, signIndex, sign: RASHIS[signIndex], degreeInSign: DEGREES[index], signLord: RASHI_LORDS[signIndex], nakshatra: nakshatra.name, pada: nakshatra.pada, house: signIndex + 1 };
});

const chartFor = (division, offset = 0) => {
  const planetSigns = new Map(PLANETS.map((planet, index) => [planet, (index + offset) % 12]));
  return {
    division,
    ascendantSignIndex: 0,
    ascendantSign: RASHIS[0],
    houses: RASHIS.map((sign, index) => ({ house: index + 1, signIndex: index, sign, isLagna: index === 0, planets: PLANETS.filter((planet) => planetSigns.get(planet) === index) })),
    placements: PLANETS.map((planet) => ({ planet, sign: RASHIS[planetSigns.get(planet)] })),
  };
};
const period = (lord, start, end) => ({ lord, start, end });
const stack = (maha, mahaStart, mahaEnd, antar, antarStart, antarEnd, sub, subStart, subEnd) => ({
  mahadasha: period(maha, mahaStart, mahaEnd),
  antardasha: period(antar, antarStart, antarEnd),
  pratyantardasha: period(sub, subStart, subEnd),
});
const validTransits = () => ({
  calculatedAt: '2026-12-08T12:00:00.000Z',
  positions: PLANETS.map((name, index) => {
    const longitude = 1.25 + index * 41.25;
    const signIndex = Math.floor(longitude / 30);
    return { name, longitude, signIndex, sign: RASHIS[signIndex], degreeInSign: Math.round((longitude - signIndex * 30) * 1000) / 1000 };
  }),
});
const validData = () => {
  const now = Date.now();
  const utc = (offset) => new Date(now + offset).toISOString();
  return {
  birthSummary: { birthDate: '2000-01-01', timeZone: 'UTC' },
  planetaryPositions: planetaryPositions(),
  d1Chart: chartFor('D1'),
  d9Chart: chartFor('D9', 3),
  d10Chart: chartFor('D10', 5),
  vimshottariDasha: {
    asOf: utc(-60_000),
    birthMahadashaLord: 'Venus',
    birthMahadashaBalanceYears: 5.5,
    atBirth: stack('Venus', '2000-01-01T00:00:00.000Z', '2020-01-01T00:00:00.000Z', 'Sun', '2000-01-01T00:00:00.000Z', '2002-01-01T00:00:00.000Z', 'Mars', '2000-01-01T00:00:00.000Z', '2001-01-01T00:00:00.000Z'),
    current: stack('Jupiter', '2024-01-01T00:00:00.000Z', '2040-01-01T00:00:00.000Z', 'Mars', utc(-86_400_000), utc(86_400_000), 'Venus', utc(-3_600_000), utc(3_600_000)),
    upcomingMahadashas: [period('Jupiter', '2024-01-01T00:00:00.000Z', '2040-01-01T00:00:00.000Z'), period('Saturn', '2040-01-01T00:00:00.000Z', '2059-01-01T00:00:00.000Z')],
  },
  currentTransits: validTransits(),
  };
};

test('relationship evidence maps only requested D1 houses and returned sign lords/occupants', () => {
  const evidence = buildJyotishaRelationshipEvidence(validData());
  assert.deepEqual(RELATIONSHIP_EVIDENCE_HOUSES, [2, 5, 7, 8, 11]);
  assert.deepEqual(evidence.houses.map(({ house }) => house), RELATIONSHIP_EVIDENCE_HOUSES);
  assert.deepEqual(evidence.houses.map(({ house, sign, lord }) => [house, sign, lord]), [
    [2, 'Vrishabha', 'Venus'],
    [5, 'Simha', 'Sun'],
    [7, 'Tula', 'Venus'],
    [8, 'Vrischika', 'Mars'],
    [11, 'Kumbha', 'Saturn'],
  ]);
  assert.deepEqual(evidence.houses.map(({ planets }) => planets), [['Moon'], ['Jupiter'], ['Saturn'], ['Rahu'], []]);
  assert.equal(evidence.d1Available, true);
  assert.equal(evidence.d9Available, true);
  assert.deepEqual(evidence.charts.map(({ division }) => division), ['D1', 'D9']);
  assert.ok(evidence.planets.some((item) => item.planet === 'Venus'));
  assert.ok(evidence.planets.some((item) => item.planet === 'Jupiter'));
  assert.ok(evidence.planets.find((item) => item.planet === 'Jupiter').placements.some((item) => item.division === 'D9'));
});

test('Darakaraka comes only from the returned validated seven-graha numeric ranking', () => {
  const evidence = buildJyotishaRelationshipEvidence(validData());
  assert.deepEqual(evidence.darakaraka, { planet: 'Jupiter', sign: 'Simha', degreeInSign: 2.5, house: 5 });
  assert.match(evidence.darakarakaConvention, /Rahu and Ketu are excluded/);
  assert.deepEqual(evidence.upapadaLagna, { available: false, value: null, reason: 'Upapada Lagna is not returned or calculated by this build.' });
  assert.deepEqual(evidence.marriageTiming, { available: false, reason: 'No relationship-specific timing or marriage-event window is calculated.' });
  assert.match(evidence.yogaStatus, /Not calculated/);

  const withoutPositions = validData();
  delete withoutPositions.planetaryPositions;
  withoutPositions.upapadaLagna = { sign: 'Karka', house: 4 };
  const missing = buildJyotishaRelationshipEvidence(withoutPositions);
  assert.equal(missing.darakaraka, null);
  assert.equal(missing.upapadaLagna.value, null, 'unrecognized input cannot be presented as a returned Upapada');
});

test('Dasha and transit evidence shows only validated returned periods and linked snapshot positions', () => {
  const evidence = buildJyotishaRelationshipEvidence(validData());
  assert.equal(evidence.dasha.current.mahadasha.lord, 'Jupiter');
  assert.equal(evidence.dasha.current.antardasha.lord, 'Mars');
  assert.deepEqual(evidence.dasha.upcomingMahadashas.map(({ lord }) => lord), ['Saturn']);
  assert.equal(evidence.currentTransitSnapshot.calculatedAt, '2026-12-08T12:00:00.000Z');
  assert.ok(evidence.currentTransitSnapshot.positions.some(({ name }) => name === 'Venus'));
  assert.ok(evidence.currentTransitSnapshot.positions.some(({ name }) => name === 'Jupiter'));
  assert.equal(evidence.currentTransitSnapshot.positions.some(({ name }) => name === 'Ketu'), false);
  assert.equal(evidence.marriageTiming.available, false, 'returned Dasha dates do not imply relationship timing');
});

test('malformed natal positions fail closed while independently validated D1 house evidence remains', () => {
  const data = validData();
  data.planetaryPositions[0].nakshatra = 'Invented';
  const evidence = buildJyotishaRelationshipEvidence(data);
  assert.equal(evidence.d1Available, true);
  assert.equal(evidence.houses.length, 5);
  assert.equal(evidence.planetaryPositionsAvailable, false);
  assert.equal(evidence.planets.find((item) => item.planet === 'Sun').natal, null);
});

test('missing or malformed chart, Dasha and transit data stay unavailable without inferred replacements', () => {
  const data = validData();
  delete data.d9Chart;
  data.d1Chart.houses[0].signIndex = 4;
  delete data.vimshottariDasha;
  data.currentTransits.positions.pop();
  const evidence = buildJyotishaRelationshipEvidence(data);
  assert.equal(evidence.d1Available, false);
  assert.equal(evidence.d9Available, false);
  assert.deepEqual(evidence.houses, []);
  assert.deepEqual(evidence.charts, []);
  assert.equal(evidence.dasha, null);
  assert.equal(evidence.currentTransitSnapshot, null);
  assert.deepEqual(evidence.darakaraka, { planet: 'Jupiter', sign: 'Simha', degreeInSign: 2.5, house: 5 }, 'a valid seven-graha ranking can be returned without a validated divisional layout');
  assert.deepEqual(evidence.upapadaLagna, { available: false, value: null, reason: 'Upapada Lagna is not returned or calculated by this build.' });
});
