import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildJyotishaReportPreview,
  getJyotishaReportCopy,
  JYOTISHA_REPORT_LANGUAGES,
  JYOTISHA_REPORT_UNAVAILABLE_SECTIONS,
  localizeReportText,
} from '../src/utils/jyotisha-report-preview.js';
import { calculateVedicKundali } from '../../backend/src/services/jyotisha.service.js';
import { createJyotishaReportCapabilitySnapshot, JYOTISHA_REPORT_CAPABILITY_VERSION } from '../../shared/jyotisha-report-capabilities.js';
import { calculateYoginiDashaFacts } from '../../shared/yogini-dasha.js';
import { calculateAshtottariDashaFacts, LEGACY_ASHTOTTARI_DASHA_RULE_VERSION } from '../../shared/ashtottari-dasha.js';
import { buildParashariDignityFacts } from '../../shared/jyotisha-planetary-dignity.js';
import { calculateParashariCharaDashaSignOrder } from '../../shared/jyotisha-chara-dasha.js';
import { VIMSHOTTARI_CYCLE_YEARS, VIMSHOTTARI_YEARS } from '../../shared/vimshottari-dasha.js';

const chartSignOrder = ['Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya', 'Tula', 'Vrischika', 'Dhanu', 'Makara', 'Kumbha', 'Meena'];
const chartPlanetOrder = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
const chartFor = (division) => ({
  division,
  ascendantSignIndex: 0,
  ascendantSign: chartSignOrder[0],
  ascendantDegreeInVarga: 12.34,
  houses: chartSignOrder.map((sign, index) => ({ house: index + 1, signIndex: index, sign, isLagna: index === 0, planets: chartPlanetOrder[index] ? [chartPlanetOrder[index]] : [], extra: 'strip me' })),
  placements: [{ planet: 'Sun', longitude: 111, interpretation: 'must not be shown' }],
  extra: 'strip me',
});
const vargaOrder = ['D1', 'D2', 'D3', 'D4', 'D7', 'D9', 'D10', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60'];
const sample = {
  birthSummary: {
    name: 'Example',
    gender: 'female',
    birthDateOriginal: '1990-01-02',
    birthDateCalendar: 'ad',
    birthDateGregorian: '1990-01-02',
    birthDateBikramSambat: '2046-09-18',
    birthDateConversionStatus: 'converted',
    birthDateConversionSource: '@sbmdkl/nepali-date-converter 2.0.5',
    localBirthTime: '06:30',
    city: 'Kathmandu',
    country: 'Nepal',
    coordinates: { latitude: 27.7172, longitude: 85.324 },
    timeZone: 'Asia/Kathmandu',
    ayanamsha: { name: 'Lahiri approximation', degrees: 23.8 },
    lagna: { sign: 'Aries', degreeInSign: 12.3, nakshatra: 'Ashwini', pada: 4 },
    moonRashi: 'Taurus',
    moonNakshatra: { name: 'Rohini', pada: 2 },
    untrustedExtra: 'must not enter the preview',
  },
  d1Chart: chartFor('D1'),
  planetaryPositions: [{
    name: 'Sun', longitude: 280.5, sign: 'Capricorn', degreeInSign: 10.5,
    nakshatra: 'Shravana', pada: 1, house: 10, motionDirection: 'retrograde', dailyMotionDegPerDay: -0.716852,
    vargottama: true, dignity: 'invented-field', motionExtra: 'must be stripped', extra: 'must be stripped',
  }],
};
const transitPlanets = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
const validCurrentTransits = () => ({
  calculatedAt: '2026-12-08T12:00:00.000Z',
  positions: transitPlanets.map((name, index) => {
    const longitude = 1.25 + index * 41.25;
    const signIndex = Math.floor(longitude / 30);
    const dailyMotionDegPerDay = index === 1 ? 0 : index === 6 ? -0.055555 : 0.123456;
    return {
      name, longitude, signIndex, sign: chartSignOrder[signIndex],
      degreeInSign: Math.round((longitude - signIndex * 30) * 1000) / 1000,
      motionDirection: dailyMotionDegPerDay < 0 ? 'retrograde' : 'direct', dailyMotionDegPerDay,
      nakshatra: 'untrusted detail', interpretation: 'must not be shown',
    };
  }),
  note: 'untrusted note',
});
const validNatalPositions = () => calculateVedicKundali({
  dateOfBirth: '1996-04-14', exactBirthTime: '07:30', birthCountry: 'Nepal', birthCity: 'Kathmandu',
  latitude: 27.7172, longitude: 85.324, elevationMeters: 1400, timeZone: 'Asia/Kathmandu',
}, new Date('2026-12-08T00:00:00.000Z')).featureData.planetaryPositions;
const bavTotals = { Sun: 48, Moon: 49, Mars: 39, Mercury: 54, Jupiter: 56, Venus: 52, Saturn: 39 };
const signOrder = chartSignOrder;
const validAshtakavarga = () => {
  const bhinnaAshtakavarga = Object.entries(bavTotals).map(([planet, total], rowIndex) => {
    const bySign = Array(12).fill(Math.floor(total / 12));
    for (let index = 0; index < total % 12; index += 1) bySign[(index + rowIndex) % 12] += 1;
    return { planet, total, bySign, contributors: [{ name: 'unneeded extra' }], interpretation: 'must not be shown' };
  });
  const savBySign = Array.from({ length: 12 }, (_, index) => bhinnaAshtakavarga.reduce((sum, row) => sum + row.bySign[index], 0));
  return {
    version: 'parashari-sign-based-bav-v1-house4-variant',
    signOrder,
    bhinnaAshtakavarga,
    sarvashtakavarga: { total: 337, bySign: savBySign, extra: 'strip me' },
    predictions: 'must not be shown',
  };
};

test('Section 1 uses returned birth and chart values and strips unrelated calculation fields', () => {
  const report = buildJyotishaReportPreview(sample, { calculationMethod: 'Drik-style local approximation' }, '2026-12-08T12:00:00.000Z');
  assert.equal(report.status, 'partial');
  assert.equal(report.generatedAt, '2026-12-08T12:00:00.000Z');
  assert.equal(report.calculationMethod, 'Drik-style local approximation');
  assert.equal(report.birth.gender, 'female', 'recognized gender remains optional birth metadata');
  assert.equal(getJyotishaReportCopy('en').gender, 'Gender (user-provided metadata)');
  assert.equal(getJyotishaReportCopy('ne').gender, 'लिङ्ग (प्रयोगकर्ताले दिएको मेटाडेटा)');
  assert.equal(report.birth.bikramSambatDate, '2046-09-18');
  assert.equal(report.birth.conversionSource, '@sbmdkl/nepali-date-converter 2.0.5');
  assert.deepEqual(report.birth.coordinates, { latitude: 27.7172, longitude: 85.324 });
  assert.equal(report.hasD1Chart, true);
  assert.deepEqual(report.divisionalCharts.map((chart) => chart.division), ['D1']);
  assert.deepEqual(report.divisionalChartAvailability, { count: 1, total: 16, complete: false });
  assert.equal(report.unavailableSections.some((section) => section.number === 2), false);
  assert.deepEqual(report.planetaryPositions, [], 'a one-planet, internally inconsistent fixture is omitted as a whole');
  assert.equal('untrustedExtra' in report.birth, false);
  assert.equal('predictions' in report, false);
  assert.equal('remedies' in report, false);
});

test('report preview fails closed for an unrecognized gender value', () => {
  const report = buildJyotishaReportPreview({
    ...sample,
    birthSummary: { ...sample.birthSummary, gender: 'untrusted-value' },
  }, {});
  assert.equal(report.birth.gender, null);
});

test('natal positions require a complete consistent nine-planet set and retain only assigned fields', () => {
  const source = validNatalPositions();
  Object.assign(source[0], {
    vargottama: true, dignity: 'invented-field', motionExtra: 'must be stripped', extra: 'must be stripped',
  });
  const report = buildJyotishaReportPreview({ planetaryPositions: source }, {});
  assert.equal(report.planetaryPositions.length, 9);
  assert.deepEqual([...report.planetaryPositions.map(({ name }) => name)].sort(), [...chartPlanetOrder].sort());
  const firstSource = source[0];
  const firstPreview = report.planetaryPositions.find(({ name }) => name === firstSource.name);
  assert.deepEqual(firstPreview, {
    name: firstSource.name,
    longitude: firstSource.longitude,
    sign: firstSource.sign,
    degreeInSign: firstSource.degreeInSign,
    nakshatra: firstSource.nakshatra,
    pada: firstSource.pada,
    house: firstSource.house,
    motionDirection: firstSource.motionDirection,
    dailyMotionDegPerDay: firstSource.dailyMotionDegPerDay,
  });
  assert.equal('signIndex' in firstPreview, false);
  assert.equal('nakshatraIndex' in firstPreview, false);
  assert.equal('extra' in firstPreview, false);
  assert.equal('dignity' in firstPreview, false);
  assert.equal('motionExtra' in firstPreview, false);
  assert.equal('vargottama' in firstPreview, false, 'a client claim is ignored without validated D1/D9 charts');

  const longitudeOnly = validNatalPositions().map(({ name, longitude }) => ({ name, longitude }));
  const assignedFieldReport = buildJyotishaReportPreview({ planetaryPositions: longitudeOnly }, {});
  assert.equal(assignedFieldReport.planetaryPositions.length, 9);
  assert.deepEqual(assignedFieldReport.planetaryPositions[0], longitudeOnly[0], 'a report assignment may expose longitude without other position fields');

  const longitudeAndPada = validNatalPositions().map(({ name, longitude, pada }) => ({ name, longitude, pada }));
  assert.equal(buildJyotishaReportPreview({ planetaryPositions: longitudeAndPada }, {}).planetaryPositions.length, 9);
  longitudeAndPada[0].pada = (longitudeAndPada[0].pada % 4) + 1;
  assert.deepEqual(buildJyotishaReportPreview({ planetaryPositions: longitudeAndPada }, {}).planetaryPositions, [], 'a visible pada must agree with its visible longitude');

  const malformedCases = [
    ['incomplete planet set', (positions) => positions.pop()],
    ['unknown planet', (positions) => { positions[0].name = 'Pluto'; }],
    ['duplicate planet', (positions) => { positions[1].name = positions[0].name; }],
    ['longitude out of range', (positions) => { positions[0].longitude = 360; }],
    ['inconsistent sign and longitude', (positions) => { positions[0].longitude = (positions[0].longitude + 10) % 360; }],
    ['inconsistent sign index', (positions) => { positions[0].signIndex = 12; }],
    ['inconsistent within-sign degree', (positions) => { positions[0].degreeInSign = (positions[0].degreeInSign + 7) % 30; }],
    ['unknown nakshatra', (positions) => { positions[0].nakshatra = 'Invented'; }],
    ['nakshatra does not match longitude', (positions) => {
      const alternative = positions[0].nakshatra === 'Ashwini' ? { name: 'Bharani', index: 2 } : { name: 'Ashwini', index: 1 };
      positions[0].nakshatra = alternative.name;
      positions[0].nakshatraIndex = alternative.index;
    }],
    ['pada out of range', (positions) => { positions[0].pada = 5; }],
    ['house out of range', (positions) => { positions[0].house = 13; }],
  ];
  for (const [label, corrupt] of malformedCases) {
    const positions = validNatalPositions();
    corrupt(positions);
    const invalid = buildJyotishaReportPreview({ planetaryPositions: positions }, {});
    assert.deepEqual(invalid.planetaryPositions, [], label);
  }
});

test('recipient report preview includes only validated projected dignity categories', () => {
  const positions = validNatalPositions();
  const facts = buildParashariDignityFacts(positions);
  assert.equal(facts.length, 7);
  const unselected = buildJyotishaReportPreview({ planetaryPositions: positions }, {});
  assert.equal(unselected.planetaryDignity, null, 'raw positions do not implicitly enable the independently controlled category field');

  const selected = buildJyotishaReportPreview({ planetaryPositions: positions, planetaryDignity: facts }, {});
  assert.deepEqual(selected.planetaryDignity, facts);
  assert.ok(selected.planetaryDignity.every((item) => Object.keys(item).sort().join(',') === 'category,name'));

  const invalid = buildJyotishaReportPreview({ planetaryDignity: facts.slice(1) }, {});
  assert.equal(invalid.planetaryDignity, null, 'incomplete projected field fails closed');
  const injected = buildJyotishaReportPreview({ planetaryDignity: facts.map((item) => ({ ...item, longitude: 12 })) }, {});
  assert.ok(injected.planetaryDignity.every((item) => !Object.hasOwn(item, 'longitude')), 'extra raw position fields are stripped');
});

test('Section 7 shows only the validated server-returned current sidereal snapshot', () => {
  const source = validCurrentTransits();
  source.positions.reverse();
  const report = buildJyotishaReportPreview({ ...sample, currentTransits: source }, {}, '2026-12-08T12:05:00.000Z');
  assert.equal(report.currentTransitSnapshot.calculatedAt, '2026-12-08T12:00:00.000Z');
  assert.deepEqual(report.currentTransitSnapshot.positions.map(({ name }) => name), transitPlanets);
  assert.deepEqual(report.currentTransitSnapshot.positions[0], {
    name: 'Sun', longitude: 1.25, sign: 'Mesha', degreeInSign: 1.25,
    motionDirection: 'direct', dailyMotionDegPerDay: 0.123456,
  });
  assert.equal(report.currentTransitSnapshot.positions[1].dailyMotionDegPerDay, 0, 'zero is a finite returned estimate');
  assert.deepEqual(report.currentTransitSnapshot.wholeSignReferenceSigns, { lagna: 'Mesha', moon: 'Vrishabha' });
  assert.deepEqual(report.currentTransitSnapshot.wholeSignHousePlacements, [
    { name: 'Sun', fromLagna: 1, fromMoon: 12 },
    { name: 'Moon', fromLagna: 2, fromMoon: 1 },
    { name: 'Mars', fromLagna: 3, fromMoon: 2 },
    { name: 'Mercury', fromLagna: 5, fromMoon: 4 },
    { name: 'Jupiter', fromLagna: 6, fromMoon: 5 },
    { name: 'Venus', fromLagna: 7, fromMoon: 6 },
    { name: 'Saturn', fromLagna: 9, fromMoon: 8 },
    { name: 'Rahu', fromLagna: 10, fromMoon: 9 },
    { name: 'Ketu', fromLagna: 12, fromMoon: 11 },
  ]);
  assert.deepEqual(report.currentTransitSnapshot.saturnMoonClassification, {
    status: 'dhaiya',
    relativeHouse: 8,
    natalMoonSign: 'Vrishabha',
    saturnSign: 'Dhanu',
    label: {
      en: 'Dhaiya sign-count: Saturn in Dhanu is 8th from natal Moon Vrishabha.',
      ne: 'ढैय्या राशि-गणना: जन्म चन्द्र राशि Vrishabha बाट शनि Dhanu ८औँ राशिमा।',
    },
  });
  assert.equal('note' in report.currentTransitSnapshot, false);
  assert.equal('nakshatra' in report.currentTransitSnapshot.positions[0], false);
  assert.equal(report.unavailableSections.some((section) => section.number === 7), false);
  assert.equal(report.predictions, undefined);
});

test('Section 7 preserves only allowed finite motion values without invalidating the transit snapshot', () => {
  const source = validCurrentTransits();
  source.positions[0].dailyMotionDegPerDay = Number.NaN;
  delete source.positions[1].dailyMotionDegPerDay;
  source.positions[2].motionDirection = 'stationary';
  const report = buildJyotishaReportPreview({ currentTransits: source }, {});
  const positions = report.currentTransitSnapshot.positions;
  assert.equal(positions.length, 9);
  assert.equal(Object.hasOwn(positions[0], 'dailyMotionDegPerDay'), false, 'non-finite speed is omitted');
  assert.equal(Object.hasOwn(positions[1], 'dailyMotionDegPerDay'), false, 'missing speed is omitted');
  assert.equal(Object.hasOwn(positions[2], 'motionDirection'), false, 'unrecognized motion direction is stripped');
  assert.equal(positions[2].dailyMotionDegPerDay, 0.123456, 'a finite speed remains available independently of an invalid direction label');
});

test('Section 7 withholds house numbers unless both validated D1 references and a validated transit snapshot exist', () => {
  const transits = validCurrentTransits();
  const withoutD1 = buildJyotishaReportPreview({ currentTransits: transits }, {});
  assert.equal(withoutD1.currentTransitSnapshot.positions.length, 9, 'validated transit signs remain visible without a D1 chart');
  assert.equal(withoutD1.currentTransitSnapshot.wholeSignHousePlacements, null);
  assert.equal(withoutD1.currentTransitSnapshot.wholeSignReferenceSigns, null);
  assert.equal(withoutD1.currentTransitSnapshot.saturnMoonClassification, null);

  const invalidD1 = chartFor('D1');
  invalidD1.houses[0].signIndex = 3;
  const withInvalidD1 = buildJyotishaReportPreview({ d1Chart: invalidD1, currentTransits: transits }, {});
  assert.equal(withInvalidD1.hasD1Chart, false);
  assert.equal(withInvalidD1.currentTransitSnapshot.wholeSignHousePlacements, null);
  assert.equal(withInvalidD1.currentTransitSnapshot.saturnMoonClassification, null);

  const missingMoon = chartFor('D1');
  missingMoon.houses[1].planets = [];
  const withoutMoonReference = buildJyotishaReportPreview({ d1Chart: missingMoon, currentTransits: transits }, {});
  assert.equal(withoutMoonReference.hasD1Chart, false);
  assert.equal(withoutMoonReference.currentTransitSnapshot.wholeSignHousePlacements, null);
  assert.equal(withoutMoonReference.currentTransitSnapshot.saturnMoonClassification, null);

  transits.positions[0].sign = 'Kumbha';
  const malformedTransit = buildJyotishaReportPreview({ d1Chart: chartFor('D1'), currentTransits: transits }, {});
  assert.equal(malformedTransit.currentTransitSnapshot, null);
  assert.equal(malformedTransit.unavailableSections.find((section) => section.number === 7).status, 'invalid_data');
});

test('Section 7 fails closed for absent, malformed, inconsistent, duplicate, or incomplete transit data', () => {
  const absent = buildJyotishaReportPreview(sample, {});
  assert.equal(absent.currentTransitSnapshot, null);
  assert.equal(absent.unavailableSections.find((section) => section.number === 7).status, 'not_returned');

  const invalidTimestamp = validCurrentTransits();
  invalidTimestamp.calculatedAt = '2026-12-08';
  const incomplete = validCurrentTransits();
  incomplete.positions.pop();
  const duplicate = validCurrentTransits();
  duplicate.positions[1].name = duplicate.positions[0].name;
  const unknownPlanet = validCurrentTransits();
  unknownPlanet.positions[0].name = 'Pluto';
  const invalidLongitude = validCurrentTransits();
  invalidLongitude.positions[0].longitude = 360;
  const inconsistentSign = validCurrentTransits();
  inconsistentSign.positions[0].sign = 'Kumbha';
  const inconsistentDegree = validCurrentTransits();
  inconsistentDegree.positions[0].degreeInSign = 29;

  for (const currentTransits of [invalidTimestamp, incomplete, duplicate, unknownPlanet, invalidLongitude, inconsistentSign, inconsistentDegree]) {
    const report = buildJyotishaReportPreview({ ...sample, currentTransits }, {});
    assert.equal(report.currentTransitSnapshot, null);
    assert.equal(report.unavailableSections.find((section) => section.number === 7).status, 'invalid_data');
  }
});

test('Vargottama is derived only from validated D1 and D9 signs', () => {
  const d9 = chartFor('D9');
  d9.houses[0].planets = [];
  d9.houses[1].planets.push('Sun');
  const report = buildJyotishaReportPreview({
    d1Chart: chartFor('D1'),
    d9Chart: d9,
    planetaryPositions: validNatalPositions(),
  }, {});
  assert.deepEqual(report.planetaryPositions.filter(({ name }) => ['Sun', 'Moon'].includes(name)).map(({ name, vargottama }) => [name, vargottama]), [
    ['Sun', false],
    ['Moon', true],
  ]);

  const invalidD9 = chartFor('D9');
  invalidD9.houses[0].signIndex = 4;
  const withoutValidatedD9 = buildJyotishaReportPreview({
    d1Chart: chartFor('D1'),
    d9Chart: invalidD9,
    planetaryPositions: validNatalPositions(),
  }, {});
  assert.equal(withoutValidatedD9.planetaryPositions.find(({ name }) => name === 'Sun').vargottama, undefined);
});

test('Section 10 ranks the seven classical grahas from returned within-sign longitudes only', () => {
  const positions = [
    ['Sun', 29.125], ['Moon', 12.5], ['Mars', 8.75], ['Mercury', 17.25],
    ['Jupiter', 2.5], ['Venus', 21.125], ['Saturn', 4.75], ['Rahu', 28.9], ['Ketu', 1.1],
  ].map(([name, longitude], index) => ({
    name,
    longitude,
    sign: chartSignOrder[Math.floor(longitude / 30)],
    house: index + 1,
    dignity: 'untrusted claim',
  }));
  const report = buildJyotishaReportPreview({ planetaryPositions: positions }, {});
  assert.deepEqual(report.charaKarakas.map(({ role, planet }) => [role.key, planet]), [
    ['Atmakaraka', 'Sun'],
    ['Amatyakaraka', 'Venus'],
    ['Bhratrikaraka', 'Mercury'],
    ['Matrikaraka', 'Moon'],
    ['Putrakaraka', 'Mars'],
    ['Gnatikaraka', 'Saturn'],
    ['Darakaraka', 'Jupiter'],
  ]);
  assert.equal(report.charaKarakas[0].degreeInSign, 29.125);
  assert.equal(report.charaKarakas[0].sign, 'Mesha');
  assert.equal(report.charaKarakas[0].house, 1);
  assert.equal(report.charaKarakas.some((item) => item.planet === 'Rahu' || item.planet === 'Ketu'), false);
  assert.equal(report.unavailableSections.some((section) => section.number === 10), false);
  assert.equal(report.interpretations, undefined);
  assert.ok(getJyotishaReportCopy('en').charaLimitation.includes('Rahu and Ketu are excluded'));
  assert.ok(getJyotishaReportCopy('ne').charaLimitation.includes('राहु र केतु'));
});

test('Section 10 validates a selected numeric Chara field when raw planetary positions are withheld', () => {
  const positions = [
    ['Sun', 29.125], ['Moon', 12.5], ['Mars', 8.75], ['Mercury', 17.25],
    ['Jupiter', 2.5], ['Venus', 21.125], ['Saturn', 4.75],
  ].map(([name, longitude]) => ({ name, longitude, sign: 'Mesha', house: 1 }));
  const selectedRanking = buildJyotishaReportPreview({ planetaryPositions: positions }, {}).charaKarakas;
  const assigned = buildJyotishaReportPreview({ charaKarakas: selectedRanking }, {});
  assert.equal(assigned.charaKarakas.length, 7);
  assert.equal(assigned.planetaryPositions.length, 0, 'the ranking does not require or expose raw planetary-position rows');
  assert.deepEqual(assigned.charaKarakas[0], {
    planet: 'Sun', sign: 'Mesha', degreeInSign: 29.125, house: 1,
    role: { key: 'Atmakaraka', en: 'Atmakaraka (AK)', ne: 'आत्मकारक (AK)' },
  });

  const malformed = structuredClone(selectedRanking);
  malformed[0].role.key = 'Darakaraka';
  const rejected = buildJyotishaReportPreview({ charaKarakas: malformed }, {});
  assert.equal(rejected.charaKarakas, null, 'malformed role order fails closed');
  assert.ok(rejected.unavailableSections.some((section) => section.number === 10));
});

test('Section 10 attaches a limited dignity category only when the separate selected facts match each Chara role', () => {
  const positions = validNatalPositions();
  const ranking = buildJyotishaReportPreview({ planetaryPositions: positions }, {}).charaKarakas;
  const dignityFacts = buildParashariDignityFacts(positions);
  const unselected = buildJyotishaReportPreview({ charaKarakas: ranking }, {});
  assert.ok(unselected.charaKarakas.every((item) => !Object.hasOwn(item, 'dignityCategory')));

  const selected = buildJyotishaReportPreview({ charaKarakas: ranking, planetaryDignity: dignityFacts }, {});
  const categoryByPlanet = new Map(dignityFacts.map(({ name, category }) => [name, category]));
  assert.ok(selected.charaKarakas.every((item) => item.dignityCategory === categoryByPlanet.get(item.planet)));

  const mismatchedFacts = structuredClone(dignityFacts);
  mismatchedFacts[0].category = mismatchedFacts[0].category === 'own_sign' ? 'moolatrikona' : 'own_sign';
  const mismatched = buildJyotishaReportPreview({ charaKarakas: ranking, planetaryDignity: mismatchedFacts }, {});
  assert.ok(mismatched.charaKarakas.every((item) => !Object.hasOwn(item, 'dignityCategory')), 'a category inconsistent with its role sign/degree is not attached');
  assert.equal(getJyotishaReportCopy('en').charaDignity, 'Limited BPHS category');
  assert.equal(getJyotishaReportCopy('ne').charaDignity, 'सीमित BPHS वर्गीकरण');
});

test('Section 10 uses validated D1 placements for houses and rejects longitude-sign conflicts', () => {
  const positions = [29.1, 45.1, 68.2, 107.3, 122.4, 171.5, 184.6].map((longitude, index) => ({
    name: chartPlanetOrder[index],
    longitude,
    sign: chartSignOrder[index],
    house: 12,
  }));
  const d1 = chartFor('D1');
  const report = buildJyotishaReportPreview({ d1Chart: d1, planetaryPositions: positions }, {});
  assert.deepEqual(report.charaKarakas.map(({ planet, house }) => [planet, house]), [
    ['Sun', 1], ['Venus', 6], ['Mercury', 4], ['Moon', 2], ['Mars', 3], ['Saturn', 7], ['Jupiter', 5],
  ]);

  const conflictingD1 = chartFor('D1');
  conflictingD1.houses[0].planets = [];
  conflictingD1.houses[1].planets.push('Sun');
  const rejected = buildJyotishaReportPreview({ d1Chart: conflictingD1, planetaryPositions: positions }, {});
  assert.equal(rejected.charaKarakas, null);
  assert.ok(rejected.unavailableSections.some((section) => section.number === 10));

  const incompleteD1 = chartFor('D1');
  incompleteD1.houses.pop();
  const positionsWithoutHouses = positions.map(({ house, ...position }) => position);
  const incompleteChart = buildJyotishaReportPreview({ d1Chart: incompleteD1, planetaryPositions: positionsWithoutHouses }, {});
  assert.equal(incompleteChart.charaKarakas.length, 7, 'numeric roles remain available without a validated D1 layout');
  assert.ok(incompleteChart.charaKarakas.every(({ house }) => house === null), 'an incomplete D1 chart cannot supply house numbers');
});

test('Section 10 fails closed unless seven distinct, consistent graha longitudes are available', () => {
  const seven = [
    ['Sun', 29], ['Moon', 12], ['Mars', 8], ['Mercury', 17],
    ['Jupiter', 2], ['Venus', 21], ['Saturn', 4],
  ].map(([name, longitude]) => ({ name, longitude, sign: chartSignOrder[Math.floor(longitude / 30)] }));
  const incomplete = buildJyotishaReportPreview({ planetaryPositions: seven.slice(1) }, {});
  assert.equal(incomplete.charaKarakas, null);
  assert.ok(incomplete.unavailableSections.some((section) => section.number === 10));

  const inconsistent = seven.map((item) => ({ ...item }));
  inconsistent[0].sign = 'Kumbha';
  assert.equal(buildJyotishaReportPreview({ planetaryPositions: inconsistent }, {}).charaKarakas, null);

  const tied = seven.map((item) => ({ ...item }));
  tied[1].longitude = 29;
  tied[1].sign = 'Mesha';
  assert.equal(buildJyotishaReportPreview({ planetaryPositions: tied }, {}).charaKarakas, null);

  const duplicate = [...seven, { ...seven[0] }];
  assert.equal(buildJyotishaReportPreview({ planetaryPositions: duplicate }, {}).charaKarakas, null);
});

test('Section 8 exposes only the validated Chara Dasha sign order and rejects tampered or mismatched input', () => {
  const sequence = calculateParashariCharaDashaSignOrder(10);
  const featureData = {
    birthSummary: { lagna: { signIndex: 10 } },
    vimshottariDasha: { status: 'available' },
    charaDashaSequence: sequence,
  };
  const report = buildJyotishaReportPreview(featureData, {});
  assert.deepEqual(report.charaDashaSequence, sequence);
  assert.equal(report.charaDashaSequence.direction, 'forward');
  assert.equal(report.charaDashaSequence.ninthHouseSignIndex, 6);
  assert.deepEqual(report.charaDashaSequence.signIndexes, [10, 11, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.equal(Object.hasOwn(report.charaDashaSequence, 'periodYears'), false);
  assert.equal(Object.hasOwn(report.charaDashaSequence, 'startDate'), false);
  assert.equal(Object.hasOwn(report.charaDashaSequence, 'results'), false);
  assert.equal(Object.hasOwn(report.charaDashaSequence, 'predictions'), false);
  assert.equal(report.unavailableSections.some((section) => section.number === 8), false);

  const tampered = structuredClone(sequence);
  tampered.signIndexes[0] = 0;
  const rejected = buildJyotishaReportPreview({ ...featureData, charaDashaSequence: tampered }, {});
  assert.equal(rejected.charaDashaSequence, null, 'a changed sign order fails closed');
  assert.ok(rejected.unavailableSections.some((section) => section.number === 8));

  const mismatchedLagna = buildJyotishaReportPreview({
    ...featureData, birthSummary: { lagna: { signIndex: 9 } },
  }, {});
  assert.equal(mismatchedLagna.charaDashaSequence, null, 'the computed sequence must match the returned Lagna');

  const noDashaAccess = buildJyotishaReportPreview({
    birthSummary: featureData.birthSummary, charaDashaSequence: sequence,
  }, {});
  assert.equal(noDashaAccess.charaDashaSequence, null, 'Dasha-gated facts are not projected without the existing Dasha access marker');
});

test('Section 4 shows only canonical, nested server-returned Vimshottari periods', () => {
  const stack = (mahaLord, mahaStart, mahaEnd, antarLord, antarStart, antarEnd, subLord, subStart, subEnd) => ({
    mahadasha: { lord: mahaLord, start: mahaStart, end: mahaEnd },
    antardasha: { lord: antarLord, start: antarStart, end: antarEnd },
    pratyantardasha: { lord: subLord, start: subStart, end: subEnd },
  });
  const dasha = {
    asOf: '2026-06-15T00:00:00.000Z',
    birthMahadashaLord: 'Moon',
    birthMahadashaBalanceYears: 6.25,
    atBirth: stack('Moon', '1996-01-01T00:00:00.000Z', '2006-01-01T00:00:00.000Z', 'Venus', '1998-01-01T00:00:00.000Z', '1999-01-01T00:00:00.000Z', 'Sun', '1998-06-01T00:00:00.000Z', '1998-09-01T00:00:00.000Z'),
    current: stack('Rahu', '2020-01-01T00:00:00.000Z', '2038-01-01T00:00:00.000Z', 'Mercury', '2025-01-01T00:00:00.000Z', '2028-01-01T00:00:00.000Z', 'Venus', '2026-05-01T00:00:00.000Z', '2026-08-01T00:00:00.000Z'),
    upcomingMahadashas: [
      { lord: 'Rahu', start: '2020-01-01T00:00:00.000Z', end: '2038-01-01T00:00:00.000Z' },
      { lord: 'Jupiter', start: '2038-01-01T00:00:00.000Z', end: '2054-01-01T00:00:00.000Z' },
    ],
    extra: 'must be removed',
  };
  const report = buildJyotishaReportPreview({ vimshottariDasha: dasha }, {}, dasha.asOf, undefined, undefined, new Date(dasha.asOf));
  assert.equal(report.vimshottariDasha.birthMahadashaLord, 'Moon');
  assert.equal(report.vimshottariDasha.birthMahadashaBalanceYears, 6.25);
  assert.equal(report.vimshottariDasha.current.mahadasha.lord, 'Rahu');
  assert.equal(report.vimshottariDasha.current.antardasha.lord, 'Mercury');
  assert.equal(report.vimshottariDasha.asOf, dasha.asOf);
  assert.equal(report.vimshottariDasha.currentSnapshotStatus, 'valid');
  assert.equal(report.dashaDatesAvailable, false, 'a timestamp never substitutes for the separate ephemeris-certification gate');
  assert.deepEqual(report.vimshottariDasha.upcomingMahadashas.map(({ lord }) => lord), ['Jupiter'], 'the active Rahu period is not repeated in the upcoming sequence');
  assert.equal('extra' in report.vimshottariDasha, false);
  assert.equal(report.unavailableSections.some((section) => section.number === 4), false);
  assert.ok(getJyotishaReportCopy('en').dashaDisclosure.includes('professional-ephemeris certification'));
  assert.ok(getJyotishaReportCopy('en').dashaDisclosure.includes('server confirms existing premium access'));
  assert.ok(getJyotishaReportCopy('en').spiritualityDisclosure.includes('D1 House 5 yantra/mantra or House 9 dharma/pilgrimage links'));
  assert.ok(getJyotishaReportCopy('ne').spiritualityDisclosure.includes('भाव ५ को यन्त्र/मन्त्र वा भाव ९ को धर्म/तीर्थयात्रा'));
  assert.ok(report.unavailableFields.en.includes('No varga, belief, initiation, spiritual attainment, specific practice, event, or outcome is inferred'));
  assert.ok(getJyotishaReportCopy('en').dashaDisclosure.includes('Family/home requires both current lords’ Rashi/Nakshatra/Pada facts and D1 House 2/4 links'));
  assert.ok(getJyotishaReportCopy('en').dashaDisclosure.includes('Travel/distant-residence requires those same facts and only D1 Houses 3/7/9/10 links'));
  assert.ok(getJyotishaReportCopy('en').dashaDisclosure.includes('No family status, parent health, property transaction'));
  assert.ok(getJyotishaReportCopy('ne').dashaDisclosure.includes('परिवार/घर, यात्रा/विदेश-बसोबास वा सम्बन्ध विषय'));
  assert.ok(getJyotishaReportCopy('en').dashaDisclosure.includes('both current lords’ Rashi/Nakshatra/Pada facts'));
  assert.ok(getJyotishaReportCopy('en').dashaDisclosure.includes('D9 is context only'));
  assert.ok(getJyotishaReportCopy('en').dashaDisclosure.includes('No family status, parent health, property transaction, specific trip, destination, relocation'));
  assert.ok(getJyotishaReportCopy('en').dashaDisclosure.includes('Yogini remains numeric-only'));

  const overlapping = structuredClone(dasha);
  overlapping.current.pratyantardasha.end = '2028-06-01T00:00:00.000Z';
  const rejected = buildJyotishaReportPreview({ vimshottariDasha: overlapping }, {}, dasha.asOf, undefined, undefined, new Date(dasha.asOf));
  assert.equal(rejected.vimshottariDasha.current, null);
  assert.equal(rejected.vimshottariDasha.currentSnapshotStatus, 'unverifiable');
  assert.equal(rejected.vimshottariDasha.birthMahadashaLord, 'Moon');

  const legacy = structuredClone(dasha);
  delete legacy.asOf;
  const legacyPreview = buildJyotishaReportPreview({ vimshottariDasha: legacy }, {}, dasha.asOf, undefined, undefined, new Date(dasha.asOf));
  assert.equal(legacyPreview.vimshottariDasha.current, null);
  assert.equal(legacyPreview.vimshottariDasha.currentSnapshotStatus, 'unverifiable');
  assert.deepEqual(legacyPreview.vimshottariDasha.upcomingMahadashas, []);
  assert.equal(legacyPreview.vimshottariDasha.birthMahadashaBalanceYears, 6.25);

  const stalePreview = buildJyotishaReportPreview({ vimshottariDasha: dasha }, {}, dasha.asOf, undefined, undefined, new Date('2026-09-01T00:00:00.000Z'));
  assert.equal(stalePreview.vimshottariDasha.current, null);
  assert.equal(stalePreview.vimshottariDasha.currentSnapshotStatus, 'stale');

  const future = { ...dasha, asOf: '2027-01-01T00:00:00.000Z' };
  const futurePreview = buildJyotishaReportPreview({ vimshottariDasha: future }, {}, dasha.asOf, undefined, undefined, new Date(dasha.asOf));
  assert.equal(futurePreview.vimshottariDasha.current, null);
  assert.equal(futurePreview.vimshottariDasha.currentSnapshotReason, 'future_timestamp');

  const malformedDate = structuredClone(dasha);
  malformedDate.atBirth.mahadasha.start = '1996-01-01';
  assert.equal(buildJyotishaReportPreview({ vimshottariDasha: malformedDate }, {}, dasha.asOf, undefined, undefined, new Date(dasha.asOf)).vimshottariDasha, null);
});

test('report current Dasha checks local period durations while preserving legacy snapshots without the convention', () => {
  const yearMs = 365.2425 * 86400000;
  const startMs = Date.parse('2020-01-01T00:00:00.000Z');
  const mahaLord = 'Rahu';
  const antarLord = 'Mercury';
  const pratyantarLord = 'Venus';
  const mahaEndMs = startMs + VIMSHOTTARI_YEARS[mahaLord] * yearMs;
  const antarEndMs = startMs + VIMSHOTTARI_YEARS[mahaLord] * VIMSHOTTARI_YEARS[antarLord] / VIMSHOTTARI_CYCLE_YEARS * yearMs;
  const pratyantarEndMs = startMs + (antarEndMs - startMs) * VIMSHOTTARI_YEARS[pratyantarLord] / VIMSHOTTARI_CYCLE_YEARS;
  const period = (lord, start, end) => ({ lord, start: new Date(start).toISOString(), end: new Date(end).toISOString() });
  const asOf = new Date(startMs + 86400000).toISOString();
  const dasha = {
    asOf,
    calculationConvention: `Vimshottari ${VIMSHOTTARI_CYCLE_YEARS}-year cycle; year = 365.2425 days; local approximation.`,
    birthMahadashaLord: 'Ketu',
    birthMahadashaBalanceYears: 5,
    atBirth: {
      mahadasha: period('Ketu', Date.parse('1996-01-01T00:00:00.000Z'), Date.parse('2003-01-01T00:00:00.000Z')),
      antardasha: period('Ketu', Date.parse('1996-01-01T00:00:00.000Z'), Date.parse('1996-02-01T00:00:00.000Z')),
      pratyantardasha: period('Ketu', Date.parse('1996-01-01T00:00:00.000Z'), Date.parse('1996-01-02T00:00:00.000Z')),
    },
    current: {
      mahadasha: period(mahaLord, startMs, mahaEndMs),
      antardasha: period(antarLord, startMs, antarEndMs),
      pratyantardasha: period(pratyantarLord, startMs, pratyantarEndMs),
    },
    upcomingMahadashas: [],
  };
  const preview = (snapshot) => buildJyotishaReportPreview(
    { vimshottariDasha: snapshot }, {}, snapshot.asOf, undefined, undefined, new Date(snapshot.asOf),
  ).vimshottariDasha;

  assert.equal(preview(dasha).currentSnapshotStatus, 'valid');

  const oneMillisecondRounding = structuredClone(dasha);
  oneMillisecondRounding.current.mahadasha.end = new Date(Date.parse(oneMillisecondRounding.current.mahadasha.end) + 1).toISOString();
  assert.equal(preview(oneMillisecondRounding).currentSnapshotStatus, 'valid', 'small serialized-boundary rounding remains within tolerance');

  for (const level of ['mahadasha', 'antardasha', 'pratyantardasha']) {
    const tampered = structuredClone(dasha);
    tampered.current[level].end = new Date(Date.parse(tampered.current[level].end) + 1000).toISOString();
    assert.equal(preview(tampered).currentSnapshotStatus, 'unverifiable', `${level} duration conflicts with the declared local convention`);
    assert.equal(preview(tampered).currentSnapshotReason, 'invalid_period_durations');
    assert.equal(preview(tampered).current, null);
  }

  const legacy = structuredClone(dasha);
  delete legacy.calculationConvention;
  legacy.current.mahadasha.end = new Date(Date.parse(legacy.current.mahadasha.end) + 86400000).toISOString();
  assert.equal(preview(legacy).currentSnapshotStatus, 'valid', 'legacy snapshots without an explicit convention retain the prior checks');
});

test('report timeline and current Dasha availability follow returned identities and schedule consistency', () => {
  const asOf = '2026-12-08T00:00:00.000Z';
  const featureData = calculateVedicKundali({
    dateOfBirth: '1996-04-14', exactBirthTime: '07:30', birthCountry: 'Nepal', birthCity: 'Kathmandu',
    latitude: 27.7172, longitude: 85.324, elevationMeters: 1400, timeZone: 'Asia/Kathmandu',
  }, new Date(asOf)).featureData;
  const preview = (data) => buildJyotishaReportPreview(data, {}, asOf, undefined, undefined, new Date(asOf));

  const generatedReport = preview(featureData).vimshottariDasha;
  assert.equal(generatedReport.ageIndexedTimelineAvailable, true);
  assert.equal(generatedReport.currentSnapshotStatus, 'valid', 'service-generated current MD/AD/PD exactly match the age-indexed schedule at asOf');

  const shiftedCurrent = structuredClone(featureData);
  for (const key of ['start', 'end']) {
    shiftedCurrent.vimshottariDasha.current.pratyantardasha[key] = new Date(
      Date.parse(shiftedCurrent.vimshottariDasha.current.pratyantardasha[key]) - 86400000,
    ).toISOString();
  }
  const shiftedReport = preview(shiftedCurrent).vimshottariDasha;
  assert.equal(shiftedReport.currentSnapshotStatus, 'unverifiable');
  assert.equal(shiftedReport.currentSnapshotReason, 'current_schedule_mismatch');
  assert.equal(shiftedReport.current, null, 'the report does not expose a current stack that disagrees with the returned schedule');

  const conflicting = structuredClone(featureData);
  conflicting.birthSummary.moonNakshatra.lord = conflicting.vimshottariDasha.birthMahadashaLord === 'Ketu' ? 'Venus' : 'Ketu';
  assert.equal(preview(conflicting).vimshottariDasha.ageIndexedTimelineAvailable, false);

  const legacy = structuredClone(featureData);
  delete legacy.birthSummary.moonNakshatra.lord;
  assert.equal(preview(legacy).vimshottariDasha.ageIndexedTimelineAvailable, true);
});

test('report capability v13 scopes premium-only themes and distinguishes the source-only remedy reference from a personalized plan', () => {
  const snapshot = createJyotishaReportCapabilitySnapshot();
  assert.equal(JYOTISHA_REPORT_CAPABILITY_VERSION, 'jyotisha-report-capability-v13');
  assert.equal(snapshot.version, JYOTISHA_REPORT_CAPABILITY_VERSION);
  const dashaSection = snapshot.sections.find((section) => section.number === 4);
  assert.match(dashaSection.reason.en, /source-linked career, education\/learning, wealth\/resource, family\/home, travel\/distant-residence, and relationship Dasha themes require existing server-confirmed premium access/);
  assert.match(dashaSection.reason.en, /Both current lords for the family\/home, travel, and relationship themes must also have returned Rashi\/Nakshatra\/Pada facts/);
  assert.match(dashaSection.reason.en, /Only D1 Houses 2\/4 activate family\/home; no varga is used/);
  assert.match(dashaSection.reason.en, /Only D1 Houses 3\/7\/9\/10 activate travel; no varga is used/);
  assert.match(dashaSection.reason.en, /A separate limited, source-linked dharma\/spiritual-practice theme uses only D1 House 5 yantra\/mantra or House 9 dharma\/pilgrimage links and both current lords’ returned Rashi\/Nakshatra\/Pada facts/);
  assert.match(dashaSection.reason.en, /no varga, belief, initiation, spiritual attainment, specific practice, event, or outcome is inferred/);
  assert.match(dashaSection.reason.en, /Only D1 House 7 and the D1 seventh-from-Venus lordship\/occupation links activate relationship/);
  assert.match(dashaSection.reason.en, /D9 is context only/);
  assert.match(dashaSection.reason.en, /No family status, parent health, property transaction, specific trip, destination, relocation/);
  assert.match(dashaSection.reason.en, /D10 is context only/);
  assert.match(dashaSection.reason.en, /Yogini remains numeric-only/);
  assert.ok(dashaSection.reason.ne.includes('यात्रा/विदेश-बसोबास'));
  assert.ok(dashaSection.reason.ne.includes('आध्यात्मिक उपलब्धि'));
  const remediesSection = snapshot.sections.find((section) => section.number === 11);
  assert.equal(remediesSection.capability, 'not_configured');
  assert.match(remediesSection.reason.en, /separate premium interactive-explorer reference lists BPHS Chapter 84 verses 17–20 mantra openings and counts only/);
  assert.match(remediesSection.reason.en, /not chart-selected or a practice recommendation/);
  assert.match(remediesSection.reason.en, /does not define a validated chart rule for its “ill-placed” condition/);
  assert.ok(remediesSection.reason.ne.includes('मान्य कुण्डली नियम दिँदैन'));
  const predictionsSection = snapshot.sections.find((section) => section.number === 6);
  assert.match(predictionsSection.reason.en, /Full event-level career, health, family/);
  assert.match(predictionsSection.reason.en, /do not forecast a specific job, promotion, income result, family status, parent health, property transaction, trip, destination, relocation/);
  assert.ok(predictionsSection.reason.ne.includes('यात्रा, गन्तव्य, बसाइँसराइ'));
  assert.match(predictionsSection.reason.en, /Spiritual themes do not forecast belief, initiation, attainment, specific practice, a specific pilgrimage, event, result, or date/);
});

test('report preview exposes navigation eligibility only for a complete validated age-indexed timeline', () => {
  const generatedDasha = calculateVedicKundali({
    dateOfBirth: '1996-04-14', exactBirthTime: '07:30', birthCountry: 'Nepal', birthCity: 'Kathmandu',
    latitude: 27.7172, longitude: 85.324, elevationMeters: 1400, timeZone: 'Asia/Kathmandu',
  }, new Date('2026-12-08T00:00:00.000Z')).featureData.vimshottariDasha;
  const report = buildJyotishaReportPreview({ vimshottariDasha: generatedDasha }, {}, generatedDasha.asOf, undefined, undefined, new Date(generatedDasha.asOf));
  assert.equal(report.vimshottariDasha.ageIndexedTimelineAvailable, true);
  assert.equal('ageIndexedTimeline' in report.vimshottariDasha, false, 'the preview exposes only eligibility, not a duplicate timeline copy');

  const incompleteDasha = structuredClone(generatedDasha);
  incompleteDasha.ageIndexedTimeline.periods[0].antardashas[0].pratyantardashas.pop();
  const incompleteReport = buildJyotishaReportPreview({ vimshottariDasha: incompleteDasha }, {}, incompleteDasha.asOf, undefined, undefined, new Date(incompleteDasha.asOf));
  assert.equal(incompleteReport.vimshottariDasha.ageIndexedTimelineAvailable, false);
  assert.ok(getJyotishaReportCopy('en').dashaTimelineLink.includes('birth-to-age-120'));
  assert.ok(getJyotishaReportCopy('ne').dashaTimelineLink.includes('जन्मदेखि १२० वर्षसम्म'));
});

test('Section 4 and Section 8 expose only canonical numeric Yogini facts and never create dates or outcomes', () => {
  const planetaryPositions = validNatalPositions();
  const moon = planetaryPositions.find(({ name }) => name === 'Moon');
  const span = 360 / 27;
  const nakshatraNumber = Math.floor(moon.longitude / span) + 1;
  const elapsedFraction = (moon.longitude % span) / span;
  const yoginiDasha = calculateYoginiDashaFacts(nakshatraNumber, elapsedFraction);
  const report = buildJyotishaReportPreview({ planetaryPositions, yoginiDasha }, {});
  assert.equal(report.yoginiDasha.birthNakshatraName, yoginiDasha.birthNakshatraName);
  assert.equal(report.yoginiDasha.birthMahadashaLord, yoginiDasha.birthMahadashaLord);
  assert.equal(report.yoginiDasha.birthMahadashaAntardashas.length, 8);
  assert.deepEqual(report.yoginiDasha.mahadashaSequence, yoginiDasha.mahadashaSequence);
  assert.equal(Object.keys(report.yoginiDasha).some((key) => /start|end|date|prediction|result/i.test(key)), false);
  assert.equal(report.sectionAvailability.find((section) => section.number === 4).status, 'partial');
  assert.equal(report.sectionAvailability.find((section) => section.number === 8).status, 'partial');
  assert.equal(report.unavailableSections.some((section) => [4, 8].includes(section.number)), false);
  assert.ok(getJyotishaReportCopy('en').yoginiDisclosure.includes('not ephemeris-certified'));
  assert.ok(getJyotishaReportCopy('ne').yoginiDisclosure.includes('प्रमाणित छैन'));

  const tampered = structuredClone(yoginiDasha);
  tampered.birthMahadashaAntardashas[0].durationYears += 1;
  assert.equal(buildJyotishaReportPreview({ yoginiDasha: tampered }, {}).yoginiDasha, null);
  const mismatchedMoon = calculateYoginiDashaFacts((nakshatraNumber % 27) + 1, elapsedFraction);
  assert.equal(buildJyotishaReportPreview({ planetaryPositions, yoginiDasha: mismatchedMoon }, {}).yoginiDasha, null);
  assert.equal(buildJyotishaReportPreview({}, {}).yoginiDasha, null, 'the preview does not invent the gated Dasha feature');
});

test('Section 8 exposes only validated numeric Ashtottari facts in a partial bilingual view', () => {
  const facts = calculateAshtottariDashaFacts({ moonLongitude: 70.5, lagnaSignIndex: 0, lagnaLordSignIndex: 1, rahuSignIndex: 4 });
  assert.equal(facts.status, 'available');
  const report = buildJyotishaReportPreview({ ashtottariDasha: {
    ...facts,
    predictions: 'UNTRUSTED_ASHTOTTARI_PREDICTION',
    startsAt: '1996-04-14',
    birthMahadashaPratyantardashas: [{ antardashaLord: 'UNTRUSTED_PARENT', pratyantardashas: [{ lord: 'UNTRUSTED_LORD', durationYears: 999 }]}],
  } }, {});
  assert.equal(report.ashtottariDasha.status, 'available');
  assert.equal(report.ashtottariDasha.birthNakshatraName, 'Ardra');
  assert.equal(report.ashtottariDasha.birthMahadashaLord, 'Sun');
  assert.equal(report.ashtottariDasha.birthMahadashaElapsedYears + report.ashtottariDasha.birthMahadashaBalanceYears, report.ashtottariDasha.birthMahadashaYears);
  assert.equal(report.ashtottariDasha.legacyBalanceScope, undefined);
  assert.deepEqual(report.ashtottariDasha.mahadashaSequence.map(({ lord }) => lord), ['Sun', 'Moon', 'Mars', 'Mercury', 'Saturn', 'Jupiter', 'Rahu', 'Venus']);
  assert.equal(report.ashtottariDasha.birthMahadashaAntardashas.length, 8);
  assert.equal(report.ashtottariDasha.pratyantardashaRuleVersion, 'bphs-ch51-v1-v2-ashtottari-108-v1');
  assert.equal(report.ashtottariDasha.birthMahadashaPratyantardashas.length, 8);
  assert.deepEqual(report.ashtottariDasha.birthMahadashaPratyantardashas.map(({ antardashaLord }) => antardashaLord), report.ashtottariDasha.birthMahadashaAntardashas.map(({ lord }) => lord));
  assert.equal(report.ashtottariDasha.birthMahadashaPratyantardashas[0].pratyantardashas.length, 8);
  assert.equal(report.ashtottariDasha.birthMahadashaPratyantardashas[0].pratyantardashas[0].lord, 'Sun');
  assert.ok(Math.abs(report.ashtottariDasha.birthMahadashaPratyantardashas[0].pratyantardashas[0].durationYears - 0.018518519) < 1e-8);
  assert.equal(Object.keys(report.ashtottariDasha).some((key) => /start|end|date|prediction|result/i.test(key)), false);
  assert.doesNotMatch(JSON.stringify(report.ashtottariDasha), /UNTRUSTED_(?:PARENT|LORD)|1996-04-14|UNTRUSTED_ASHTOTTARI_PREDICTION/);
  assert.equal(report.sectionAvailability.find((section) => section.number === 8).status, 'partial');
  assert.equal(report.unavailableSections.some((section) => section.number === 8), false);
  assert.ok(getJyotishaReportCopy('en').ashtottariDisclosure.includes('Verse 23'));
  assert.ok(getJyotishaReportCopy('ne').ashtottariDisclosure.includes('श्लोक २३'));
  assert.ok(getJyotishaReportCopy('en').ashtottariPratyantardashaFormula.includes('Chapter 51.1–2'));
  assert.ok(getJyotishaReportCopy('ne').ashtottariPratyantardashaFormula.includes('अध्याय ५१.१–२'));
  const legacyFacts = {
    ...facts,
    ruleVersion: LEGACY_ASHTOTTARI_DASHA_RULE_VERSION,
    birthMahadashaElapsedYears: facts.birthNakshatraPortionYears * facts.birthNakshatraElapsedFraction,
    birthMahadashaBalanceYears: facts.birthNakshatraPortionYears * (1 - facts.birthNakshatraElapsedFraction),
  };
  const legacyReport = buildJyotishaReportPreview({ ashtottariDasha: legacyFacts }, {});
  assert.equal(legacyReport.ashtottariDasha.legacyBalanceScope, 'birth_nakshatra_share_only');
  assert.ok(getJyotishaReportCopy('en').ashtottariLegacyBalanceDisclosure.includes('Legacy v1 snapshot'));
  assert.ok(getJyotishaReportCopy('ne').ashtottariLegacyBalanceDisclosure.includes('पुरानो v1 स्न्यापसट'));
  assert.equal(report.predictions, undefined);

  const tampered = structuredClone(facts);
  tampered.birthMahadashaAntardashas[0].durationYears += 1;
  const rejected = buildJyotishaReportPreview({ ashtottariDasha: tampered }, {});
  assert.equal(rejected.ashtottariDasha, null);
  assert.ok(rejected.unavailableSections.some((section) => section.number === 8));

  const notApplicable = calculateAshtottariDashaFacts({ moonLongitude: 70.5, lagnaSignIndex: 0, lagnaLordSignIndex: 1, rahuSignIndex: 2 });
  const notApplicablePreview = buildJyotishaReportPreview({ ashtottariDasha: notApplicable }, {});
  assert.equal(notApplicablePreview.ashtottariDasha.status, 'not_applicable');
  assert.equal(notApplicablePreview.sectionAvailability.find((section) => section.number === 8).status, 'partial');
});

test('unrecognized motion claims and non-finite daily speeds are omitted', () => {
  const planetaryPositions = validNatalPositions();
  const mercury = planetaryPositions.find(({ name }) => name === 'Mercury');
  mercury.motionDirection = 'stationary';
  mercury.dailyMotionDegPerDay = Number.NaN;
  const report = buildJyotishaReportPreview({ planetaryPositions }, {});
  const mercuryPreview = report.planetaryPositions.find(({ name }) => name === 'Mercury');
  assert.equal(mercuryPreview.motionDirection, undefined);
  assert.equal(mercuryPreview.dailyMotionDegPerDay, undefined);
});

test('Sections without a returned divisional chart remain explicit not-configured states in both languages', () => {
  const report = buildJyotishaReportPreview(sample, {}, '2026-12-08T12:00:00.000Z');
  assert.deepEqual(report.unavailableSections.map((section) => section.number), [3, 4, 5, 6, 7, 8, 9, 10, 11]);
  assert.deepEqual(report.sectionAvailability.map((section) => section.status), [
    'partial', 'partial', 'not_configured', 'not_returned', 'not_configured', 'not_configured',
    'not_returned', 'not_returned', 'not_configured', 'not_returned', 'not_configured',
  ]);
  assert.ok(report.unavailableSections.filter((section) => [3, 5, 6, 9, 11].includes(section.number)).every((section) => section.status === 'not_configured'));
  assert.ok(report.unavailableSections.filter((section) => [4, 7, 8, 10].includes(section.number)).every((section) => section.status === 'not_returned'));
  assert.ok(report.unavailableSections.every((section) => section.title.en && section.title.ne && section.reason.en && section.reason.ne));
  assert.match(report.unavailableFields.en, /not available/i);
  assert.match(report.unavailableFields.ne, /उपलब्ध छैन/);
});

test('the versioned 11-section capability snapshot is canonical, bilingual, and cannot be overridden by report data', () => {
  const snapshot = createJyotishaReportCapabilitySnapshot();
  const expected = snapshot.sections.map(({ number, key, capability }) => ({ number, key, capability }));
  assert.equal(snapshot.version, JYOTISHA_REPORT_CAPABILITY_VERSION);
  assert.equal(snapshot.sections.length, 11);
  const tampered = structuredClone(snapshot);
  tampered.sections[0].capability = 'complete';
  tampered.sections[0].title.en = 'Unverified replacement';
  const report = buildJyotishaReportPreview(sample, {}, '2026-12-08T12:00:00.000Z', tampered);
  assert.deepEqual(report.reportCapabilitySnapshot.sections.map(({ number, key, capability }) => ({ number, key, capability })), expected);
  assert.notEqual(report.reportCapabilitySnapshot.sections[0].title.en, 'Unverified replacement');
  for (const language of ['en', 'ne']) {
    const localized = report.sectionAvailability.map((section) => ({
      title: localizeReportText(section.title, language),
      reason: localizeReportText(section.reason, language),
    }));
    assert.equal(localized.length, 11);
    assert.ok(localized.every((section) => section.title.length > 0 && section.reason.length > 0));
  }
  assert.equal('predictions' in report, false);
  assert.equal('remedies' in report, false);
});

test('missing server fields remain absent instead of being fabricated', () => {
  const report = buildJyotishaReportPreview({}, {}, '2026-12-08T12:00:00.000Z');
  assert.equal(report.hasD1Chart, false);
  assert.deepEqual(report.divisionalCharts, []);
  assert.deepEqual(report.divisionalChartAvailability, { count: 0, total: 16, complete: false });
  assert.deepEqual(report.unavailableSections.map((section) => section.number), [2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  assert.equal(report.unavailableSections[0].status, 'not_returned');
  assert.ok(report.unavailableSections.filter((section) => [3, 5, 6, 9, 11].includes(section.number)).every((section) => section.status === 'not_configured'));
  assert.ok(report.unavailableSections.filter((section) => [2, 4, 7, 8, 10].includes(section.number)).every((section) => section.status === 'not_returned'));
  assert.deepEqual(report.planetaryPositions, []);
  assert.equal(report.birth.name, null);
  assert.equal(report.birth.gregorianDate, null);
  assert.equal(report.birth.bikramSambatDate, null);
  assert.equal(report.birth.coordinates, null);
  assert.equal(report.ashtakavarga, null);
});

test('all sixteen returned vargas are projected in order as placements-only chart layouts', () => {
  const charts = vargaOrder.map(chartFor);
  const report = buildJyotishaReportPreview({
    d1Chart: charts[0],
    d9Chart: charts[5],
    d10Chart: charts[6],
    extendedDivisionalCharts: charts.filter((chart) => !['D1', 'D9', 'D10'].includes(chart.division)),
  }, {});
  assert.deepEqual(report.divisionalCharts.map((chart) => chart.division), vargaOrder);
  assert.deepEqual(report.divisionalChartAvailability, { count: 16, total: 16, complete: true });
  assert.deepEqual(report.divisionalCharts[0], {
    division: 'D1',
    ascendantSignIndex: 0,
    ascendantSign: 'Mesha',
    houses: chartSignOrder.map((sign, index) => ({ house: index + 1, signIndex: index, sign, isLagna: index === 0, planets: chartPlanetOrder[index] ? [chartPlanetOrder[index]] : [] })),
  });
  assert.equal(report.divisionalCharts.some((chart) => Object.hasOwn(chart, 'placements')), false);
  assert.equal(report.divisionalCharts.some((chart) => Object.hasOwn(chart.houses[0], 'extra')), false);
  assert.equal(report.unavailableSections.some((section) => section.number === 2), false);
  assert.equal(report.predictions, undefined);
  assert.equal(report.interpretations, undefined);
});

test('malformed, mismatched, duplicate, and unlisted chart payloads fail closed', () => {
  const malformedD1 = chartFor('D1');
  malformedD1.houses[0].signIndex = 5;
  const d9 = chartFor('D9');
  const incompleteD10 = chartFor('D10');
  incompleteD10.houses[0].planets.pop();
  const report = buildJyotishaReportPreview({
    d1Chart: malformedD1,
    d9Chart: d9,
    d10Chart: incompleteD10,
    extendedDivisionalCharts: [chartFor('D9'), chartFor('D2'), chartFor('D80')],
  }, {});
  assert.deepEqual(report.divisionalCharts.map((chart) => chart.division), ['D2', 'D9']);
  assert.equal(report.hasD1Chart, false);
  assert.equal(report.divisionalChartAvailability.complete, false);
  assert.equal(report.unavailableSections.some((section) => section.number === 2), false);
});

test('BAV/SAV report projection keeps only validated numeric rows and discloses the selected source variant', () => {
  const source = validAshtakavarga();
  const report = buildJyotishaReportPreview({ ...sample, ashtakavarga: source }, {}, '2026-12-08T12:00:00.000Z');
  assert.deepEqual(report.ashtakavarga.signOrder, signOrder);
  assert.deepEqual(report.ashtakavarga.bhinnaAshtakavarga.Sun, source.bhinnaAshtakavarga[0].bySign);
  assert.equal(report.ashtakavarga.bhinnaTotals.Sun, 48);
  assert.equal(report.ashtakavarga.sarvashtakavargaTotal, 337);
  assert.deepEqual(report.ashtakavarga.sarvashtakavarga, source.sarvashtakavarga.bySign);
  assert.match(report.ashtakavarga.variantDisclosure.en, /house-4.*some published tables use house 5/);
  assert.match(report.ashtakavarga.variantDisclosure.ne, /चौथो भाव/);
  assert.equal(report.ashtakavarga.predictions, undefined);
  assert.equal(report.ashtakavarga.contributors, undefined);
  assert.equal(report.ashtakavarga.interpretation, undefined);
  assert.equal(report.predictions, undefined);
  assert.match(JYOTISHA_REPORT_UNAVAILABLE_SECTIONS[0].reason.en, /No valid divisional chart layout was returned/i);
});

test('malformed or mismatched BAV/SAV data fails closed in the report preview', () => {
  const malformedRow = validAshtakavarga();
  malformedRow.bhinnaAshtakavarga[0].bySign.pop();
  assert.equal(buildJyotishaReportPreview({ ashtakavarga: malformedRow }, {}).ashtakavarga, null);

  const mismatchedSav = validAshtakavarga();
  mismatchedSav.sarvashtakavarga.bySign[0] += 1;
  assert.equal(buildJyotishaReportPreview({ ashtakavarga: mismatchedSav }, {}).ashtakavarga, null);

  const unknownVersion = validAshtakavarga();
  unknownVersion.version = 'unreviewed-variant';
  assert.equal(buildJyotishaReportPreview({ ashtakavarga: unknownVersion }, {}).ashtakavarga, null);
});

test('language choices and common labels are present for English, Nepali, and bilingual mode', () => {
  assert.deepEqual(JYOTISHA_REPORT_LANGUAGES.map(({ value }) => value), ['en_ne', 'en', 'ne']);
  assert.equal(localizeReportText({ en: 'Birth details', ne: 'जन्म विवरण' }, 'en'), 'Birth details');
  assert.equal(localizeReportText({ en: 'Birth details', ne: 'जन्म विवरण' }, 'ne'), 'जन्म विवरण');
  assert.equal(localizeReportText({ en: 'Birth details', ne: 'जन्म विवरण' }, 'en_ne'), 'Birth details / जन्म विवरण');
  for (const language of ['en', 'ne', 'en_ne']) {
    const copy = getJyotishaReportCopy(language);
    assert.ok(copy.title);
    assert.ok(copy.reportLanguage);
    assert.ok(copy.disclaimer);
    assert.ok(copy.section2);
    assert.ok(copy.vargaLimitation);
    assert.ok(copy.motionDirection);
    assert.ok(copy.dailyMotion);
    assert.ok(copy.section4);
    assert.ok(copy.dashaTitle);
    assert.ok(copy.dashaDisclosure);
    assert.ok(copy.section7);
    assert.ok(copy.transitAsOf);
    assert.ok(copy.transitDisclosure);
    assert.ok(copy.saturnMoonClassificationTitle);
    assert.ok(copy.saturnMoonClassificationUnavailable);
    assert.ok(copy.saturnMoonClassificationDisclosure);
    assert.ok(copy.transitHouseFromLagna);
    assert.ok(copy.transitHouseFromMoon);
    assert.ok(copy.transitHouseUnavailable);
    assert.ok(copy.section10);
    assert.ok(copy.charaKarakasTitle);
    assert.ok(copy.charaLimitation);
    assert.ok(copy.planetaryDignityTitle);
    assert.ok(copy.planetaryDignityDisclosure);
    assert.ok(copy.charaRole);
    assert.ok(copy.vargottama);
    assert.ok(copy.yes);
    assert.ok(copy.no);
    assert.ok(copy.direct);
    assert.ok(copy.retrograde);
  }
  assert.equal(JYOTISHA_REPORT_UNAVAILABLE_SECTIONS.length, 10);
});

test('report preview enables exact Dasha boundaries only for an explicitly certified calculation manifest', () => {
  const featureData = calculateVedicKundali({
    dateOfBirth: '1996-04-14', exactBirthTime: '07:30', birthCountry: 'Nepal', birthCity: 'Kathmandu',
    latitude: 27.7172, longitude: 85.324, elevationMeters: 1400, timeZone: 'Asia/Kathmandu',
  }, new Date('2026-12-08T00:00:00.000Z')).featureData;
  const preview = (calculationManifest) => buildJyotishaReportPreview(featureData, {}, '2026-12-08T12:00:00.000Z', undefined, calculationManifest);

  for (const calculationManifest of [null, {}, { validation: { professionalEphemerisCertified: false } }, { validation: { professionalEphemerisCertified: 'true' } }]) {
    const report = preview(calculationManifest);
    assert.ok(report.vimshottariDasha);
    assert.equal(report.dashaDatesAvailable, false);
  }

  const certified = preview({ validation: { professionalEphemerisCertified: true } });
  assert.equal(certified.dashaDatesAvailable, true);
});
