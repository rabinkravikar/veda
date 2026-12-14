import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import app from '../src/app.js';
import { BS_DATE_CONVERTER, computePanchangaForDate, computePanchangaRange, isValidGregorianDate, resolveKundaliBirthDate } from '../src/services/calendar.service.js';
import { calculateParashariVargaPosition, calculateVedicKundali, JYOTISHA_CALCULATION_MANIFEST, SHODASHAVARGA_DIVISIONS } from '../src/services/jyotisha.service.js';
import { getLahiriAyanamshaDegrees, getSiderealDailyMotion, getSiderealLongitudes, getTropicalLongitudes, localDateTimeToUtc, normalizeLocation } from '../src/services/astronomy.service.js';
import { getAgeIndexedDashaTimeline } from '../../frontend/src/utils/jyotisha-explorer-data.js';
import { memoryStore } from '../src/utils/seedData.js';
import { signAccessToken } from './helpers/auth.js';
import { JYOTISHA_REPORT_CAPABILITY_VERSION } from '../../shared/jyotisha-report-capabilities.js';
import { inspectVimshottariDashaSnapshot } from '../../shared/jyotisha-dasha-snapshot.js';
import { readFileSync } from 'node:fs';
import { MakeTime, RotateVector, Rotation_EQJ_ECT } from 'astronomy-engine';

// Independent transform pins; never source these values from a Horizons fixture.
// JPL Horizons manual: the J2000 standard ecliptic uses fixed IAU76/80 obliquity
// 84381.448 arcseconds relative to ICRF: https://ssd.jpl.nasa.gov/horizons/manual.html
// The matrix is the 2023-10-11 official IAU SOFA C iauBp06 `rb` result at J2000.
// SOFA defines `rb` as GCRS -> mean J2000.0; source/release/manual:
// https://www.iausofa.org/2023-10-11c and https://www.iausofa.org/s/manual_c.pdf
const JPL_HORIZONS_FIXED_OBLIQUITY_ARCSECONDS = 84381.448;
const SOFA_BP06_RB_GCRS_TO_MEAN_J2000 = Object.freeze([
  Object.freeze([0.99999999999999412, -7.0783689609715561e-8, 8.0562139776131861e-8]),
  Object.freeze([7.0783686946376763e-8, 0.99999999999999689, 3.3059437354321375e-8]),
  Object.freeze([-8.0562142116200575e-8, -3.3059431692183949e-8, 0.99999999999999623]),
]);

let server;
let apiRoot;

before(async () => {
  const port = await new Promise((resolve, reject) => {
    server = app.listen(0, '127.0.0.1', () => resolve(server.address().port));
    server.once('error', reject);
  });
  apiRoot = `http://127.0.0.1:${port}/api/v1`;
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
});

const send = (path, { token, method = 'GET', body } = {}) => fetch(`${apiRoot}${path}`, {
  method,
  headers: {
    ...(body ? { 'content-type': 'application/json' } : {}),
    ...(token ? { authorization: `Bearer ${token}` } : {}),
  },
  ...(body ? { body: JSON.stringify(body) } : {}),
});

const chartInput = {
  name: 'Example',
  dateOfBirth: '1996-04-14',
  exactBirthTime: '07:30',
  birthCountry: 'Nepal',
  birthCity: 'Kathmandu',
  latitude: 27.7172,
  longitude: 85.324,
  elevationMeters: 1400,
  timeZone: 'Asia/Kathmandu',
  chartLayout: 'north_indian',
};

test('Kundali birth-date conversion preserves the selected calendar and reports exact supported ranges', () => {
  const ad = resolveKundaliBirthDate('2026-12-08', 'ad');
  assert.equal(ad.originalDate, '2026-12-08');
  assert.equal(ad.originalCalendar, 'ad');
  assert.equal(ad.gregorianDate, '2026-12-08');
  assert.equal(ad.bikramSambatDate, '2083-08-22');
  assert.equal(ad.conversionStatus, 'converted');

  const bs = resolveKundaliBirthDate('2083-08-22', 'bs');
  assert.equal(bs.originalDate, '2083-08-22');
  assert.equal(bs.originalCalendar, 'bs');
  assert.equal(bs.gregorianDate, '2026-12-08');
  assert.equal(bs.bikramSambatDate, '2083-08-22');
  assert.equal(bs.converter, BS_DATE_CONVERTER.source);
  assert.deepEqual(bs.ranges, { ad: { start: '1921-04-13', end: '2040-12-31' }, bs: { start: '1978-01-01', end: '2099-12-31' } });
  assert.equal(resolveKundaliBirthDate('1978-01-01', 'bs').gregorianDate, '1921-04-13');
  assert.equal(resolveKundaliBirthDate('2099-12-31', 'bs').gregorianDate, '2043-04-14');
  assert.equal(resolveKundaliBirthDate('1921-04-13', 'ad').bikramSambatDate, '1978-01-01');
  assert.ok(resolveKundaliBirthDate('2040-12-31', 'ad').bikramSambatDate);

  const outsideAdConversionRange = resolveKundaliBirthDate('1800-01-01', 'ad');
  assert.equal(outsideAdConversionRange.gregorianDate, '1800-01-01');
  assert.equal(outsideAdConversionRange.bikramSambatDate, null);
  assert.equal(outsideAdConversionRange.conversionStatus, 'bs_conversion_out_of_supported_range');
  assert.throws(() => resolveKundaliBirthDate('1977-12-31', 'bs'), /within 1978-01-01–2099-12-31/);
  assert.throws(() => resolveKundaliBirthDate('2083-08-32', 'bs'), /real Bikram Sambat date/);
  assert.throws(() => resolveKundaliBirthDate('2083-08-22', 'unsupported'), /Choose Gregorian/);
});

test('calendar dates, location, sunrise timing, BS range, and observance labels are calculated honestly', () => {
  assert.equal(isValidGregorianDate('2024-02-29'), true);
  assert.equal(isValidGregorianDate('2025-02-29'), false);
  assert.throws(() => normalizeLocation({ latitude: 91, longitude: 0, timeZone: 'Asia/Kathmandu' }), /Latitude/);
  assert.throws(() => normalizeLocation({ latitude: 0, longitude: 0, timeZone: 'Mars/Olympus' }), /IANA timezone/);

  const kathmandu = computePanchangaForDate('2026-12-08');
  const dubai = computePanchangaForDate('2026-12-08', {
    city: 'Dubai', country: 'United Arab Emirates', latitude: 25.2048, longitude: 55.2708,
    elevationMeters: 5, timeZone: 'Asia/Dubai',
  });
  assert.equal(kathmandu.status, 'calculated');
  assert.equal(kathmandu.bikramSambat.year, 2083);
  assert.match(kathmandu.panchanga.sunrise, /AM|PM/);
  assert.match(kathmandu.panchanga.sunset, /AM|PM/);
  assert.ok(kathmandu.panchanga.sunriseIso);
  assert.ok(kathmandu.panchanga.rahuKaal.start);
  assert.equal(kathmandu.panchanga.tithi, 'Krishna Amavasya');
  assert.ok(kathmandu.observances.some((item) => item.id === 'amavasya'));
  assert.equal(kathmandu.editorialFestivals.length, 0);
  assert.equal(kathmandu.panchanga.sourceType, 'calculated_astronomical_data');
  assert.match(kathmandu.calculation.engine, /Astronomy Engine/);
  assert.match(kathmandu.calculation.ayanamsha, /approximation/);
  assert.equal(dubai.location.timeZone, 'Asia/Dubai');
  assert.notEqual(dubai.panchanga.sunriseIso, kathmandu.panchanga.sunriseIso);

  assert.equal(computePanchangaForDate('1920-12-31').bikramSambat, null);
  assert.equal(computePanchangaForDate('2040-12-31').bikramSambat.year, 2097);
  assert.equal(computePanchangaForDate('2041-01-01').bikramSambat, null);
  assert.equal(computePanchangaRange('2026-12-08', '2026-12-10').length, 3);
  assert.throws(() => computePanchangaRange('2026-12-10', '2026-12-08'), /between 1 and/);
});

