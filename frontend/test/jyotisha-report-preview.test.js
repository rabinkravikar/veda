import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildJyotishaReportPreview,
  getJyotishaReportCopy,
  JYOTISHA_REPORT_LANGUAGES,
  JYOTISHA_REPORT_UNAVAILABLE_SECTIONS,
  localizeReportText,
} from '../src/utils/jyotisha-report-preview.js';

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
  assert.equal(report.birth.bikramSambatDate, '2046-09-18');
  assert.equal(report.birth.conversionSource, '@sbmdkl/nepali-date-converter 2.0.5');
  assert.deepEqual(report.birth.coordinates, { latitude: 27.7172, longitude: 85.324 });
  assert.equal(report.hasD1Chart, true);
  assert.deepEqual(report.divisionalCharts.map((chart) => chart.division), ['D1']);
  assert.deepEqual(report.divisionalChartAvailability, { count: 1, total: 16, complete: false });
  assert.equal(report.unavailableSections.some((section) => section.number === 2), false);
  assert.deepEqual(report.planetaryPositions[0], {
    name: 'Sun', longitude: 280.5, sign: 'Capricorn', degreeInSign: 10.5,
    nakshatra: 'Shravana', pada: 1, house: 10, motionDirection: 'retrograde', dailyMotionDegPerDay: -0.716852,
  });
  assert.equal('untrustedExtra' in report.birth, false);
  assert.equal('extra' in report.planetaryPositions[0], false);
  assert.equal('dignity' in report.planetaryPositions[0], false);
  assert.equal('motionExtra' in report.planetaryPositions[0], false);
  assert.equal('vargottama' in report.planetaryPositions[0], false, 'a client claim is not trusted without a validated D9 chart');
  assert.equal('predictions' in report, false);
  assert.equal('remedies' in report, false);
});

test('Vargottama is derived only from validated D1 and D9 signs', () => {
  const d9 = chartFor('D9');
  d9.houses[0].planets = [];
  d9.houses[1].planets.push('Sun');
  const report = buildJyotishaReportPreview({
    d1Chart: chartFor('D1'),
    d9Chart: d9,
    planetaryPositions: [{ name: 'Sun' }, { name: 'Moon' }],
  }, {});
  assert.deepEqual(report.planetaryPositions.map(({ name, vargottama }) => [name, vargottama]), [
    ['Sun', false],
    ['Moon', true],
  ]);

  const invalidD9 = chartFor('D9');
  invalidD9.houses[0].signIndex = 4;
  const withoutValidatedD9 = buildJyotishaReportPreview({
    d1Chart: chartFor('D1'),
    d9Chart: invalidD9,
    planetaryPositions: [{ name: 'Sun', vargottama: true }],
  }, {});
  assert.equal(withoutValidatedD9.planetaryPositions[0].vargottama, undefined);
});

test('unrecognized motion claims and non-finite daily speeds are omitted', () => {
  const report = buildJyotishaReportPreview({ planetaryPositions: [{
    name: 'Mercury', motionDirection: 'stationary', dailyMotionDegPerDay: Number.NaN,
  }] }, {});
  assert.equal(report.planetaryPositions[0].motionDirection, undefined);
  assert.equal(report.planetaryPositions[0].dailyMotionDegPerDay, undefined);
});

test('Sections without a returned divisional chart remain explicit not-configured states in both languages', () => {
  const report = buildJyotishaReportPreview(sample, {}, '2026-12-08T12:00:00.000Z');
  assert.deepEqual(report.unavailableSections.map((section) => section.number), [3, 4, 5, 6, 7, 8, 9, 10, 11]);
  assert.ok(report.unavailableSections.every((section) => section.status === 'not_configured'));
  assert.ok(report.unavailableSections.every((section) => section.title.en && section.title.ne && section.reason.en && section.reason.ne));
  assert.match(report.unavailableFields.en, /not available/i);
  assert.match(report.unavailableFields.ne, /उपलब्ध छैन/);
});

test('missing server fields remain absent instead of being fabricated', () => {
  const report = buildJyotishaReportPreview({}, {}, '2026-12-08T12:00:00.000Z');
  assert.equal(report.hasD1Chart, false);
  assert.deepEqual(report.divisionalCharts, []);
  assert.deepEqual(report.divisionalChartAvailability, { count: 0, total: 16, complete: false });
  assert.deepEqual(report.unavailableSections.map((section) => section.number), [2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  assert.equal(report.unavailableSections[0].status, 'not_returned');
  assert.ok(report.unavailableSections.slice(1).every((section) => section.status === 'not_configured'));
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
    assert.ok(copy.vargottama);
    assert.ok(copy.yes);
    assert.ok(copy.no);
    assert.ok(copy.direct);
    assert.ok(copy.retrograde);
  }
  assert.equal(JYOTISHA_REPORT_UNAVAILABLE_SECTIONS.length, 10);
});
