import { DateTime } from 'luxon';
import { BS_DATE_CONVERTER, resolveKundaliBirthDate } from './calendar.service.js';
import {
  ASTRONOMY_ENGINE_VERSION,
  getLahiriAyanamshaDegrees,
  getSiderealDailyMotion,
  getLocalSiderealDegrees,
  getSiderealLongitudes,
  julianDate,
  localDateTimeToUtc,
  mod,
  normalizeLocation,
  roundTo,
} from './astronomy.service.js';
import { ASHTAKAVARGA_PLANETS, calculateAshtakavargaFromSignIndices } from './ashtakavarga.service.js';
import { classifyParashariSignDignity } from '../../../shared/jyotisha-planetary-dignity.js';
import { buildParashariCombustionFacts, PARASHARI_COMBUSTION_BOUNDARY_RULE, PARASHARI_COMBUSTION_RULE_VERSION, PARASHARI_COMBUSTION_SOURCE } from '../../../shared/jyotisha-combustion.js';
import { isKundaliGenderValue } from '../../../shared/jyotisha-gender.js';
import { calculateYoginiDashaFacts } from '../../../shared/yogini-dasha.js';
import { calculateAshtottariDashaFacts } from '../../../shared/ashtottari-dasha.js';
import { calculateParashariCharaDashaSignOrder } from '../../../shared/jyotisha-chara-dasha.js';
import { buildVimshottariAntardashas, calculateVimshottariBirthFacts, VIMSHOTTARI_CYCLE_YEARS, VIMSHOTTARI_NAKSHATRA_NAMES, VIMSHOTTARI_ORDER, VIMSHOTTARI_YEARS } from '../../../shared/vimshottari-dasha.js';

export const RASHIS = ['Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya', 'Tula', 'Vrischika', 'Dhanu', 'Makara', 'Kumbha', 'Meena'];
export const RASHI_LORDS = ['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter'];
export const NAKSHATRAS = [...VIMSHOTTARI_NAKSHATRA_NAMES];
const NAKSHATRA_LORDS = ['Ketu', 'Venus', 'Sun', 'Moon', 'Mars', 'Rahu', 'Jupiter', 'Saturn', 'Mercury'];
const DAYS_PER_DASHA_YEAR = 365.2425;
const DAY_MS = 86400000;
const ELEMENTS = ['Fire', 'Earth', 'Air', 'Water', 'Fire', 'Earth', 'Air', 'Water', 'Fire', 'Earth', 'Air', 'Water'];

const nakshatraAt = (longitude) => {
  const span = 360 / 27;
  const index = Math.min(26, Math.floor(mod(longitude, 360) / span));
  const pada = Math.floor((mod(longitude, 360) - index * span) / (span / 4)) + 1;
  return { index, name: NAKSHATRAS[index], pada, lord: NAKSHATRA_LORDS[index % 9] };
};

const meanObliquityDegrees = (instant) => {
  const t = (julianDate(instant) - 2451545) / 36525;
  const arcSeconds = 84381.448 - 46.8150 * t - 0.00059 * t ** 2 + 0.001813 * t ** 3;
  return arcSeconds / 3600;
};

export const calculateAscendantTropical = (localSiderealDegrees, latitude, obliquityDegrees) => {
  const theta = localSiderealDegrees * Math.PI / 180;
  const phi = latitude * Math.PI / 180;
  const epsilon = obliquityDegrees * Math.PI / 180;
  const a = Math.cos(phi) * Math.cos(theta);
  const b = Math.sin(phi) * Math.sin(epsilon) + Math.cos(phi) * Math.sin(theta) * Math.cos(epsilon);
  return mod(Math.atan2(a, -b) * 180 / Math.PI, 360);
};