test('birth time conversion rejects daylight-saving gaps and duplicated local clock times', () => {
  assert.throws(() => localDateTimeToUtc('2024-03-10', '02:30', 'America/New_York'), /does not exist/);
  assert.throws(() => localDateTimeToUtc('2024-11-03', '01:30', 'America/New_York'), /occurs twice/);
  const resolved = localDateTimeToUtc('2024-06-01', '12:00', 'America/New_York');
  assert.equal(resolved.offsetMinutes, -240);
  assert.equal(resolved.instant.toISOString(), '2024-06-01T16:00:00.000Z');
});

// Independent values from the NASA/JPL Horizons API using DE441: COMMAND=301,
// EPHEM_TYPE=OBSERVER, CENTER=500@399 (geocenter), QUANTITIES=31, TIME_TYPE=UT,
// TLIST_TYPE=JD, CSV_FORMAT=YES, EXTRA_PREC=YES. Horizons labels these as
// apparent geocentric IAU76/80 ecliptic-of-date coordinates (with light-time,
// gravitational deflection, and stellar aberration). API/docs:
// https://ssd-api.jpl.nasa.gov/doc/horizons.html
// https://ssd.jpl.nasa.gov/horizons/manual.html
// This checks only the local tropical Moon longitude, not Lahiri ayanamsha,
// the complete planetary ephemeris, or Dasha/outcome accuracy.
// Observer-table Q31 values remain coarse apparent-position spot checks, not exact ECT references.
test('tropical Moon longitude stays within 0.003 degrees of JPL Horizons DE441 reference epochs', () => {
  const references = [
    { instant: '1996-04-14T01:45:00.000Z', jdUt: 2450187.572916667, longitude: 335.1264146 },
    { instant: '2000-01-01T12:00:00.000Z', jdUt: 2451545.000000000, longitude: 223.3237860 },
    { instant: '2020-01-01T00:00:00.000Z', jdUt: 2458849.500000000, longitude: 346.1383767 },
    { instant: '2026-12-08T00:00:00.000Z', jdUt: 2461382.500000000, longitude: 244.4856600 },
  ];
  const toleranceDegrees = 0.003;

  for (const reference of references) {
    const actual = getTropicalLongitudes(new Date(reference.instant)).Moon;
    const difference = ((actual - reference.longitude + 540) % 360) - 180;
    assert.ok(
      Math.abs(difference) <= toleranceDegrees,
      `JPL DE441 Moon longitude at JD(UT) ${reference.jdUt}: expected ${reference.longitude}°, got ${actual}° (difference ${difference}°)`,
    );
  }
});

test('JPL and SOFA transform constants are pinned independently of the Horizons fixtures', () => {
  const fixtures = [
    JSON.parse(readFileSync(new URL('./fixtures/de441-moon-annual-1800-2100.json', import.meta.url), 'utf8')),
    JSON.parse(readFileSync(new URL('./fixtures/de441-moon-daily-2020.json', import.meta.url), 'utf8')),
  ];

  for (const fixture of fixtures) {
    assert.equal(fixture.metadata.horizonsFixedObliquityArcseconds, JPL_HORIZONS_FIXED_OBLIQUITY_ARCSECONDS);
    assert.deepEqual(fixture.metadata.iau2006Bp06Rb, SOFA_BP06_RB_GCRS_TO_MEAN_J2000);
  }
});

test('tropical Moon matches annual JPL DE441 geometric vectors across 1800–2100 at exact TT epochs', () => {
  const fixture = JSON.parse(readFileSync(new URL('./fixtures/de441-moon-annual-1800-2100.json', import.meta.url), 'utf8'));
  const spotCheck = JYOTISHA_CALCULATION_MANIFEST.validation.componentReferenceSpotChecks.tropicalMoonDe441AnnualPointSamples;
  assert.equal(fixture.references.length, 301);
  assert.deepEqual(fixture.references.map((reference) => reference.year), Array.from({ length: 301 }, (_, index) => 1800 + index));
  assert.equal(fixture.references[0].instantUtc, '1800-01-01T00:00:00.000Z');
  assert.equal(fixture.references.at(-1).instantUtc, '2100-01-01T00:00:00.000Z');
  assert.equal(spotCheck.epochs.sampleCount, fixture.references.length);
  assert.equal(spotCheck.comparisonToleranceArcseconds, 10.8);
  assert.equal(spotCheck.certifiedAcrossSupportedDateRange, false);
  assert.equal(JYOTISHA_CALCULATION_MANIFEST.validation.independentlyComparedToProfessionalEphemeris, false);
  assert.equal(JYOTISHA_CALCULATION_MANIFEST.validation.professionalEphemerisCertified, false);

  // JPL Horizons: COMMAND=301 relative to geocenter 399, DE441, VEC_CORR=NONE,
  // Ecliptic of J2000.0 / ICRF, with each app-derived TT epoch requested explicitly.
  // The fixed 84381.448" Horizons obliquity maps ecliptic vectors to ICRF equatorial;
  // the official SOFA 2023-10-11 BP06 RB matrix maps GCRS to mean J2000.0; Astronomy
  // Engine 2.1.19 then maps EQJ to its ECT output convention. Docs: JPL Horizons manual
  // (https://ssd.jpl.nasa.gov/horizons/manual.html), SOFA BP06 (https://www.iausofa.org/s/manual_c.pdf).
  const epsilon = JPL_HORIZONS_FIXED_OBLIQUITY_ARCSECONDS * Math.PI / (180 * 3600);
  const cosEpsilon = Math.cos(epsilon);
  const sinEpsilon = Math.sin(epsilon);
  const rb = SOFA_BP06_RB_GCRS_TO_MEAN_J2000;
  let maximumDifferenceArcseconds = 0;

  for (const reference of fixture.references) {
    const date = new Date(reference.instantUtc);
    const time = MakeTime(date);
    const appJdTt = 2451545 + time.tt;
    assert.ok(Math.abs(appJdTt - Number(reference.jdTtInput)) <= 1e-9, `fixture TT epoch matches Astronomy Engine at ${reference.year}`);

    const [xEcl, yEcl, zEcl] = [reference.xAu, reference.yAu, reference.zAu].map(Number);
    const icrf = [xEcl, cosEpsilon * yEcl - sinEpsilon * zEcl, sinEpsilon * yEcl + cosEpsilon * zEcl];
    const eqj = rb.map((row) => row[0] * icrf[0] + row[1] * icrf[1] + row[2] * icrf[2]);
    const ect = RotateVector(Rotation_EQJ_ECT(date), { x: eqj[0], y: eqj[1], z: eqj[2], t: time });
    const referenceLongitude = (Math.atan2(ect.y, ect.x) * 180 / Math.PI + 360) % 360;
    const actual = getTropicalLongitudes(date).Moon;
    const differenceArcseconds = (((actual - referenceLongitude + 540) % 360) - 180) * 3600;

    assert.ok(
      Math.abs(differenceArcseconds) <= spotCheck.comparisonToleranceArcseconds,
      `JPL DE441 geometric Moon at ${reference.year} Jan 1: expected ${referenceLongitude}°, got ${actual}° (difference ${differenceArcseconds} arcsec)`,
    );
    if (Math.abs(differenceArcseconds) > maximumDifferenceArcseconds) {
      maximumDifferenceArcseconds = Math.abs(differenceArcseconds);
    }
  }

  assert.ok(Math.abs(maximumDifferenceArcseconds - spotCheck.maxObservedDifferenceArcseconds) < 0.000001);
});

