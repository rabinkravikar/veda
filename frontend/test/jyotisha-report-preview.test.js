import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildJyotishaReportPreview,
  getJyotishaReportCopy,
  JYOTISHA_REPORT_LANGUAGES,
  JYOTISHA_REPORT_UNAVAILABLE_SECTIONS,
  localizeReportText,
} from '../src/utils/jyotisha-report-preview.js';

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
  d1Chart: { division: 'D1' },
  planetaryPositions: [{
    name: 'Sun', longitude: 280.5, sign: 'Capricorn', degreeInSign: 10.5,
    nakshatra: 'Shravana', pada: 1, house: 10, dignity: 'invented-field', extra: 'must be stripped',
  }],
};
const bavTotals = { Sun: 48, Moon: 49, Mars: 39, Mercury: 54, Jupiter: 56, Venus: 52, Saturn: 39 };
const signOrder = ['Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya', 'Tula', 'Vrischika', 'Dhanu', 'Makara', 'Kumbha', 'Meena'];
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
  assert.deepEqual(report.planetaryPositions[0], {
    name: 'Sun', longitude: 280.5, sign: 'Capricorn', degreeInSign: 10.5,
    nakshatra: 'Shravana', pada: 1, house: 10,
  });
  assert.equal('untrustedExtra' in report.birth, false);
  assert.equal('extra' in report.planetaryPositions[0], false);
  assert.equal('dignity' in report.planetaryPositions[0], false);
  assert.equal('predictions' in report, false);
  assert.equal('remedies' in report, false);
});

test('Sections 2–11 are all explicit not-configured states with reasons in both languages', () => {
  const report = buildJyotishaReportPreview(sample, {}, '2026-12-08T12:00:00.000Z');
  assert.deepEqual(report.unavailableSections.map((section) => section.number), [2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  assert.ok(report.unavailableSections.every((section) => section.status === 'not_configured'));
  assert.ok(report.unavailableSections.every((section) => section.title.en && section.title.ne && section.reason.en && section.reason.ne));
  assert.match(report.unavailableFields.en, /not available/i);
  assert.match(report.unavailableFields.ne, /उपलब्ध छैन/);
});

test('missing server fields remain absent instead of being fabricated', () => {
  const report = buildJyotishaReportPreview({}, {}, '2026-12-08T12:00:00.000Z');
  assert.equal(report.hasD1Chart, false);
  assert.deepEqual(report.planetaryPositions, []);
  assert.equal(report.birth.name, null);
  assert.equal(report.birth.gregorianDate, null);
  assert.equal(report.birth.bikramSambatDate, null);
  assert.equal(report.birth.coordinates, null);
  assert.equal(report.ashtakavarga, null);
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
  assert.match(JYOTISHA_REPORT_UNAVAILABLE_SECTIONS[0].reason.en, /maps all 16 requested vargas/i);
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
  }
  assert.equal(JYOTISHA_REPORT_UNAVAILABLE_SECTIONS.length, 10);
});