export const SHODASHAVARGA_DIVISIONS = Object.freeze([1, 2, 3, 4, 7, 9, 10, 12, 16, 20, 24, 27, 30, 40, 45, 60]);
export const JYOTISHA_CALCULATION_MANIFEST = Object.freeze({
  schemaVersion: 1,
  algorithmVersion: 'veda-dharma-local-jyotisha-1',
  status: 'local-approximation-not-ephemeris-certified',
  astronomyProvider: {
    package: 'astronomy-engine',
    version: ASTRONOMY_ENGINE_VERSION,
    use: 'Local planetary and solar position calculations; the app applies its documented approximations and conventions.',
  },
  dateConverter: {
    source: BS_DATE_CONVERTER.source,
    supportedRanges: BS_DATE_CONVERTER.ranges,
  },
  conventions: {
    calculationMethod: 'drik_local_approximation',
    ayanamsha: 'Lahiri / Chitrapaksha linear mean (no-nutation) approximation anchored at J2000',
    planetaryMotion: 'Centered 24-hour difference of locally calculated sidereal longitudes',
    lunarNodes: 'Mean lunar node for Rahu; Ketu exactly opposite',
    combustion: {
      ruleVersion: PARASHARI_COMBUSTION_RULE_VERSION,
      source: PARASHARI_COMBUSTION_SOURCE,
      boundaryRule: PARASHARI_COMBUSTION_BOUNDARY_RULE,
      application: 'Shortest circular separation between returned sidereal longitudes; one verse-listed orb per visible graha regardless of motion direction; no strength or prediction interpretation.',
    },
    houses: 'Whole-sign Bhava from calculated sidereal Lagna',
    divisionalCharts: {
      method: 'Parashari-style Shodashavarga sign mappings',
      divisions: SHODASHAVARGA_DIVISIONS,
      specialCases: 'D27 uses element-based starts; D30 uses unequal odd/even segments; D60 maps within-sign half-degree segments from Aries.',
    },
    vimshottari: {
      cycleYears: VIMSHOTTARI_CYCLE_YEARS,
      yearLengthDays: 365.2425,
      basis: 'Moon nakshatra fraction and elapsed time from the exact local birth instant.',
    },
    yoginiDasha: {
      cycleYears: 36,
      basis: 'Birth Moon Nakshatra number and elapsed fraction; Manasagari cyclic Antardasha durations use the /36 rule. No calendar dates are produced.',
    },
  },
  validation: {
    independentlyComparedToProfessionalEphemeris: false,
    professionalEphemerisCertified: false,
    personalizedPredictionsGenerated: false,
    componentReferenceSpotChecks: {
      lahiriMeanAyanamsha: {
        source: 'Indian Astronomical Ephemeris mean-Lahiri values reproduced in the Swiss Ephemeris documentation',
        sourceUrl: 'https://www.astro.com/swisseph/doc/swisseph3.htm',
        sourceNote: 'IAE 1989 p. 512 values; Swiss documentation reports a 0.47 arcsecond reconstruction difference at 1950 and flags mean-epoch ambiguity.',
        epochs: ['1950-01-01', '1989-01-01', '1990-01-01'],
        maxObservedDifferenceArcseconds: 0.1937,
        comparisonToleranceArcseconds: 0.05,
        historical1950ToleranceArcseconds: 0.5,
        certifiedAcrossSupportedDateRange: false,
      },
      tropicalMoonDe441AnnualPointSamples: {
        source: 'NASA/JPL Horizons DE441 geometric Moon-minus-Earth vectors',
        sourceUrl: 'https://ssd.jpl.nasa.gov/api/horizons.api',
        sourceDocumentationUrl: 'https://ssd-api.jpl.nasa.gov/doc/horizons.html',
        sourceManualUrl: 'https://ssd.jpl.nasa.gov/horizons/manual.html',
        epochs: { start: '1800-01-01', end: '2100-01-01', sampleCount: 301, cadence: 'annual Jan 1 at 00:00 UTC' },
        timeScale: 'TT, derived from each UTC instant with Astronomy Engine 2.1.19 MakeTime',
        frame: 'JPL Ecliptic of J2000.0 / ICRF geometric position transformed to the application true ecliptic/equinox of date using Horizons fixed obliquity and IAU 2006 SOFA BP06 frame bias',
        comparisonToleranceArcseconds: 10.8,
        maxObservedDifferenceArcseconds: 8.341412,
        certifiedAcrossSupportedDateRange: false,
        coverageNote: 'Annual point samples only; intervening instants, Lahiri, other bodies, and Dasha accuracy are not validated.',
      },
      tropicalMoonDe441Daily2020PointSamples: {
        source: 'NASA/JPL Horizons DE441 geometric Moon-minus-Earth vectors',
        sourceUrl: 'https://ssd.jpl.nasa.gov/api/horizons.api',
        sourceDocumentationUrl: 'https://ssd-api.jpl.nasa.gov/doc/horizons.html',
        sourceManualUrl: 'https://ssd.jpl.nasa.gov/horizons/manual.html',
        epochs: { start: '2020-01-01', end: '2020-12-31', sampleCount: 366, cadence: 'daily at 00:00 UTC' },
        timeScale: 'UT (explicit JD(UT) epochs supplied for every UTC-midnight sample)',
        frame: 'JPL Ecliptic of J2000.0 / ICRF geometric position transformed to the application true ecliptic/equinox of date using Horizons fixed obliquity and IAU 2006 SOFA BP06 frame bias',
        comparisonToleranceArcseconds: 10.8,
        maxObservedDifferenceArcseconds: 4.925895,
        maxObservedDifferenceEpoch: '2020-03-09T00:00:00.000Z',
        meanAbsoluteDifferenceArcseconds: 0.956023,
        rmsDifferenceArcseconds: 1.207028,
        certifiedAcrossSupportedDateRange: false,
        coverageNote: '366 discrete daily points in calendar year 2020 only; not continuous coverage or full 1800–2100 certification. This tropical Moon comparison does not validate Lahiri, Dasha timing, other bodies, or prediction eligibility.',
      },
    },
  },
});
const EXTENDED_VARGA_DIVISIONS = SHODASHAVARGA_DIVISIONS.filter((division) => ![1, 9, 10].includes(division));
const D30_ODD_SEGMENTS = [
  { start: 0, end: 5, signIndex: 0 },
  { start: 5, end: 10, signIndex: 10 },
  { start: 10, end: 18, signIndex: 8 },
  { start: 18, end: 25, signIndex: 2 },
  { start: 25, end: 30, signIndex: 6 },
];
const D30_EVEN_SEGMENTS = [
  { start: 0, end: 5, signIndex: 1 },
  { start: 5, end: 12, signIndex: 5 },
  { start: 12, end: 20, signIndex: 11 },
  { start: 20, end: 25, signIndex: 9 },
  { start: 25, end: 30, signIndex: 7 },
];

