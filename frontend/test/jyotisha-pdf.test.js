import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildJyotishaPdfHtml } from '../src/utils/jyotisha-pdf.js';
import { calculateAshtottariDashaFacts, LEGACY_ASHTOTTARI_DASHA_RULE_VERSION } from '../../shared/ashtottari-dasha.js';

const fixture = {
  birthSummary: {
    name: '<img src=x onerror=alert(1)>',
    gender: 'female',
    birthDateGregorian: '1990-01-02',
    localBirthTime: '12:34',
    city: 'Kathmandu',
    country: 'Nepal',
    coordinates: { latitude: 27.7, longitude: 85.3 },
    timeZone: 'Asia/Kathmandu',
    lagna: { sign: 'Mesha', degreeInSign: 12.5, nakshatra: 'Ashwini', pada: 4 },
  },
  d1Chart: { division: 'D1', houses: [{ house: 1, sign: 'Mesha', isLagna: true, planets: ['Mars'] }], placements: [{ planet: 'Mars', degreeInVarga: 12 }] },
  d9Chart: { division: 'D9', houses: [{ house: 2, sign: 'Vrishabha', isLagna: false, planets: [] }], placements: [] },
  planetaryPositions: [{ name: 'Mars', longitude: 12.5, sign: 'Mesha', degreeInSign: 12.5, house: 1, nakshatra: 'Ashwini', pada: 4 }],
  currentTransits: { calculatedAt: '2026-12-08T00:00:00.000Z', positions: [{ name: 'Mars', longitude: 200, sign: 'Tula', degreeInSign: 20 }] },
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

const dashaFeatureData = () => {
  const birthInstant = '2000-01-01T00:00:00.000Z';
  const birthMs = Date.parse(birthInstant);
  const horizonEndMs = birthMs + 120 * dashaYearMs;
  let mahaStart = birthMs - 2 * dashaYearMs;
  const periods = [];
  for (let mahaIndex = 0; mahaIndex < 10; mahaIndex += 1) {
    const mahaLord = dashaOrder[mahaIndex % 9];
    const mahaEnd = mahaStart + dashaYears[mahaLord] * dashaYearMs;
    const antardashas = [];
    let antarStart = mahaStart;
    for (let antarIndex = 0; antarIndex < 9; antarIndex += 1) {
      const antarLord = dashaOrder[(mahaIndex + antarIndex) % 9];
      const antarEnd = antarStart + dashaYears[mahaLord] * dashaYears[antarLord] / 120 * dashaYearMs;
      const pratyantardashas = [];
      let subStart = antarStart;
      for (let subIndex = 0; subIndex < 9; subIndex += 1) {
        const subLord = dashaOrder[((mahaIndex + antarIndex) % 9 + subIndex) % 9];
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
  return {
    birthSummary: { timeZone: 'Asia/Kathmandu' },
    vimshottariDasha: {
      birthMahadashaLord: dashaOrder[0],
      calculationConvention: 'Vimshottari 120-year cycle; local approximation.',
      ageIndexedTimeline: {
        birthInstant,
        horizonAgeYears: 120,
        ageBasis: 'elapsed_mean_solar_years_from_exact_birth_instant',
        periods,
      },
    },
  };
};

test('PDF renderer includes only the Admin-selected, returned fields and charts', () => {
  const html = buildJyotishaPdfHtml({
    featureData: fixture,
    engine: { calculationMethod: 'local approximate method', validation: 'Approximate and not ephemeris-certified.' },
    pdfContent: { birthName: true, birthDateAd: false, birthTime: false, chartD1: false, chartD9: true, planetaryLongitude: true, planetarySign: false, currentTransits: false },
    generatedAt: '2026-12-08T12:00:00Z',
  });
  assert.match(html, /D9 · returned house and sign layout/);
  assert.doesNotMatch(html, /D1 · returned house and sign layout/);
  assert.match(html, /Sidereal longitude/);
  assert.match(html, /Method: local Drik-style astronomical calculations/);
  assert.doesNotMatch(html, /Birth date · Gregorian/);
  assert.doesNotMatch(html, /12:34/);
  assert.doesNotMatch(html, /Saved transit snapshot|Current transit snapshot/);
  assert.match(html, /Approximate and not ephemeris-certified/);
});

test('browser PDF optional gender is default-off, explicitly selectable, and validated', () => {
  const hidden = buildJyotishaPdfHtml({ featureData: fixture, pdfContent: { birthName: true } });
  assert.doesNotMatch(hidden, /Gender \(user-provided metadata\)|Female/);

  const selected = buildJyotishaPdfHtml({ featureData: fixture, pdfContent: { birthGender: true } });
  assert.match(selected, /Gender \(user-provided metadata\)/);
  assert.match(selected, />Female<\/td>/);

  const invalid = buildJyotishaPdfHtml({
    featureData: { birthSummary: { gender: 'untrusted-value' } },
    pdfContent: { birthGender: true },
  });
  assert.doesNotMatch(invalid, /untrusted-value|Gender \(user-provided metadata\)/);
});

test('browser PDF adds limited BPHS dignity only when explicitly selected and discloses its scope', () => {
  const featureData = { planetaryPositions: [
    { name: 'Sun', longitude: 10, sign: 'Mesha', degreeInSign: 10 },
    { name: 'Moon', longitude: 33, sign: 'Vrishabha', degreeInSign: 3 },
    { name: 'Rahu', longitude: 30, sign: 'Vrishabha', degreeInSign: 0 },
  ] };
  const omitted = buildJyotishaPdfHtml({ featureData, pdfContent: {} });
  assert.doesNotMatch(omitted, /Limited BPHS sign \/ degree category|Moolatrikona/);

  const selected = buildJyotishaPdfHtml({
    featureData,
    pdfContent: {
      planetaryDignity: true, planetaryLongitude: false, planetarySign: false, planetaryDegree: false,
      planetaryHouse: false, planetaryNakshatra: false, planetaryPada: false,
      planetaryMotionDirection: false, planetaryDailyMotion: false,
    },
  });
  assert.match(selected, /Limited BPHS sign \/ degree category/);
  assert.match(selected, /Moolatrikona/);
  assert.match(selected, /not an overall strength or affliction assessment/);
  assert.match(selected, /Rahu and Ketu are not classified/);
  assert.doesNotMatch(selected, /Rahu<\/th><td>Limited BPHS/);
});

test('browser PDF includes only explicitly selected, validated numeric Ashtottari facts', () => {
  const facts = calculateAshtottariDashaFacts({ moonLongitude: 70.5, lagnaSignIndex: 0, lagnaLordSignIndex: 1, rahuSignIndex: 4 });
  const omitted = buildJyotishaPdfHtml({ featureData: { ashtottariDasha: facts }, pdfContent: {} });
  assert.doesNotMatch(omitted, /Ashtottari Dasha|Birth-Mahadasha Antardasha/);

  const selected = buildJyotishaPdfHtml({ featureData: { ashtottariDasha: {
    ...facts,
    birthMahadashaPratyantardashas: [{ antardashaLord: 'UNTRUSTED_PARENT', pratyantardashas: [{ lord: 'UNTRUSTED_LORD', durationYears: 999 }]}],
  } }, pdfContent: { ashtottariDasha: true } });
  assert.match(selected, /Ashtottari Dasha · numeric facts only/);
  assert.match(selected, /<th>Birth Moon Nakshatra<\/th><td>Ardra<\/td>/);
  assert.match(selected, /<th>Birth-Mahadasha Antardasha<\/th>/);
  assert.match(selected, /major-period years × subperiod-lord years ÷ 108/);
  assert.match(selected, /Pratyantardasha duration = Antardasha years × subperiod-lord years ÷ 108/);
  assert.match(selected, /Birth-Mahadasha Antardasha<\/th><th>Pratyantardasha<\/th><th>Years<\/th>/);
  assert.doesNotMatch(selected, /UNTRUSTED_PARENT|UNTRUSTED_LORD/);
  assert.doesNotMatch(selected, /Legacy v1 snapshot/);
  assert.doesNotMatch(selected, /\b(?:18|19|20)\d\d-\d\d-\d\d\b|\b\d{2} [A-Z][a-z]{2} \d{4}\b|Prediction:/);

  const legacyFacts = {
    ...facts,
    ruleVersion: LEGACY_ASHTOTTARI_DASHA_RULE_VERSION,
    birthMahadashaElapsedYears: facts.birthNakshatraPortionYears * facts.birthNakshatraElapsedFraction,
    birthMahadashaBalanceYears: facts.birthNakshatraPortionYears * (1 - facts.birthNakshatraElapsedFraction),
  };
  const legacyPdf = buildJyotishaPdfHtml({ featureData: { ashtottariDasha: legacyFacts }, pdfContent: { ashtottariDasha: true } });
  assert.match(legacyPdf, /Legacy v1 snapshot: elapsed and balance values cover only the share of the birth Nakshatra/);

  const malformed = structuredClone(facts);
  malformed.mahadashaSequence[0].years += 1;
  const rejected = buildJyotishaPdfHtml({ featureData: { ashtottariDasha: malformed }, pdfContent: { ashtottariDasha: true } });
  assert.doesNotMatch(rejected, /Ashtottari Dasha|Birth-Mahadasha Antardasha/);

  const notApplicable = calculateAshtottariDashaFacts({ moonLongitude: 70.5, lagnaSignIndex: 0, lagnaLordSignIndex: 1, rahuSignIndex: 2 });
  const disclosed = buildJyotishaPdfHtml({ featureData: { ashtottariDasha: notApplicable }, pdfContent: { ashtottariDasha: true } });
  assert.match(disclosed, /Not applicable: the BPHS Chapter 46 verse 17 Rahu condition is not met/);
  assert.doesNotMatch(disclosed, /108-year Mahadasha order|Birth-Mahadasha Antardasha durations/);
});

test('PDF renderer never synthesizes data absent from the current access-filtered response', () => {
  const html = buildJyotishaPdfHtml({
    featureData: { birthSummary: { city: 'Kathmandu' } },
    pdfContent: { birthPlace: true, chartD1: true, currentTransits: true, vimshottariDasha: true },
  });
  assert.match(html, /Kathmandu/);
  assert.doesNotMatch(html, /D1 · returned house and sign layout/);
  assert.doesNotMatch(html, /Current transit snapshot/);
  assert.doesNotMatch(html, /Returned Vimshottari periods/);
});

test('PDF renderer escapes user-provided values and identifies browser Save as PDF behavior', () => {
  const html = buildJyotishaPdfHtml({ featureData: fixture, pdfContent: { birthName: true } });
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.doesNotMatch(html, /<img src=x/);
  assert.match(html, /Choose “Save as PDF” in the browser print dialog/);
});

test('PDF renders the complete access-enabled nested age timeline and falls back safely for invalid timezones', () => {
  const featureData = dashaFeatureData();
  const calculationManifest = { validation: { professionalEphemerisCertified: true } };
  const html = buildJyotishaPdfHtml({ featureData, calculationManifest, pdfContent: { vimshottariDasha: true, timezone: false } });
  assert.match(html, /<section class="dasha-timeline"><h2>Age-indexed Vimshottari timeline · birth to age 120/);
  assert.match(html, /Mahadasha/);
  assert.match(html, /Antardasha/);
  assert.match(html, /Pratyantardasha/);
  assert.match(html, /continues beyond age 120/);
  assert.match(html, /0\.00–/);
  assert.match(html, /\d{2}:\d{2}:\d{2}/, 'the PDF preserves seconds in calculated boundaries');
  assert.match(html, /Local period \(Asia\/Kathmandu\)/);
  assert.match(html, /\.dasha-timeline\{break-inside:auto/);
  const expectedTimelineRows = featureData.vimshottariDasha.ageIndexedTimeline.periods.reduce((total, maha) => total + 1
    + maha.antardashas.reduce((antarTotal, antar) => antarTotal + 1 + antar.pratyantardashas.length, 0), 0);
  assert.equal((html.match(/<tr>/g) || []).length, expectedTimelineRows + 2, 'the PDF includes every returned Maha, Antar and Pratyantar row, plus the table header and birth-lord summary');

  const hidden = buildJyotishaPdfHtml({ featureData, pdfContent: { vimshottariDasha: false } });
  assert.doesNotMatch(hidden, /Age-indexed Vimshottari timeline/);

  const badTimezone = dashaFeatureData();
  badTimezone.birthSummary.timeZone = 'Mars/Olympus';
  const fallback = buildJyotishaPdfHtml({ featureData: badTimezone, calculationManifest, pdfContent: { vimshottariDasha: true } });
  assert.match(fallback, /Local period \(UTC\)/);
});

test('PDF withholds every exact Dasha boundary unless the manifest is strictly certified', () => {
  const featureData = dashaFeatureData();
  delete featureData.vimshottariDasha.calculationConvention;
  featureData.vimshottariDasha.asOf = '2026-12-08T00:00:00.000Z';
  featureData.vimshottariDasha.current = {
    mahadasha: { lord: 'Venus', start: '2025-01-01T00:00:00.000Z', end: '2045-01-01T00:00:00.000Z' },
    antardasha: { lord: 'Sun', start: '2025-01-01T00:00:00.000Z', end: '2045-01-01T00:00:00.000Z' },
    pratyantardasha: { lord: 'Mars', start: '2025-01-01T00:00:00.000Z', end: '2045-01-01T00:00:00.000Z' },
  };
  const hidden = buildJyotishaPdfHtml({ featureData, pdfContent: { vimshottariDasha: true } });
  assert.match(hidden, /Exact Dasha date boundaries are hidden/);
  assert.match(hidden, /Vimshottari age ranges use 365\.2425-day calculation years/);
  assert.match(hidden, /Venus/);
  assert.match(hidden, /Dasha calculation timestamp \(UTC\): 2026-12-08T00:00:00\.000Z/);
  assert.match(hidden, /not ephemeris validation or prediction eligibility/);
  assert.match(hidden, /Age range/);
  assert.doesNotMatch(hidden, /Local period \(/);
  assert.doesNotMatch(hidden, /2025-01-01T00:00:00\.000Z|2045-01-01T00:00:00\.000Z/);

  const certified = buildJyotishaPdfHtml({
    featureData,
    calculationManifest: { validation: { professionalEphemerisCertified: true } },
    pdfContent: { vimshottariDasha: true },
  });
  assert.match(certified, /2025-01-01T00:00:00\.000Z/);
  assert.match(certified, /Local period \(Asia\/Kathmandu\)/);
  assert.match(certified, /Vimshottari age ranges use 365\.2425-day calculation years/);
  assert.doesNotMatch(certified, /Exact Dasha date boundaries are hidden/);

  const legacy = structuredClone(featureData);
  delete legacy.vimshottariDasha.asOf;
  const legacyHtml = buildJyotishaPdfHtml({ featureData: legacy, pdfContent: { vimshottariDasha: true } });
  assert.doesNotMatch(legacyHtml, /Period at calculation time · mahadasha/);
  assert.match(legacyHtml, /timestamp or period-boundary checks are missing, invalid, or inconsistent/);

  const stale = structuredClone(featureData);
  const now = Date.now();
  stale.vimshottariDasha.asOf = new Date(now - 120_000).toISOString();
  stale.vimshottariDasha.current.pratyantardasha.start = new Date(now - 86_400_000).toISOString();
  stale.vimshottariDasha.current.pratyantardasha.end = new Date(now - 60_000).toISOString();
  const staleHtml = buildJyotishaPdfHtml({ featureData: stale, pdfContent: { vimshottariDasha: true } });
  assert.doesNotMatch(staleHtml, /Period at calculation time · mahadasha/);
  assert.match(staleHtml, /returned boundaries no longer contain this report-generation time/);
});


const transitPlanetNames = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
const transitRashiNames = ['Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya', 'Tula', 'Vrischika', 'Dhanu', 'Makara', 'Kumbha', 'Meena'];
const completeTransitSnapshot = () => ({
  calculatedAt: '2026-12-08T00:00:00.000Z',
  note: 'UNTRUSTED_TRANSIT_NOTE',
  positions: transitPlanetNames.map((name, index) => {
    const longitude = 1.25 + index * 41.25;
    const signIndex = Math.floor(longitude / 30);
    const dailyMotionDegPerDay = name === 'Sun' ? 0.985647 : name === 'Saturn' ? -0.055555 : undefined;
    return {
      name,
      longitude,
      signIndex,
      sign: transitRashiNames[signIndex],
      degreeInSign: Math.round((longitude - signIndex * 30) * 1000) / 1000,
      dailyMotionDegPerDay,
      motionDirection: name === 'Sun' ? 'direct' : name === 'Moon' ? 'stationary' : name === 'Saturn' ? 'retrograde' : undefined,
      interpretation: 'UNTRUSTED_TRANSIT_INTERPRETATION',
    };
  }),
});
const completeD1Chart = () => ({
  division: 'D1',
  ascendantSignIndex: 0,
  ascendantSign: 'Mesha',
  houses: transitRashiNames.map((sign, index) => ({
    house: index + 1,
    signIndex: index,
    sign,
    isLagna: index === 0,
    planets: transitPlanetNames[index] ? [transitPlanetNames[index]] : [],
  })),
});

test('PDF transit output gates D1-derived facts and sanitizes complete validated same-sign comparisons', () => {
  const malformedTransit = {
    calculatedAt: '2026-12-08T00:00:00.000Z',
    positions: [{ name: 'Mars', longitude: 999, sign: 'Invented', degreeInSign: 77, motionDirection: 'stationary', marker: 'MALFORMED_TRANSIT_SENTINEL' }],
  };
  const omitted = buildJyotishaPdfHtml({ featureData: { currentTransits: malformedTransit }, pdfContent: { currentTransits: true } });
  assert.match(omitted, /Returned transit data did not pass validation/);
  assert.doesNotMatch(omitted, /MALFORMED_TRANSIT_SENTINEL|Invented|999|stationary/);

  const validTransit = completeTransitSnapshot();
  const html = buildJyotishaPdfHtml({ featureData: { d1Chart: completeD1Chart(), currentTransits: validTransit }, pdfContent: { currentTransits: true, chartD1: true, transitNatalSameSign: true, planetaryDailyMotion: true } });
  assert.match(html, /Current transit snapshot/);
  assert.match(html, /2026-12-08T00:00:00\.000Z/);
  assert.match(html, /Whole-sign house from Lagna/);
  assert.match(html, /Whole-sign house from Moon/);
  assert.match(html, /Natal planets in the same sign/);
  assert.match(html, /Daily motion estimate \(°\/day\)/);
  assert.match(html, /<th>Sun<\/th><td>1\.25<\/td><td>Mesha<\/td><td>1\.25<\/td><td>direct<\/td><td>0\.985647<\/td><td>1<\/td><td>12<\/td><td>Sun<\/td>/);
  assert.match(html, /centered 24-hour differences of locally calculated sidereal longitudes/);
  assert.match(html, /Same-sign matches compare validated signs only/);
  assert.match(html, /Saturn \/ natal Moon sign-count at this transit snapshot/);
  assert.match(html, /Dhaiya sign-count: Saturn in Dhanu is 8th from natal Moon Vrishabha\./);
  assert.match(html, /Common sign-count convention only: Sade Sati uses Saturn in the 12th, 1st, or 2nd sign from natal Moon; Dhaiya uses the 4th or 8th\. No dates, durations, or outcomes are inferred\./);
  assert.match(html, /Sun/);
  assert.match(html, /Saturn/);
  assert.match(html, /direct/);
  assert.match(html, /retrograde/);
  assert.doesNotMatch(html, /UNTRUSTED_TRANSIT_NOTE|UNTRUSTED_TRANSIT_INTERPRETATION|stationary/);
  const transitSection = html.match(/<section><h2>Current transit snapshot<\/h2>([\s\S]*?)<\/section>/)?.[1] || '';
  assert.equal((transitSection.match(/<tr>/g) || []).length, 10, 'the transit table contains a header and all nine canonical planets');

  const motionDisabled = buildJyotishaPdfHtml({
    featureData: { currentTransits: validTransit },
    pdfContent: { currentTransits: true, planetaryDailyMotion: false },
  });
  assert.doesNotMatch(motionDisabled, /Daily motion estimate \(°\/day\)|0\.985647|-0\.055555|Daily-motion values are centered/);
  assert.match(motionDisabled, /<td>direct<\/td>/, 'transit direction remains under the transit snapshot field');

  const invalidMotion = structuredClone(validTransit);
  invalidMotion.positions.find(({ name }) => name === 'Sun').dailyMotionDegPerDay = Number.POSITIVE_INFINITY;
  delete invalidMotion.positions.find(({ name }) => name === 'Saturn').dailyMotionDegPerDay;
  const noFiniteMotion = buildJyotishaPdfHtml({
    featureData: { currentTransits: invalidMotion },
    pdfContent: { currentTransits: true, planetaryDailyMotion: true },
  });
  assert.doesNotMatch(noFiniteMotion, /Daily motion estimate \(°\/day\)|Daily-motion values are centered/);

  const noD1 = buildJyotishaPdfHtml({ featureData: { d1Chart: completeD1Chart(), currentTransits: validTransit }, pdfContent: { currentTransits: true, chartD1: false, transitNatalSameSign: true } });
  assert.match(noD1, /D1 is not enabled for this PDF/);
  assert.match(noD1, /natal same-sign comparison is unavailable/);
  assert.match(noD1, /Current transit snapshot/);
  assert.match(noD1, /Unavailable because D1 is not enabled for this PDF or validated natal Moon and Saturn transit signs are unavailable/);
  assert.doesNotMatch(noD1, /Dhaiya sign-count: Saturn in Dhanu/);
  assert.match(noD1, /<td>—<\/td><td>—<\/td>/, 'missing D1 references produce no numeric house claims');
  assert.doesNotMatch(noD1, /Natal planets in the same sign|<td>Sun<\/td>/, 'D1-derived comparison is omitted when the D1 PDF field is disabled');

  const comparisonDisabled = buildJyotishaPdfHtml({ featureData: { d1Chart: completeD1Chart(), currentTransits: validTransit }, pdfContent: { currentTransits: true, chartD1: true, transitNatalSameSign: false } });
  assert.doesNotMatch(comparisonDisabled, /Natal planets in the same sign|Same-sign matches compare|natal same-sign comparison is unavailable/);

  const transitsDisabled = buildJyotishaPdfHtml({ featureData: { d1Chart: completeD1Chart(), currentTransits: validTransit }, pdfContent: { currentTransits: false, chartD1: true, transitNatalSameSign: true } });
  assert.doesNotMatch(transitsDisabled, /Current transit snapshot|Natal planets in the same sign/);
  assert.doesNotMatch(transitsDisabled, /Saturn \/ natal Moon sign-count/);
});