test('tropical Moon matches daily JPL DE441 geometric vectors at all 2020 UTC-midnight points', () => {
  const fixture = JSON.parse(readFileSync(new URL('./fixtures/de441-moon-daily-2020.json', import.meta.url), 'utf8'));
  const spotCheck = JYOTISHA_CALCULATION_MANIFEST.validation.componentReferenceSpotChecks.tropicalMoonDe441Daily2020PointSamples;
  const references = fixture.references;
  const expectedInstants = Array.from({ length: 366 }, (_, index) => new Date(Date.UTC(2020, 0, 1 + index)).toISOString());

  assert.equal(references.length, 366);
  assert.deepEqual(references.map((reference) => reference.instantUtc), expectedInstants);
  assert.equal(fixture.metadata.sourceUrl, 'https://ssd.jpl.nasa.gov/api/horizons.api');
  assert.equal(fixture.metadata.sourceDocumentationUrl, 'https://ssd-api.jpl.nasa.gov/doc/horizons.html');
  assert.equal(fixture.metadata.sourceManualUrl, 'https://ssd.jpl.nasa.gov/horizons/manual.html');
  assert.deepEqual(fixture.metadata.apiSignature, { source: 'NASA/JPL Horizons API', version: '1.2' });
  assert.equal(fixture.metadata.request.TIME_TYPE, 'UT');
  assert.equal(fixture.metadata.request.TLIST_TYPE, 'JD');
  assert.equal(fixture.metadata.request.COMMAND, '301');
  assert.equal(fixture.metadata.request.CENTER, '500@399 (Earth station 500 geocenter relative to Earth body 399)');
  assert.equal(fixture.metadata.request.VEC_CORR, 'NONE (geometric state vectors)');
  assert.equal(fixture.metadata.request.REF_PLANE, 'ECLIPTIC (Ecliptic of J2000.0)');
  assert.equal(fixture.metadata.request.REF_SYSTEM, 'ICRF');
  assert.equal(fixture.metadata.sampling.sampleCount, 366);
  assert.equal(fixture.metadata.sampling.startUtc, '2020-01-01T00:00:00.000Z');
  assert.equal(fixture.metadata.sampling.endUtc, '2020-12-31T00:00:00.000Z');
  assert.equal(fixture.metadata.sampling.batches.length, 12);
  assert.equal(fixture.metadata.sampling.batches.reduce((total, batch) => total + batch.sampleCount, 0), 366);
  fixture.metadata.sampling.batches.forEach((batch, index) => {
    assert.equal(batch.month, `2020-${String(index + 1).padStart(2, '0')}`);
    assert.equal(batch.sampleCount, new Date(Date.UTC(2020, index + 1, 0)).getUTCDate());
    assert.ok(batch.requestUrlLengthCharacters > 0 && batch.requestUrlLengthCharacters <= 7000);
  });

  const response = fixture.metadata.responseMetadata;
  assert.match(response.targetHeader, /Moon \(301\).*\{source: DE441\}/);
  assert.match(response.centerHeader, /Earth \(399\).*\{source: DE441\}/);
  assert.match(response.outputTypeHeader, /GEOMETRIC cartesian states/i);
  assert.match(response.outputUnitsHeader, /AU-D/);
  assert.match(response.referenceFrameHeader, /Ecliptic of J2000\.0/);
  assert.match(response.obliquityHeader, /84381\.448 arcseconds/);
  assert.match(response.geometricCorrectionHeader, /NO corrections or aberrations/i);
  assert.match(response.icrfAxisHeader, /ICRF/);

  assert.equal(spotCheck.epochs.start, '2020-01-01');
  assert.equal(spotCheck.epochs.end, '2020-12-31');
  assert.equal(spotCheck.epochs.sampleCount, references.length);
  assert.equal(spotCheck.epochs.cadence, 'daily at 00:00 UTC');
  assert.equal(spotCheck.timeScale, 'UT (explicit JD(UT) epochs supplied for every UTC-midnight sample)');
  assert.equal(spotCheck.comparisonToleranceArcseconds, 10.8);
  assert.equal(spotCheck.maxObservedDifferenceEpoch, '2020-03-09T00:00:00.000Z');
  assert.equal(spotCheck.certifiedAcrossSupportedDateRange, false);
  assert.match(spotCheck.coverageNote, /discrete daily points/i);
  assert.match(spotCheck.coverageNote, /not continuous coverage/i);
  assert.equal(JYOTISHA_CALCULATION_MANIFEST.validation.independentlyComparedToProfessionalEphemeris, false);
  assert.equal(JYOTISHA_CALCULATION_MANIFEST.validation.professionalEphemerisCertified, false);
  assert.equal(JYOTISHA_CALCULATION_MANIFEST.validation.personalizedPredictionsGenerated, false);

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const epsilon = JPL_HORIZONS_FIXED_OBLIQUITY_ARCSECONDS * Math.PI / (180 * 3600);
  const cosEpsilon = Math.cos(epsilon);
  const sinEpsilon = Math.sin(epsilon);
  const rb = SOFA_BP06_RB_GCRS_TO_MEAN_J2000;
  let maximumDifferenceArcseconds = 0;
  let maximumDifferenceEpoch = '';
  let sumAbsoluteDifferenceArcseconds = 0;
  let sumSquaredDifferenceArcseconds = 0;

  for (const reference of references) {
    const date = new Date(reference.instantUtc);
    const expectedJdUt = 2440587.5 + date.getTime() / 86400000;
    assert.ok(Math.abs(expectedJdUt - Number(reference.jdUtInput)) <= 1e-9, `JD(UT) input matches ${reference.instantUtc}`);
    assert.equal(reference.jdUtInput, reference.jdUtOutput, `Horizons returned the exact requested JD(UT) at ${reference.instantUtc}`);
    assert.equal(
      reference.horizonsTimestamp,
      `A.D. 2020-${monthNames[date.getUTCMonth()]}-${String(date.getUTCDate()).padStart(2, '0')} 00:00:00.0000`,
      `Horizons timestamp matches ${reference.instantUtc}`,
    );
    const [xEcl, yEcl, zEcl] = [reference.xAu, reference.yAu, reference.zAu].map(Number);
    assert.ok([xEcl, yEcl, zEcl].every(Number.isFinite), `finite DE441 vector at ${reference.instantUtc}`);
    const icrf = [xEcl, cosEpsilon * yEcl - sinEpsilon * zEcl, sinEpsilon * yEcl + cosEpsilon * zEcl];
    const eqj = rb.map((row) => row[0] * icrf[0] + row[1] * icrf[1] + row[2] * icrf[2]);
    const time = MakeTime(date);
    const ect = RotateVector(Rotation_EQJ_ECT(date), { x: eqj[0], y: eqj[1], z: eqj[2], t: time });
    const referenceLongitude = (Math.atan2(ect.y, ect.x) * 180 / Math.PI + 360) % 360;
    const actual = getTropicalLongitudes(date).Moon;
    const differenceArcseconds = (((actual - referenceLongitude + 540) % 360) - 180) * 3600;
    const absoluteDifferenceArcseconds = Math.abs(differenceArcseconds);

    assert.ok(
      absoluteDifferenceArcseconds <= spotCheck.comparisonToleranceArcseconds,
      `JPL DE441 daily Moon at ${reference.instantUtc}: expected ${referenceLongitude}°, got ${actual}° (difference ${differenceArcseconds} arcsec)`,
    );
    sumAbsoluteDifferenceArcseconds += absoluteDifferenceArcseconds;
    sumSquaredDifferenceArcseconds += differenceArcseconds * differenceArcseconds;
    if (absoluteDifferenceArcseconds > maximumDifferenceArcseconds) {
      maximumDifferenceArcseconds = absoluteDifferenceArcseconds;
      maximumDifferenceEpoch = reference.instantUtc;
    }
  }

  assert.equal(maximumDifferenceEpoch, spotCheck.maxObservedDifferenceEpoch);
  assert.ok(Math.abs(maximumDifferenceArcseconds - spotCheck.maxObservedDifferenceArcseconds) < 0.000001);
  assert.ok(Math.abs(sumAbsoluteDifferenceArcseconds / references.length - spotCheck.meanAbsoluteDifferenceArcseconds) < 0.000001);
  assert.ok(Math.abs(Math.sqrt(sumSquaredDifferenceArcseconds / references.length) - spotCheck.rmsDifferenceArcseconds) < 0.000001);
});