export const calculateParashariVargaPosition = (rashiIndex, degreeInRashi, division) => {
  if (!Number.isInteger(rashiIndex) || rashiIndex < 0 || rashiIndex > 11
    || !Number.isFinite(degreeInRashi) || degreeInRashi < 0 || degreeInRashi >= 30) {
    throw new RangeError('A varga position needs a sign index from 0 to 11 and a degree within that sign in [0, 30).');
  }
  if (!SHODASHAVARGA_DIVISIONS.includes(division)) throw new RangeError(`D${division} is not implemented in this local calculator.`);

  const sourceDegree = degreeInRashi;
  if (division === 30) {
    const segments = rashiIndex % 2 === 0 ? D30_ODD_SEGMENTS : D30_EVEN_SEGMENTS;
    const segmentIndex = segments.findIndex((segment, index) => sourceDegree >= segment.start && (sourceDegree < segment.end || index === segments.length - 1));
    const segment = segments[Math.max(0, segmentIndex)];
    return {
      signIndex: segment.signIndex,
      degreeInVarga: roundTo(((sourceDegree - segment.start) / (segment.end - segment.start)) * 30, 6),
      segmentIndex: Math.max(0, segmentIndex),
      segmentNumber: Math.max(0, segmentIndex) + 1,
      segmentStartDegree: segment.start,
      segmentEndDegree: segment.end,
    };
  }

  const segmentWidth = 30 / division;
  const segmentIndex = Math.min(division - 1, Math.floor(sourceDegree / segmentWidth));
  const segmentStartDegree = segmentIndex * segmentWidth;
  const segmentEndDegree = segmentStartDegree + segmentWidth;
  let signIndex;
  const modality = rashiIndex % 3;

  if (division === 1) signIndex = rashiIndex;
  else if (division === 2) {
    const oddSign = rashiIndex % 2 === 0;
    signIndex = oddSign ? (segmentIndex === 0 ? 4 : 3) : (segmentIndex === 0 ? 3 : 4);
  } else if (division === 3) signIndex = mod(rashiIndex + segmentIndex * 4, 12);
  else if (division === 4) signIndex = mod(rashiIndex + segmentIndex * 3, 12);
  else if (division === 7) signIndex = mod((rashiIndex % 2 === 0 ? rashiIndex : rashiIndex + 6) + segmentIndex, 12);
  else if (division === 9) signIndex = mod((modality === 0 ? rashiIndex : modality === 1 ? rashiIndex + 8 : rashiIndex + 4) + segmentIndex, 12);
  else if (division === 10) signIndex = mod((rashiIndex % 2 === 0 ? rashiIndex : rashiIndex + 8) + segmentIndex, 12);
  else if (division === 12) signIndex = mod(rashiIndex + segmentIndex, 12);
  else if (division === 16) signIndex = mod([0, 4, 8][modality] + segmentIndex, 12);
  else if (division === 20) signIndex = mod([0, 8, 4][modality] + segmentIndex, 12);
  else if (division === 24) signIndex = mod((rashiIndex % 2 === 0 ? 4 : 3) + segmentIndex, 12);
  else if (division === 27) {
    const elementStart = { Fire: 0, Earth: 3, Air: 6, Water: 9 }[ELEMENTS[rashiIndex]];
    signIndex = mod(elementStart + segmentIndex, 12);
  } else if (division === 40) signIndex = mod((rashiIndex % 2 === 0 ? 0 : 6) + segmentIndex, 12);
  else if (division === 45) signIndex = mod([0, 4, 8][modality] + segmentIndex, 12);
  else if (division === 60) signIndex = mod(segmentIndex, 12);

  return {
    signIndex,
    degreeInVarga: roundTo((sourceDegree - segmentStartDegree) * division, 6),
    segmentIndex,
    segmentNumber: segmentIndex + 1,
    segmentStartDegree: roundTo(segmentStartDegree, 6),
    segmentEndDegree: roundTo(segmentEndDegree, 6),
  };
};