// The official Swiss Ephemeris manual's Appendix E reproduces mean-Lahiri
// values from IAE 1989 p. 512 for 1 Jan 1950 (23°09'30.79"), 1989
// (23°42'12.34"), and 1990 (23°43'02.62"). Its own original-IAU-1976,
// no-nutation calculation differs from the 1950 IAE value by 0.47" and the
// manual notes ambiguity in reproducing mean values and the "1989.0" epoch.
// Keep a wider 0.5" tolerance for that historical point; 1989/1990 remain
// 0.05" checks. These sparse points are not certification across dates.
test('linear mean Lahiri offset matches three published IAE point samples with declared tolerances', () => {
  const spotCheck = JYOTISHA_CALCULATION_MANIFEST.validation.componentReferenceSpotChecks.lahiriMeanAyanamsha;
  const references = [
    { date: '1950-01-01', instant: '1950-01-01T00:00:00.000Z', jdReference: 2433282.5, degrees: 23 + 9 / 60 + 30.79 / 3600, toleranceArcseconds: spotCheck.historical1950ToleranceArcseconds },
    { date: '1989-01-01', instant: '1989-01-01T00:00:00.000Z', jdReference: 2447527.5, degrees: 23 + 42 / 60 + 12.34 / 3600, toleranceArcseconds: spotCheck.comparisonToleranceArcseconds },
    { date: '1990-01-01', instant: '1990-01-01T00:00:00.000Z', jdReference: 2447892.5, degrees: 23 + 43 / 60 + 2.62 / 3600, toleranceArcseconds: spotCheck.comparisonToleranceArcseconds },
  ];
  assert.deepEqual(spotCheck.epochs, references.map(({ date }) => date));
  assert.equal(spotCheck.comparisonToleranceArcseconds, 0.05);
  assert.equal(spotCheck.historical1950ToleranceArcseconds, 0.5);
  assert.equal(spotCheck.certifiedAcrossSupportedDateRange, false);
  assert.equal(JYOTISHA_CALCULATION_MANIFEST.validation.independentlyComparedToProfessionalEphemeris, false);
  assert.equal(JYOTISHA_CALCULATION_MANIFEST.validation.professionalEphemerisCertified, false);

  let maximumDifferenceArcseconds = 0;
  for (const reference of references) {
    const actual = getLahiriAyanamshaDegrees(new Date(reference.instant));
    const differenceArcseconds = (((actual - reference.degrees + 540) % 360) - 180) * 3600;
    maximumDifferenceArcseconds = Math.max(maximumDifferenceArcseconds, Math.abs(differenceArcseconds));
    assert.ok(
      Math.abs(differenceArcseconds) <= reference.toleranceArcseconds,
      `IAE mean Lahiri at JD ${reference.jdReference}: expected ${reference.degrees}°, got ${actual}° (difference ${differenceArcseconds} arcsec)`,
    );
  }
  assert.ok(Math.abs(maximumDifferenceArcseconds - spotCheck.maxObservedDifferenceArcseconds) < 0.000001);
});

test('sidereal daily motion classifies direct and retrograde positions from a centered 24-hour sample', () => {
  const retrogradeSeason = getSiderealDailyMotion(new Date('2024-04-10T12:00:00.000Z'));
  assert.ok(retrogradeSeason.Mercury < 0);
  assert.ok(retrogradeSeason.Jupiter > 0);
  assert.ok(retrogradeSeason.Rahu < 0);
  assert.ok(retrogradeSeason.Ketu < 0);
  assert.ok(Object.values(retrogradeSeason).every(Number.isFinite));

  const directSeason = getSiderealDailyMotion(new Date('2024-07-01T12:00:00.000Z'));
  assert.ok(directSeason.Mercury > 0);
  assert.throws(() => getSiderealDailyMotion(new Date('invalid')), /valid instant/);
  assert.throws(() => getSiderealDailyMotion(new Date('2024-04-10T12:00:00.000Z'), 0), /half-window/);

  const wrapInstant = new Date('2024-04-13T06:00:00.000Z');
  const before = getSiderealLongitudes(new Date(wrapInstant.getTime() - 12 * 60 * 60 * 1000)).positions.Sun;
  const after = getSiderealLongitudes(new Date(wrapInstant.getTime() + 12 * 60 * 60 * 1000)).positions.Sun;
  assert.ok(before > 359 && after < 1, 'the sample crosses the 360°/0° boundary');
  assert.ok(getSiderealDailyMotion(wrapInstant).Sun > 0, 'the shortest wrapped delta retains direct motion');
});

test('Parashari varga mappings cover all 16 charts and preserve unequal/special segment conventions', () => {
  const position = (sign, degree, division) => calculateParashariVargaPosition(sign, degree, division);
  assert.deepEqual(SHODASHAVARGA_DIVISIONS, [1, 2, 3, 4, 7, 9, 10, 12, 16, 20, 24, 27, 30, 40, 45, 60]);
  const mappingCases = [
    [0, 12.5, 1, 0, 12.5],
    [0, 0, 2, 4, 0], [0, 15, 2, 3, 0], [1, 0, 2, 3, 0], [1, 15, 2, 4, 0],
    [0, 10, 3, 4, 0], [0, 7.5, 4, 3, 0],
    [0, 0, 7, 0, 0], [1, 0, 7, 7, 0],
    [0, 0, 9, 0, 0], [1, 0, 9, 9, 0], [2, 0, 9, 6, 0],
    [0, 0, 10, 0, 0], [1, 0, 10, 9, 0], [0, 2.5, 12, 1, 0],
    [0, 1.875, 16, 1, 0], [0, 1.5, 20, 1, 0], [0, 0, 24, 4, 0], [1, 0, 24, 3, 0],
    [0, 0, 40, 0, 0], [1, 0, 40, 6, 0],
  ];
  for (const [sign, degree, division, expectedSign, expectedDegree] of mappingCases) {
    assert.deepEqual([position(sign, degree, division).signIndex, position(sign, degree, division).degreeInVarga], [expectedSign, expectedDegree], `D${division} mapping for sign ${sign} at ${degree}°`);
  }
  assert.deepEqual([position(0, 5, 16).signIndex, position(0, 5, 16).degreeInVarga], [2, 20]);
  assert.deepEqual([position(0, 8, 20).signIndex, position(0, 8, 20).degreeInVarga], [5, 10]);
  assert.deepEqual([position(0, 6, 24).signIndex, position(0, 6, 24).degreeInVarga], [8, 24]);
  assert.deepEqual([position(4, 5, 27).signIndex, position(4, 5, 27).segmentNumber], [4, 5]);
  assert.deepEqual([position(0, 0, 27).signIndex, position(1, 0, 27).signIndex, position(2, 0, 27).signIndex, position(3, 0, 27).signIndex], [0, 3, 6, 9]);
  assert.deepEqual([position(0, 14, 30).signIndex, position(0, 14, 30).degreeInVarga, position(0, 14, 30).segmentStartDegree, position(0, 14, 30).segmentEndDegree], [8, 15, 10, 18]);
  assert.deepEqual([position(1, 22, 30).signIndex, position(1, 22, 30).degreeInVarga, position(1, 22, 30).segmentStartDegree, position(1, 22, 30).segmentEndDegree], [9, 12, 20, 25]);
  assert.deepEqual([position(0, 5, 30).signIndex, position(0, 5, 30).degreeInVarga, position(0, 5, 30).segmentNumber], [10, 0, 2]);
  assert.equal(position(1, 0, 40).signIndex, 6, 'D40 even signs start from Libra');
  assert.deepEqual([position(0, 0, 45).signIndex, position(1, 0, 45).signIndex, position(2, 0, 45).signIndex], [0, 4, 8]);
  assert.deepEqual([position(0, 0.25, 60).signIndex, position(1, 0.25, 60).signIndex, position(1, 0.25, 60).degreeInVarga], [0, 0, 15]);
  assert.deepEqual([position(0, 0.5, 60).signIndex, position(0, 0.5, 60).degreeInVarga], [1, 0]);
  assert.ok(position(0, 29.999999, 9).degreeInVarga >= 0, 'the upper edge remains inside the source sign');
  assert.throws(() => position(0, -0.000001, 9), /within that sign in \[0, 30\)/);
  assert.throws(() => position(0, 30, 9), /within that sign in \[0, 30\)/);
  assert.throws(() => position(0, 30.000001, 9), /within that sign in \[0, 30\)/);
  assert.throws(() => position(0, 0, 5), /not implemented/);
});

test('local Jyotisha calculation returns documented chart foundations and nested Dasha periods', () => {
  const result = calculateVedicKundali(chartInput, new Date('2026-12-08T00:00:00.000Z'));
  const data = result.featureData;
  const forgedConversionSummary = calculateVedicKundali({
    ...chartInput,
    birthDateConversion: { gregorianDate: chartInput.dateOfBirth, originalDate: '2099-99-99', originalCalendar: 'bs', bikramSambatDate: '2099-99-99', converter: 'untrusted' },
  }, new Date('2026-12-08T00:00:00.000Z')).featureData.birthSummary;
  assert.equal(forgedConversionSummary.birthDateOriginal, chartInput.dateOfBirth);
  assert.equal(forgedConversionSummary.birthDateCalendar, 'ad');
  assert.notEqual(forgedConversionSummary.birthDateBikramSambat, '2099-99-99');
  assert.throws(() => calculateVedicKundali({ ...chartInput, birthDateOriginal: '2083-08-22', birthDateCalendar: 'bs' }, new Date('2026-12-08T00:00:00.000Z')), /does not match/);
  assert.throws(() => calculateVedicKundali(chartInput, new Date('invalid')), /valid Date/);
  const alternateLayoutData = calculateVedicKundali({ ...chartInput, chartLayout: 'south_indian' }, new Date('2026-12-08T00:00:00.000Z')).featureData;
  assert.deepEqual(alternateLayoutData, data, 'North/South display layout must not change planetary or divisional calculations');
  assert.equal(result.success, true);
  assert.equal(data.planetaryPositions.length, 9);
  assert.equal(data.d1Chart.division, 'D1');
  assert.equal(data.d9Chart.division, 'D9');
  assert.equal(data.d10Chart.division, 'D10');
  assert.equal(data.extendedDivisionalCharts.length, 13);
  const allDivisions = [data.d1Chart.division, data.d9Chart.division, data.d10Chart.division, ...data.extendedDivisionalCharts.map((chart) => chart.division)];
  assert.deepEqual(allDivisions.map((division) => Number(division.slice(1))).sort((a, b) => a - b), SHODASHAVARGA_DIVISIONS);
  assert.ok([data.d1Chart, data.d9Chart, data.d10Chart, ...data.extendedDivisionalCharts].every((chart) => chart.placements.length === 9 && chart.houses.length === 12));
  assert.ok(data.d1Chart.placements.every((placement) => Math.abs(placement.degree - placement.degreeInVarga) < 0.001));
  assert.match(result.engine.vargaConvention, /D27.*D30.*D60/);
  assert.ok(data.planetaryPositions.every((planet) => Number.isFinite(planet.longitude) && Number.isInteger(planet.pada)));
  assert.ok(data.planetaryPositions.every((planet) => ['direct', 'retrograde'].includes(planet.motionDirection) && Number.isFinite(planet.dailyMotionDegPerDay)));
  assert.match(result.engine.motionConvention, /centered 24-hour difference/);
  assert.ok(data.d1Chart.houses.some((house) => house.isLagna));
  assert.ok(data.vimshottariDasha.current.mahadasha);
  assert.ok(data.vimshottariDasha.current.antardasha);
  assert.ok(data.vimshottariDasha.current.pratyantardasha);
  assert.equal(data.vimshottariDasha.asOf, '2026-12-08T00:00:00.000Z');
  assert.equal(data.vimshottariDasha.asOf, data.currentTransits.calculatedAt);
  assert.equal(data.yoginiDasha.birthNakshatraName, data.birthSummary.moonNakshatra.name);
  assert.equal(data.yoginiDasha.mahadashaSequence[0].lord, data.yoginiDasha.birthMahadashaLord);
  assert.equal(data.yoginiDasha.mahadashaSequence.reduce((sum, period) => sum + period.years, 0), 36);
  assert.equal(data.yoginiDasha.birthMahadashaAntardashas.length, 8);
  assert.equal(Object.hasOwn(data.yoginiDasha, 'start'), false, 'Yogini facts contain no calendar boundaries');
  const ageTimeline = data.vimshottariDasha.ageIndexedTimeline;
  const dashaOrder = ['Ketu', 'Venus', 'Sun', 'Moon', 'Mars', 'Rahu', 'Jupiter', 'Saturn', 'Mercury'];
  const yearMs = 365.2425 * 86400000;
  const birthMs = Date.parse(ageTimeline.birthInstant);
  const horizonMs = birthMs + 120 * yearMs;
  assert.equal(ageTimeline.horizonAgeYears, 120);
  assert.equal(ageTimeline.ageBasis, 'elapsed_mean_solar_years_from_exact_birth_instant');
  assert.equal(ageTimeline.periods.length, 10);
  assert.equal(ageTimeline.periods[0].ageStartYears, 0);
  assert.ok(Date.parse(ageTimeline.periods[0].start) <= birthMs);
  assert.equal(ageTimeline.periods.at(-1).ageEndYears, 120);
  assert.ok(Date.parse(ageTimeline.periods.at(-1).end) > horizonMs);
  assert.equal(ageTimeline.periods.at(-1).endsAfterHorizon, true);
  const firstLordIndex = dashaOrder.indexOf(ageTimeline.periods[0].lord);
  assert.equal(ageTimeline.periods[0].lord, data.vimshottariDasha.birthMahadashaLord);
  assert.deepEqual(ageTimeline.periods.slice(0, 9).map((period) => period.lord),
    dashaOrder.map((_, index) => dashaOrder[(firstLordIndex + index) % dashaOrder.length]));
  const projectedTimeline = getAgeIndexedDashaTimeline({ vimshottariDasha: data.vimshottariDasha });
  assert.ok(projectedTimeline, 'frontend validation accepts the exact backend-generated age-indexed timeline');
  assert.deepEqual(projectedTimeline.periods.map((period) => period.lord), ageTimeline.periods.map((period) => period.lord));
  for (const [index, maha] of ageTimeline.periods.entries()) {
    assert.ok(maha.antardashas.length > 0 && maha.antardashas.length <= 9);
    assert.ok(Math.abs(maha.antardashas[0].ageStartYears - maha.ageStartYears) <= 0.00001);
    assert.ok(Math.abs(maha.antardashas.at(-1).ageEndYears - maha.ageEndYears) <= 0.00001);
    if (index > 0) assert.equal(ageTimeline.periods[index - 1].end, maha.start, 'Mahadasha boundaries are exact and contiguous');
    for (const [antarIndex, antar] of maha.antardashas.entries()) {
      assert.ok(antar.pratyantardashas.length > 0 && antar.pratyantardashas.length <= 9);
      assert.ok(Math.abs(antar.pratyantardashas[0].ageStartYears - antar.ageStartYears) <= 0.00001);
      assert.ok(Math.abs(antar.pratyantardashas.at(-1).ageEndYears - antar.ageEndYears) <= 0.00001);
      if (antarIndex > 0) assert.equal(maha.antardashas[antarIndex - 1].end, antar.start, 'Antardasha boundaries are contiguous');
      for (let subIndex = 1; subIndex < antar.pratyantardashas.length; subIndex += 1) {
        assert.equal(antar.pratyantardashas[subIndex - 1].end, antar.pratyantardashas[subIndex].start, 'Pratyantardasha boundaries are contiguous');
      }
    }
  }
  assert.equal(data.currentTransits.calculatedAt, '2026-12-08T00:00:00.000Z');
  assert.equal(data.currentTransits.positions.length, 9);
  assert.equal(new Set(data.currentTransits.positions.map((planet) => planet.name)).size, 9);
  assert.ok(data.currentTransits.positions.every((planet) => Number.isFinite(planet.longitude) && planet.longitude >= 0 && planet.longitude < 360 && planet.signIndex === Math.floor(planet.longitude / 30) && planet.degreeInSign >= 0 && planet.degreeInSign < 30));
  assert.ok(data.currentTransits.positions.every((planet) => Number.isFinite(planet.dailyMotionDegPerDay)
    && planet.motionDirection === (planet.dailyMotionDegPerDay < 0 ? 'retrograde' : 'direct')));
  assert.match(result.engine.motionConvention, /centered 24-hour difference.*not ephemeris-certified/);
  assert.match(data.currentTransits.note, /Current sidereal sky positions only/);
  assert.equal(data.birthSummary.birthDateCalendar, 'ad');
  assert.equal(data.birthSummary.birthDateGregorian, '1996-04-14');
  assert.ok(data.birthSummary.birthDateBikramSambat);
  assert.equal(data.ashtakavarga.sarvashtakavarga.total, 337);
  assert.equal(result.notConfigured.some((item) => item.feature === 'ashtakavarga'), false);
  assert.match(result.engine.siderealConvention, /approximation/);
  assert.match(result.engine.calculationMethod, /Drik-style/);
  assert.match(result.engine.calculationMethod, /Surya Siddhanta is not configured/);
  assert.throws(() => calculateVedicKundali({ ...chartInput, dateOfBirth: '1799-01-01' }, new Date('2026-12-08T00:00:00.000Z')), /1800–2100/);
});