const chartForDivision = (division, lagnaLongitude, planets) => {
  const ascendant = calculateParashariVargaPosition(Math.floor(lagnaLongitude / 30), mod(lagnaLongitude, 30), division);
  const ascSignIndex = ascendant.signIndex;
  const placements = planets.map((planet) => {
    const sourceDegree = mod(planet.longitude, 30);
    const vargaPosition = calculateParashariVargaPosition(Math.floor(planet.longitude / 30), sourceDegree, division);
    return {
      planet: planet.name,
      signIndex: vargaPosition.signIndex,
      sign: RASHIS[vargaPosition.signIndex],
      degree: roundTo(sourceDegree, 3),
      degreeInVarga: vargaPosition.degreeInVarga,
      vargaSegment: {
        number: vargaPosition.segmentNumber,
        startDegree: vargaPosition.segmentStartDegree,
        endDegree: vargaPosition.segmentEndDegree,
      },
    };
  });
  const houses = Array.from({ length: 12 }, (_, i) => {
    const signIndex = mod(ascSignIndex + i, 12);
    return {
      house: i + 1,
      signIndex,
      sign: RASHIS[signIndex],
      isLagna: i === 0,
      planets: placements.filter((placement) => placement.signIndex === signIndex).map((placement) => placement.planet),
    };
  });
  return {
    division: `D${division}`,
    ascendantSignIndex: ascSignIndex,
    ascendantSign: RASHIS[ascSignIndex],
    ascendantDegreeInVarga: ascendant.degreeInVarga,
    ascendantVargaSegment: { number: ascendant.segmentNumber, startDegree: ascendant.segmentStartDegree, endDegree: ascendant.segmentEndDegree },
    houses,
    placements,
  };
};

const buildGrahaDrishti = (planets, lagnaSignIndex) => {
  const aspects = [];
  const specialAspects = { Mars: [4, 7, 8], Jupiter: [5, 7, 9], Saturn: [3, 7, 10] };
  for (const planet of planets) {
    const houses = specialAspects[planet.name] || (['Rahu', 'Ketu'].includes(planet.name) ? [] : [7]);
    for (const ordinal of houses) {
      const targetSignIndex = mod(planet.signIndex + ordinal - 1, 12);
      aspects.push({
        planet: planet.name,
        aspect: `${ordinal}th`,
        targetSign: RASHIS[targetSignIndex],
        targetHouse: mod(targetSignIndex - lagnaSignIndex, 12) + 1,
        convention: 'Parashari graha drishti; node aspects omitted because traditions differ.',
      });
    }
  }
  return aspects;
};

const toPeriod = (lord, startMs, endMs) => ({
  lord,
  start: new Date(startMs).toISOString(),
  end: new Date(endMs).toISOString(),
});

const DASHA_TIMELINE_HORIZON_YEARS = VIMSHOTTARI_CYCLE_YEARS;
const toAgeIndexedPeriod = (lord, startMs, endMs, birthMs, horizonEndMs) => {
  const visibleStartMs = Math.max(startMs, birthMs);
  const visibleEndMs = Math.min(endMs, horizonEndMs);
  if (visibleEndMs <= visibleStartMs) return null;
  const yearMs = DAYS_PER_DASHA_YEAR * DAY_MS;
  return {
    ...toPeriod(lord, startMs, endMs),
    ageStartYears: roundTo((visibleStartMs - birthMs) / yearMs, 6),
    ageEndYears: roundTo((visibleEndMs - birthMs) / yearMs, 6),
    startsBeforeBirth: startMs < birthMs,
    endsAfterHorizon: endMs > horizonEndMs,
  };
};

const findDashaAt = (longitude, birthInstant, targetInstant) => {
  const span = 360 / 27;
  const nakshatraIndex = Math.min(26, Math.floor(mod(longitude, 360) / span));
  const nakshatraFraction = mod(longitude, span) / span;
  const birthFacts = calculateVimshottariBirthFacts(nakshatraIndex, nakshatraFraction);
  const firstLord = birthFacts.birthMahadashaLord;
  const elapsedYears = birthFacts.birthMahadashaElapsedYears;
  const firstStart = birthInstant.getTime() - elapsedYears * DAYS_PER_DASHA_YEAR * DAY_MS;
  let majorStart = firstStart;
  let birthPeriod = null;
  let currentPeriod = null;
  const futureMajors = [];
  const ageIndexedPeriods = [];
  const birthMs = birthInstant.getTime();
  const horizonEndMs = birthMs + DASHA_TIMELINE_HORIZON_YEARS * DAYS_PER_DASHA_YEAR * DAY_MS;

  // Three cycles allow historical births as well as forecasts in the common 120-year life horizon.
  for (let majorIndex = 0; majorIndex < 27; majorIndex += 1) {
    const lord = birthFacts.mahadashaSequence[majorIndex % VIMSHOTTARI_ORDER.length].lord;
    const lordIndex = VIMSHOTTARI_ORDER.indexOf(lord);
    const majorEnd = majorStart + VIMSHOTTARI_YEARS[lord] * DAYS_PER_DASHA_YEAR * DAY_MS;
    const antardashaDurations = buildVimshottariAntardashas(lord);
    const antardashas = [];
    let antarStart = majorStart;

    for (let antarIndex = 0; antarIndex < 9; antarIndex += 1) {
      const antarDasha = antardashaDurations[antarIndex];
      const subLord = antarDasha.lord;
      const antarEnd = antarStart + antarDasha.durationYears * DAYS_PER_DASHA_YEAR * DAY_MS;
      const pratyantardashas = [];
      let pratyantarStart = antarStart;
      for (let subIndex = 0; subIndex < 9; subIndex += 1) {
        const pratyantarLord = VIMSHOTTARI_ORDER[((lordIndex + antarIndex) % 9 + subIndex) % 9];
        const pratyantarEnd = pratyantarStart + (antarEnd - antarStart) * VIMSHOTTARI_YEARS[pratyantarLord] / VIMSHOTTARI_CYCLE_YEARS;
        pratyantardashas.push({ lord: pratyantarLord, startMs: pratyantarStart, endMs: pratyantarEnd });
        pratyantarStart = pratyantarEnd;
      }
      antardashas.push({ lord: subLord, startMs: antarStart, endMs: antarEnd, pratyantardashas });
      antarStart = antarEnd;
    }

    const findAt = (instant) => {
      const ms = instant.getTime();
      if (ms < majorStart || ms >= majorEnd) return null;
      const antar = antardashas.find((item) => ms >= item.startMs && ms < item.endMs);
      const pratyantar = antar?.pratyantardashas.find((item) => ms >= item.startMs && ms < item.endMs);
      if (!antar || !pratyantar) return null;
      return {
        mahadasha: toPeriod(lord, majorStart, majorEnd),
        antardasha: toPeriod(antar.lord, antar.startMs, antar.endMs),
        pratyantardasha: toPeriod(pratyantar.lord, pratyantar.startMs, pratyantar.endMs),
      };
    };
    birthPeriod ||= findAt(birthInstant);
    currentPeriod ||= findAt(targetInstant);
    if (majorEnd > targetInstant.getTime() && futureMajors.length < 4) futureMajors.push(toPeriod(lord, majorStart, majorEnd));
    if (majorIndex < 10) {
      const major = toAgeIndexedPeriod(lord, majorStart, majorEnd, birthMs, horizonEndMs);
      if (major) {
        const ageAntardashas = antardashas.flatMap((antar) => {
          const ageAntar = toAgeIndexedPeriod(antar.lord, antar.startMs, antar.endMs, birthMs, horizonEndMs);
          if (!ageAntar) return [];
          ageAntar.pratyantardashas = antar.pratyantardashas.flatMap((pratyantar) => {
            const agePratyantar = toAgeIndexedPeriod(pratyantar.lord, pratyantar.startMs, pratyantar.endMs, birthMs, horizonEndMs);
            return agePratyantar ? [agePratyantar] : [];
          });
          return [ageAntar];
        });
        ageIndexedPeriods.push({ ...major, antardashas: ageAntardashas });
      }
    }
    majorStart = majorEnd;
  }
  return {
    asOf: targetInstant.toISOString(),
    nakshatra: NAKSHATRAS[nakshatraIndex],
    birthMahadashaLord: firstLord,
    birthMahadashaBalanceYears: birthFacts.birthMahadashaBalanceYears,
    atBirth: birthPeriod,
    current: currentPeriod,
    upcomingMahadashas: futureMajors,
    ageIndexedTimeline: {
      birthInstant: birthInstant.toISOString(),
      horizonAgeYears: DASHA_TIMELINE_HORIZON_YEARS,
      ageBasis: 'elapsed_mean_solar_years_from_exact_birth_instant',
      periods: ageIndexedPeriods,
    },
    calculationConvention: `Vimshottari 120-year cycle; year = ${DAYS_PER_DASHA_YEAR} days; mean-node/Rahu-Ketu positions; periods are local calculations, not professional ephemeris-certified.`,
  };
};