test('backend-generated Vimshottari schedule reconciles at every nested interval boundary through age 120', () => {
  const dasha = calculateVedicKundali(chartInput, new Date('2026-12-08T00:00:00.000Z')).featureData.vimshottariDasha;
  const timeline = dasha.ageIndexedTimeline;
  const yearMs = 365.2425 * 86400000;
  const birthMs = Date.parse(timeline.birthInstant);
  const horizonMs = birthMs + timeline.horizonAgeYears * yearMs;
  const intervalCounts = { mahadasha: 0, antardasha: 0, pratyantardasha: 0 };
  const samples = [];

  assert.equal(timeline.horizonAgeYears, 120);
  const addIntervalSamples = (level, period, label) => {
    const periodStartMs = Date.parse(period.start);
    const periodEndMs = Date.parse(period.end);
    assert.ok(Number.isFinite(periodStartMs) && Number.isFinite(periodEndMs) && periodEndMs > periodStartMs, `${label} has canonical boundaries`);
    const visibleStartMs = Math.max(birthMs, periodStartMs);
    const visibleEndMs = Math.min(horizonMs, periodEndMs);
    if (visibleEndMs <= visibleStartMs) return;

    intervalCounts[level] += 1;
    samples.push(
      { level, label, point: 'start', asOfMs: visibleStartMs },
      { level, label, point: 'midpoint', asOfMs: visibleStartMs + Math.floor((visibleEndMs - visibleStartMs) / 2) },
      { level, label, point: 'end-minus-1ms', asOfMs: visibleEndMs - 1 },
    );
  };

  for (const [mahaIndex, mahadasha] of timeline.periods.entries()) {
    addIntervalSamples('mahadasha', mahadasha, `Mahadasha ${mahaIndex + 1} ${mahadasha.lord}`);
    for (const [antarIndex, antardasha] of mahadasha.antardashas.entries()) {
      addIntervalSamples('antardasha', antardasha, `Mahadasha ${mahaIndex + 1} / Antardasha ${antarIndex + 1}`);
      for (const [subIndex, pratyantardasha] of antardasha.pratyantardashas.entries()) {
        addIntervalSamples('pratyantardasha', pratyantardasha, `Mahadasha ${mahaIndex + 1} / Antardasha ${antarIndex + 1} / Pratyantardasha ${subIndex + 1}`);
      }
    }
  }

  const expectedIntervalCounts = {
    mahadasha: timeline.periods.length,
    antardasha: timeline.periods.reduce((total, period) => total + period.antardashas.length, 0),
    pratyantardasha: timeline.periods.reduce((total, period) => total + period.antardashas.reduce((sum, antar) => sum + antar.pratyantardashas.length, 0), 0),
  };
  assert.deepEqual(intervalCounts, expectedIntervalCounts, 'every returned nested interval overlaps the birth-to-120-year range');
  assert.equal(samples.length, Object.values(intervalCounts).reduce((total, count) => total + count, 0) * 3);

  const periodAt = (periods, asOfMs) => periods.find((period) => asOfMs >= Date.parse(period.start) && asOfMs < Date.parse(period.end)) || null;
  const publicPeriod = ({ lord, start, end }) => ({ lord, start, end });
  for (const sample of samples) {
    const mahadasha = periodAt(timeline.periods, sample.asOfMs);
    const antardasha = periodAt(mahadasha?.antardashas || [], sample.asOfMs);
    const pratyantardasha = periodAt(antardasha?.pratyantardashas || [], sample.asOfMs);
    assert.ok(mahadasha && antardasha && pratyantardasha, `${sample.label} ${sample.point} resolves one nested stack`);

    const asOf = new Date(sample.asOfMs);
    const snapshot = {
      ...dasha,
      asOf: asOf.toISOString(),
      current: {
        mahadasha: publicPeriod(mahadasha),
        antardasha: publicPeriod(antardasha),
        pratyantardasha: publicPeriod(pratyantardasha),
      },
    };
    const inspected = inspectVimshottariDashaSnapshot(snapshot, asOf);
    assert.equal(inspected.status, 'valid', `${sample.label} ${sample.point} at ${asOf.toISOString()}: ${inspected.reason || 'unexpected status'}`);
  }

  // This checks internal schedule/current-stack consistency under the local 365.2425-day
  // convention only; it does not validate Moon, Lahiri, ephemeris accuracy, or predictions.
});

test('calendar APIs are public, validate date/location/range inputs, and keep editorial records separate', async () => {
  const dubai = await send('/calendar/today?date=2026-12-08&city=Dubai&country=UAE&latitude=25.2048&longitude=55.2708&elevationMeters=5&timeZone=Asia%2FDubai');
  assert.equal(dubai.status, 200);
  const panchanga = (await dubai.json()).data;
  assert.equal(panchanga.location.city, 'Dubai');
  assert.equal(panchanga.panchanga.sourceType, 'calculated_astronomical_data');
  assert.equal(panchanga.editorialFestivals.length, 0);

  const invalidDate = await send('/calendar/today?date=2026-02-30');
  assert.equal(invalidDate.status, 400);
  const invalidZone = await send('/calendar/today?date=2026-12-08&timeZone=Not%2FAZone');
  assert.equal(invalidZone.status, 400);
  const invalidCoordinates = await send('/calendar/today?date=2026-12-08&latitude=100&longitude=20');
  assert.equal(invalidCoordinates.status, 400);
  const validRange = await send('/calendar/range?startDate=2026-12-01&endDate=2026-12-03&timeZone=Asia%2FKathmandu');
  assert.equal(validRange.status, 200);
  assert.equal((await validRange.json()).data.days.length, 3);
  const reversedRange = await send('/calendar/range?startDate=2026-12-10&endDate=2026-12-08');
  assert.equal(reversedRange.status, 400);
  const oversizedRange = await send('/calendar/range?startDate=2025-01-01&endDate=2026-01-02');
  assert.equal(oversizedRange.status, 400);

  const events = await send('/calendar/events?startDate=2026-12-01&endDate=2026-12-31');
  assert.equal(events.status, 200);
  assert.deepEqual((await events.json()).data, []);
});