const makeChartFactsSummary = (lagna, moonRashi, nakshatra) => ({
  type: 'deterministic_chart_facts',
  text: `Server-calculated chart facts: Lagna ${lagna}; Moon Rashi ${moonRashi}; Birth Moon Nakshatra ${nakshatra}.`,
});

const planetMetadata = (name, longitude) => {
  const signIndex = Math.floor(mod(longitude, 360) / 30);
  const nakshatra = nakshatraAt(longitude);
  const sign = RASHIS[signIndex];
  const degreeInSign = roundTo(mod(longitude, 30), 3);
  const normalizedLongitude = roundTo(mod(longitude, 360), 5);
  return {
    name,
    longitude: normalizedLongitude,
    signIndex,
    sign,
    degreeInSign,
    signLord: RASHI_LORDS[signIndex],
    nakshatra: nakshatra.name,
    nakshatraIndex: nakshatra.index + 1,
    pada: nakshatra.pada,
    nakshatraLord: nakshatra.lord,
    dignity: classifyParashariSignDignity({ name, sign, degreeInSign, longitude: normalizedLongitude }),
  };
};

export const calculateVedicKundali = (input, now = new Date()) => {
  const birthDate = String(input.dateOfBirth || input.birthDate || '');
  const birthTime = String(input.exactBirthTime || input.birthTime || '');
  const selectedDate = String(input.birthDateOriginal || birthDate);
  const selectedCalendar = input.birthDateCalendar || 'ad';
  const birthDateConversion = resolveKundaliBirthDate(selectedDate, selectedCalendar);
  if (birthDateConversion.gregorianDate !== birthDate) {
    throw new RangeError('The normalized Gregorian date does not match the selected birth date and calendar.');
  }
  const location = normalizeLocation({
    city: input.birthCity || input.city,
    country: input.birthCountry || input.country,
    latitude: input.latitude,
    longitude: input.longitude,
    elevationMeters: input.elevationMeters ?? 0,
    timeZone: input.timeZone || input.timezone,
  });
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
    throw new RangeError('The calculation timestamp must be a valid Date.');
  }
  const { instant: birthInstant, offsetMinutes } = localDateTimeToUtc(birthDate, birthTime, location.timeZone);
  if (birthInstant.getTime() > now.getTime()) throw new RangeError('Birth date and time cannot be in the future.');
  const year = DateTime.fromJSDate(birthInstant, { zone: 'UTC' }).year;
  if (year < 1800 || year > 2100) throw new RangeError('The local chart engine is configured for birth years 1800–2100.');

  const { positions: sidereal, tropical, ayanamsha } = getSiderealLongitudes(birthInstant);
  const natalDailyMotion = getSiderealDailyMotion(birthInstant);
  const localSidereal = getLocalSiderealDegrees(birthInstant, location.longitude);
  const lagnaTropical = calculateAscendantTropical(localSidereal, location.latitude, meanObliquityDegrees(birthInstant));
  const lagnaLongitude = mod(lagnaTropical - getLahiriAyanamshaDegrees(birthInstant), 360);
  const planets = Object.entries(sidereal).map(([name, longitude]) => {
    const dailyMotionDegPerDay = natalDailyMotion[name];
    return {
      ...planetMetadata(name, longitude),
      dailyMotionDegPerDay,
      motionDirection: dailyMotionDegPerDay < 0 ? 'retrograde' : 'direct',
      tropicalLongitude: roundTo(tropical[name], 5),
    };
  });
  const planetaryCombustion = buildParashariCombustionFacts(planets);
  const moon = planets.find((planet) => planet.name === 'Moon');
  const moonNakshatraSpan = 360 / NAKSHATRAS.length;
  const moonNakshatraElapsedFraction = mod(moon.longitude, moonNakshatraSpan) / moonNakshatraSpan;
  const lagnaSignIndex = Math.floor(lagnaLongitude / 30);
  const lagnaLordSignIndex = planets.find((planet) => planet.name === RASHI_LORDS[lagnaSignIndex])?.signIndex;
  const rahuSignIndex = planets.find((planet) => planet.name === 'Rahu')?.signIndex;
  const lagnaNakshatra = nakshatraAt(lagnaLongitude);
  const lagna = {
    longitude: roundTo(lagnaLongitude, 5),
    signIndex: lagnaSignIndex,
    sign: RASHIS[lagnaSignIndex],
    degreeInSign: roundTo(mod(lagnaLongitude, 30), 3),
    nakshatra: lagnaNakshatra.name,
    pada: lagnaNakshatra.pada,
  };
  const chartPlanets = planets.map((planet) => ({ ...planet, house: mod(planet.signIndex - lagnaSignIndex, 12) + 1 }));
  const ashtakavarga = calculateAshtakavargaFromSignIndices({
    ...Object.fromEntries(planets.filter(({ name }) => ASHTAKAVARGA_PLANETS.includes(name)).map(({ name, signIndex }) => [name, signIndex])),
    Lagna: lagnaSignIndex,
  });
  const d1 = chartForDivision(1, lagnaLongitude, planets);
  const currentTransitDailyMotion = getSiderealDailyMotion(now);
  const featureData = {
    birthSummary: {
      name: String(input.name || '').trim().slice(0, 80) || null,
      ...(isKundaliGenderValue(input.gender) ? { gender: input.gender } : {}),
      birthDate,
      birthDateOriginal: birthDateConversion.originalDate,
      birthDateCalendar: birthDateConversion.originalCalendar,
      birthDateGregorian: birthDateConversion.gregorianDate,
      birthDateBikramSambat: birthDateConversion.bikramSambatDate,
      birthDateConversionStatus: birthDateConversion.conversionStatus,
      birthDateConversionSource: birthDateConversion.converter,
      localBirthTime: birthTime,
      timeZone: location.timeZone,
      utcOffsetMinutesAtBirth: offsetMinutes,
      city: location.city,
      country: location.country,
      coordinates: { latitude: location.latitude, longitude: location.longitude },
      ayanamsha: { name: 'Lahiri / Chitrapaksha approximation', degrees: roundTo(ayanamsha, 5) },
      calculationMethod: 'drik_local_approximation',
      lagna,
      moonRashi: moon?.sign || null,
      moonNakshatra: moon ? { name: moon.nakshatra, pada: moon.pada, lord: moon.nakshatraLord } : null,
    },
    planetaryPositions: chartPlanets,
    planetaryCombustion,
    planetaryDignityConvention: 'BPHS Chapter 3 sign/degree categories only; not an overall strength, affliction, or prediction assessment. Rahu and Ketu are outside this seven-graha scheme.',
    ashtakavarga: { ...ashtakavarga, signOrder: RASHIS },
    d1Chart: d1,
    d9Chart: chartForDivision(9, lagnaLongitude, planets),
    d10Chart: chartForDivision(10, lagnaLongitude, planets),
    extendedDivisionalCharts: EXTENDED_VARGA_DIVISIONS.map((division) => chartForDivision(division, lagnaLongitude, planets)),
    bhavaAndGrahaDrishti: {
      houseSystem: 'Whole-sign houses from sidereal Lagna',
      houses: d1.houses.map((house) => ({ ...house, planets: chartPlanets.filter((planet) => planet.house === house.house).map((planet) => planet.name) })),
      aspects: buildGrahaDrishti(planets.map((planet) => ({ ...planet, signIndex: planet.signIndex })), lagnaSignIndex),
    },
    vimshottariDasha: findDashaAt(moon.longitude, birthInstant, now),
    yoginiDasha: calculateYoginiDashaFacts(moon.nakshatraIndex, moonNakshatraElapsedFraction),
    ashtottariDasha: calculateAshtottariDashaFacts({ moonLongitude: moon.longitude, lagnaSignIndex, lagnaLordSignIndex, rahuSignIndex }),
    charaDashaSequence: calculateParashariCharaDashaSignOrder(lagnaSignIndex),
    currentTransits: {
      calculatedAt: now.toISOString(),
      positions: Object.entries(getSiderealLongitudes(now).positions).map(([name, longitude]) => {
        const dailyMotionDegPerDay = currentTransitDailyMotion[name];
        return {
          ...planetMetadata(name, longitude),
          dailyMotionDegPerDay,
          motionDirection: dailyMotionDegPerDay < 0 ? 'retrograde' : 'direct',
        };
      }),
      note: 'Current sidereal sky positions only. No event-specific prediction or outcome is inferred.',
    },
    introductoryInterpretation: makeChartFactsSummary(lagna.sign, moon.sign, moon.nakshatra),
  };

  return {
    success: true,
    engine: {
      astronomy: `Astronomy Engine ${ASTRONOMY_ENGINE_VERSION} (MIT)`,
      calculationMethod: 'Drik-style local astronomical approximation; Surya Siddhanta is not configured.',
      siderealConvention: 'Lahiri / Chitrapaksha linear approximation anchored at J2000 (not Swiss Ephemeris).',
      motionConvention: 'Direct/retrograde direction and degrees per day use a centered 24-hour difference of locally calculated sidereal longitudes. Mean-node motion is used for Rahu/Ketu; estimates can blur near stations and are not ephemeris-certified.',
      vargaConvention: 'Parashari-style Shodashavarga sign mappings; D27 uses element starts (Fire Aries, Earth Cancer, Air Libra, Water Capricorn), D30 uses unequal odd/even segments, and D60 maps within-sign half-degree segments from Aries without using the natal sign. Equal-varga positions are scaled into 0–30 degrees. D60 deity/quality labels and all divisional interpretations are not generated. These mappings inherit the local approximate astronomy and are not independently ephemeris-certified.',
      houses: 'Whole-sign Bhava from calculated sidereal Lagna.',
      nodes: 'Mean lunar node for Rahu; Ketu exactly opposite.',
      validation: 'Local output is computed from the stated conventions, but has not been independently certified against a professional Vedic ephemeris.',
    },
    calculationManifest: JYOTISHA_CALCULATION_MANIFEST,
    featureData,
    notConfigured: [
      { feature: 'shadbala', status: 'not_configured', reason: 'No verified Shadbala implementation is included.' },
      { feature: 'complexYogasAndDoshas', status: 'not_configured', reason: 'Classical rules and exceptions have not been independently validated.' },
      { feature: 'careerMarriageFinancialPredictions', status: 'not_configured', reason: 'The app does not generate personalized predictions.' },
      { feature: 'detailedPdfReports', status: 'not_configured', reason: 'No verified report generator is configured.' },
      { feature: 'transitPredictions', status: 'not_configured', reason: 'The module reports current transit positions only, not forecasts.' },
    ],
  };
};