test('Jyotisha API keeps basic fields public and never lets admin assignments manufacture paid entitlement', async () => {
  const previousConfigs = [...memoryStore.jyotishaConfigs];
  const previousMemberships = [...memoryStore.memberships];
  const previousPlans = [...memoryStore.membershipPlans];
  const previousPayments = [...memoryStore.paymentRecords];
  const tokenFor = (id, role = 'user') => signAccessToken({ _id: id, email: `${id}@example.test`, role, fullName: 'Jyotisha Test User' });
  const master = tokenFor('jyotisha-master', 'super_admin');
  const ordinaryAdmin = tokenFor('jyotisha-admin', 'admin');
  const freeUser = tokenFor('jyotisha-free-user');
  const premiumUser = tokenFor('jyotisha-premium-user');
  const pendingPremiumUser = tokenFor('jyotisha-pending-premium-user');
  const expiredPremiumUser = tokenFor('jyotisha-expired-premium-user');

  try {
    memoryStore.memberships.push(
      { _id: 'jyotisha-premium-membership-fixture', user: 'jyotisha-premium-user', planSlug: 'premium-annual', status: 'active', paymentStatus: 'paid', expiresAt: '2099-01-01T00:00:00.000Z' },
      { _id: 'jyotisha-pending-membership-fixture', user: 'jyotisha-pending-premium-user', planSlug: 'premium-annual', status: 'active', paymentStatus: 'pending', expiresAt: '2099-01-01T00:00:00.000Z' },
      { _id: 'jyotisha-expired-membership-fixture', user: 'jyotisha-expired-premium-user', planSlug: 'premium-annual', status: 'active', paymentStatus: 'paid', expiresAt: '2000-01-01T00:00:00.000Z' },
    );

    const accessResponse = await send('/jyotisha/access');
    assert.equal(accessResponse.status, 200);
    const access = (await accessResponse.json()).data;
    assert.equal(access.premiumPredictionOutlooks.available, false, 'unauthenticated visitors cannot see detailed Dasha narratives');
    assert.equal(access.premiumPredictionOutlooks.requiredEntitlement, 'premium');
    const freeAccessResponse = await send('/jyotisha/access', { token: freeUser });
    assert.equal((await freeAccessResponse.json()).data.premiumPredictionOutlooks.available, false);
    const pendingAccessResponse = await send('/jyotisha/access', { token: pendingPremiumUser });
    assert.equal((await pendingAccessResponse.json()).data.premiumPredictionOutlooks.available, false, 'pending payment is not a premium entitlement');
    const expiredAccessResponse = await send('/jyotisha/access', { token: expiredPremiumUser });
    assert.equal((await expiredAccessResponse.json()).data.premiumPredictionOutlooks.available, false, 'expired premium membership is not an entitlement');
    const premiumAccessResponse = await send('/jyotisha/access', { token: premiumUser });
    assert.equal((await premiumAccessResponse.json()).data.premiumPredictionOutlooks.available, true, 'current payment-verified premium membership authorizes detailed Dasha narratives');
    const adminAccessResponse = await send('/jyotisha/access', { token: master });
    assert.equal((await adminAccessResponse.json()).data.premiumPredictionOutlooks.available, true, 'existing privileged access behavior is preserved');
    assert.equal(access.features.basicKundali.available, true);
    assert.equal(access.features.d1Chart.available, true);
    assert.equal(access.features.d9Chart.available, false);
    assert.equal(access.features.extendedVargas.available, false);
    assert.equal(access.features.ashtakavarga.available, false);
    assert.equal(access.features.ashtakavarga.authenticationRequired, true);
    assert.equal(access.features.vimshottariDasha.authenticationRequired, true);
    assert.equal(access.checkoutEnabled, false);

    const publicSettingsResponse = await send('/jyotisha/settings');
    assert.equal(publicSettingsResponse.status, 200);
    const publicSettings = (await publicSettingsResponse.json()).data;
    assert.equal(publicSettings.publicVisibility.interactiveExplorer, true);
    assert.equal(publicSettings.publicVisibility.astrologerOption, true);
    assert.equal(publicSettings.pdfContent.chartD1, true);
    assert.equal(publicSettings.pdfContent.planetaryLongitude, true);
    assert.match(publicSettings.featureLabels.vimshottariDasha, /Yogini.*Antardasha/i);
    assert.equal(publicSettings.reportCapabilitySnapshot.version, JYOTISHA_REPORT_CAPABILITY_VERSION);
    assert.equal(publicSettings.reportCapabilitySnapshot.sections.length, 11);
    assert.deepEqual(publicSettings.reportCapabilitySnapshot.sections.filter((section) => section.capability === 'partial').map((section) => section.number), [1, 2, 4, 7, 8, 10]);

    const adminSettingsResponse = await send('/admin/jyotisha-settings', { token: master });
    assert.equal(adminSettingsResponse.status, 200);
    const adminSettings = (await adminSettingsResponse.json()).data;
    assert.match(adminSettings.featureLabels.vimshottariDasha, /Yogini.*Antardasha/i);
    assert.match(adminSettings.pdfContentLabels.vimshottariDasha, /Yogini.*Antardasha/i);
    assert.equal(adminSettings.reportCapabilitySnapshot.version, JYOTISHA_REPORT_CAPABILITY_VERSION);
    assert.equal(adminSettings.reportCapabilitySnapshot.sections.length, 11);

    const basicResponse = await send('/jyotisha/calculate', { method: 'POST', body: chartInput });
    assert.equal(basicResponse.status, 200);
    const basic = (await basicResponse.json()).data;
    assert.deepEqual(basic.calculationManifest, JYOTISHA_CALCULATION_MANIFEST);
    assert.equal(basic.reportCapabilitySnapshot.version, JYOTISHA_REPORT_CAPABILITY_VERSION);
    assert.equal(basic.reportCapabilitySnapshot.sections.length, 11);
    assert.equal(basic.calculationManifest.status, 'local-approximation-not-ephemeris-certified');
    assert.equal(basic.calculationManifest.validation.professionalEphemerisCertified, false);
    assert.ok(basic.featureData.birthSummary);
    const chartFacts = basic.featureData.introductoryInterpretation;
    assert.equal(chartFacts.type, 'deterministic_chart_facts');
    assert.equal(chartFacts.text, `Server-calculated chart facts: Lagna ${basic.featureData.birthSummary.lagna.sign}; Moon Rashi ${basic.featureData.birthSummary.moonRashi}; Birth Moon Nakshatra ${basic.featureData.birthSummary.moonNakshatra.name}.`);
    assert.doesNotMatch(chartFacts.text, /associates|qualities|themes|prediction|advice/i);
    assert.ok(basic.featureData.planetaryPositions);
    assert.match(basic.featureData.planetaryDignityConvention, /sign\/degree categories only; not an overall strength, affliction, or prediction assessment/);
    assert.ok(basic.featureData.planetaryPositions.every((planet) => typeof planet.dignity === 'string'));
    assert.ok(basic.featureData.planetaryPositions.every((planet) => Number.isFinite(planet.dailyMotionDegPerDay)
      && ['direct', 'retrograde'].includes(planet.motionDirection)));
    assert.ok(basic.featureData.d1Chart);
    assert.equal(basic.featureData.d9Chart, undefined);
    assert.equal(basic.featureData.extendedDivisionalCharts, undefined);
    assert.equal(basic.featureData.ashtakavarga, undefined);
    assert.equal(basic.featureData.vimshottariDasha, undefined);
    assert.equal(basic.featureData.yoginiDasha, undefined, 'Yogini uses the same Dasha entitlement gate');
    assert.ok(basic.notConfigured.some((item) => item.feature === 'shadbala'));

    const reportsBeforeMatching = memoryStore.jyotishaReports.length;
    const genderedCalculation = await send('/jyotisha/calculate', { method: 'POST', body: { ...chartInput, gender: 'female' } });
    assert.equal(genderedCalculation.status, 200);
    const genderedData = (await genderedCalculation.json()).data.featureData;
    assert.deepEqual(genderedData.d1Chart, basic.featureData.d1Chart, 'gender metadata does not change chart calculations');
    assert.deepEqual(genderedData.planetaryPositions, basic.featureData.planetaryPositions, 'gender metadata does not change calculated planetary positions');
    assert.equal(genderedData.birthSummary.gender, 'female', 'gender is returned only as optional birth-summary metadata');
    const blankGender = await send('/jyotisha/calculate', { method: 'POST', body: { ...chartInput, gender: '' } });
    assert.equal(blankGender.status, 200, 'an unselected optional gender is accepted');
    const blankGenderData = (await blankGender.json()).data.featureData;
    assert.equal(blankGenderData.birthSummary.gender, undefined, 'an unselected gender remains omitted');
    const invalidGender = await send('/jyotisha/calculate', { method: 'POST', body: { ...chartInput, gender: 'unknown' } });
    assert.equal(invalidGender.status, 400, 'gender values remain strict');
    assert.equal(memoryStore.jyotishaReports.length, reportsBeforeMatching, 'stateless comparison calculations do not save another person\'s report');

    const bsBirth = await send('/jyotisha/calculate', { method: 'POST', body: { ...chartInput, dateOfBirth: '2083-08-22', birthDateCalendar: 'bs' } });
    assert.equal(bsBirth.status, 200);
    const bsResult = (await bsBirth.json()).data.featureData.birthSummary;
    assert.equal(bsResult.birthDate, '2026-12-08', 'the engine receives the server-converted Gregorian date');
    assert.equal(bsResult.birthDateOriginal, '2083-08-22');
    assert.equal(bsResult.birthDateCalendar, 'bs');
    assert.equal(bsResult.birthDateBikramSambat, '2083-08-22');
    const invalidBsBirth = await send('/jyotisha/calculate', { method: 'POST', body: { ...chartInput, dateOfBirth: '2083-08-32', birthDateCalendar: 'bs' } });
    assert.equal(invalidBsBirth.status, 400);
    const forgedConversion = await send('/jyotisha/calculate', { method: 'POST', body: { ...chartInput, birthDateConversion: { gregorianDate: '1990-01-01' } } });
    assert.equal(forgedConversion.status, 400, 'clients cannot supply server-derived date conversion metadata');

    assert.equal((await send('/admin/jyotisha-settings', { method: 'PATCH', body: { featureAccess: { d9Chart: 'free' } } })).status, 401);
    assert.equal((await send('/admin/jyotisha-settings', { token: ordinaryAdmin, method: 'PATCH', body: { featureAccess: { d9Chart: 'free' } } })).status, 403);
    const invalidSetting = await send('/admin/jyotisha-settings', { token: master, method: 'PATCH', body: { featureAccess: { unknownFeature: 'free' } } });
    assert.equal(invalidSetting.status, 400);
    const invalidPdfSetting = await send('/admin/jyotisha-settings', { token: master, method: 'PATCH', body: { pdfContent: { privateBirthFile: true } } });
    assert.equal(invalidPdfSetting.status, 400);
    const invalidVisibilitySetting = await send('/admin/jyotisha-settings', { token: master, method: 'PATCH', body: { publicVisibility: { exposeOtherUsersCharts: true } } });
    assert.equal(invalidVisibilitySetting.status, 400);
    const savedDisplayControls = await send('/admin/jyotisha-settings', { token: master, method: 'PATCH', body: { pdfContent: { chartD1: false }, publicVisibility: { astrologerOption: false } } });
    assert.equal(savedDisplayControls.status, 200);
    const savedControls = (await savedDisplayControls.json()).data;
    assert.equal(savedControls.pdfContent.chartD1, false);
    assert.equal(savedControls.publicVisibility.astrologerOption, false);

    const membershipCount = memoryStore.memberships.length;
    const paymentCount = memoryStore.paymentRecords.length;
    const saved = await send('/admin/jyotisha-settings', { token: master, method: 'PATCH', body: { featureAccess: { d9Chart: 'free', extendedVargas: 'free', ashtakavarga: 'free', vimshottariDasha: 'free' } } });
    assert.equal(saved.status, 200);
    assert.equal((await saved.json()).data.checkoutEnabled, false);
    const newlyFree = await send('/jyotisha/calculate', { token: freeUser, method: 'POST', body: chartInput });
    assert.equal(newlyFree.status, 200);
    const newlyFreeData = (await newlyFree.json()).data;
    assert.ok(newlyFreeData.featureData.d9Chart);
    assert.equal(newlyFreeData.featureData.extendedDivisionalCharts.length, 13);
    assert.deepEqual(newlyFreeData.featureData.extendedDivisionalCharts.map((chart) => chart.division), ['D2', 'D3', 'D4', 'D7', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60']);
    assert.equal(newlyFreeData.featureData.ashtakavarga.sarvashtakavarga.total, 337);
    assert.ok(newlyFreeData.featureData.vimshottariDasha);
    assert.ok(newlyFreeData.featureData.yoginiDasha, 'the same Dasha entitlement unlocks verified numeric Yogini facts');
    assert.equal(newlyFreeData.featureData.vimshottariDasha.ageIndexedTimeline.periods.length, 10);
    assert.equal(memoryStore.memberships.length, membershipCount);
    assert.equal(memoryStore.paymentRecords.length, paymentCount);

    const extendedPaid = await send('/admin/jyotisha-settings', { token: master, method: 'PATCH', body: { featureAccess: { extendedVargas: 'paid' } } });
    assert.equal(extendedPaid.status, 200);
    const noExtendedEntitlement = await send('/jyotisha/calculate', { token: freeUser, method: 'POST', body: chartInput });
    assert.equal(noExtendedEntitlement.status, 200);
    assert.equal((await noExtendedEntitlement.json()).data.featureData.extendedDivisionalCharts, undefined);

    const ashtakavargaPaid = await send('/admin/jyotisha-settings', { token: master, method: 'PATCH', body: { featureAccess: { ashtakavarga: 'paid' } } });
    assert.equal(ashtakavargaPaid.status, 200);
    const paidAshtakavarga = await send('/jyotisha/calculate', { token: freeUser, method: 'POST', body: chartInput });
    assert.equal(paidAshtakavarga.status, 200);
    assert.equal((await paidAshtakavarga.json()).data.featureData.ashtakavarga, undefined);

    const dashaPaid = await send('/admin/jyotisha-settings', { token: master, method: 'PATCH', body: { featureAccess: { vimshottariDasha: 'paid' } } });
    assert.equal(dashaPaid.status, 200);
    const withoutDashaAccess = await send('/jyotisha/calculate', { token: freeUser, method: 'POST', body: chartInput });
    assert.equal(withoutDashaAccess.status, 200);
    const withoutDashaData = (await withoutDashaAccess.json()).data.featureData;
    assert.equal(withoutDashaData.vimshottariDasha, undefined);
    assert.equal(withoutDashaData.yoginiDasha, undefined);

    const ashtakavargaDisabled = await send('/admin/jyotisha-settings', { token: master, method: 'PATCH', body: { featureAccess: { ashtakavarga: 'disabled' } } });
    assert.equal(ashtakavargaDisabled.status, 200);
    const disabledAshtakavarga = await send('/jyotisha/calculate', { token: freeUser, method: 'POST', body: chartInput });
    assert.equal(disabledAshtakavarga.status, 200);
    assert.equal((await disabledAshtakavarga.json()).data.featureData.ashtakavarga, undefined);

    const paidOnly = await send('/admin/jyotisha-settings', { token: master, method: 'PATCH', body: { featureAccess: { basicKundali: 'paid', d9Chart: 'paid', extendedVargas: 'paid', vimshottariDasha: 'paid' } } });
    assert.equal(paidOnly.status, 200);
    const denied = await send('/jyotisha/calculate', { token: freeUser, method: 'POST', body: chartInput });
    assert.equal(denied.status, 403);
    assert.equal(memoryStore.memberships.length, membershipCount);
    assert.equal(memoryStore.paymentRecords.length, paymentCount);

    const invalidBirthTime = await send('/jyotisha/calculate', { method: 'POST', body: { ...chartInput, exactBirthTime: '25:00' } });
    assert.equal(invalidBirthTime.status, 400);
  } finally {
    memoryStore.jyotishaConfigs = previousConfigs;
    memoryStore.memberships = previousMemberships;
    memoryStore.membershipPlans = previousPlans;
    memoryStore.paymentRecords = previousPayments;
  }
});
