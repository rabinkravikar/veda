import { buildValidatedCurrentTransitSnapshot } from './jyotisha-transit-snapshot.js';
import { buildTransitNatalSameSignComparison, buildWholeSignTransitHouseProjection, projectReturnedDivisionalChart } from '../../../shared/jyotisha-transit-projection.js';
import { canonicalDashaTimestampMs, inspectVimshottariDashaSnapshot } from '../../../shared/jyotisha-dasha-snapshot.js';
import { VIMSHOTTARI_NAKSHATRA_NAMES, VIMSHOTTARI_YEARS } from '../../../shared/vimshottari-dasha.js';

const DIVISION_ORDER = Object.freeze(['D1', 'D2', 'D3', 'D4', 'D7', 'D9', 'D10', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60']);
const EXPLORER_PLANET_ORDER = Object.freeze(['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Rahu', 'Ketu']);
const DASHA_ORDER = Object.freeze(['Ketu', 'Venus', 'Sun', 'Moon', 'Mars', 'Rahu', 'Jupiter', 'Saturn', 'Mercury']);
const DASHA_YEAR_MS = 365.2425 * 86400000;
const DASHA_TIMELINE_HORIZON_YEARS = 120;
// Birth balance is rounded to 4 decimals; age-indexed boundaries are rounded to 6.
const DASHA_BALANCE_ROUNDING_TOLERANCE_YEARS = 0.000051;
// The returned Moon longitude is rounded to 5 decimals; include that error plus birth-balance rounding.
const MOON_DASHA_BALANCE_ROUNDING_TOLERANCE_YEARS = 0.000061;
const MOON_NAKSHATRA_BOUNDARY_TOLERANCE_DEGREES = 0.000006;

const canonicalTimestamp = (value) => {
  if (typeof value !== 'string') return null;
  const milliseconds = Date.parse(value);
  return Number.isFinite(milliseconds) && new Date(milliseconds).toISOString() === value ? milliseconds : null;
};

const hasCompleteAgeCoverage = (children, parent) => children.length > 0
  && Math.abs(children[0].ageStartYears - parent.ageStartYears) <= 0.00001
  && Math.abs(children.at(-1).ageEndYears - parent.ageEndYears) <= 0.00001
  && children.every((period, index) => index === 0
    || Math.abs(children[index - 1].ageEndYears - period.ageStartYears) <= 0.00001);

const followsDashaOrder = (periods) => periods.every((period, index) => index === 0
  || period.lord === DASHA_ORDER[(DASHA_ORDER.indexOf(periods[index - 1].lord) + 1) % DASHA_ORDER.length]);

const returnedMoonDashaAnchorMatches = (featureData, dasha) => {
  const moonPositions = Array.isArray(featureData?.planetaryPositions)
    ? featureData.planetaryPositions.filter((position) => position?.name === 'Moon')
    : [];
  if (!moonPositions.length) return true;
  if (moonPositions.length !== 1) return false;

  const moon = moonPositions[0];
  const moonNakshatra = featureData?.birthSummary?.moonNakshatra || {};
  const present = (value) => value !== undefined && value !== null;
  const factsAgree = (facts) => {
    const returned = facts.filter(present);
    return returned.every((value) => typeof value === 'string' && value.trim().length > 0)
      && (returned.length < 2 || returned.every((value) => value === returned[0]));
  };
  const names = [dasha?.nakshatra, moonNakshatra.name, moon.nakshatra];
  const lords = [dasha?.birthMahadashaLord, moonNakshatra.lord, moon.nakshatraLord];
  if (!factsAgree(names) || !factsAgree(lords)) return false;

  if (!present(moon.longitude)) return true;
  if (typeof moon.longitude !== 'number' || !Number.isFinite(moon.longitude)
    || moon.longitude < 0 || moon.longitude >= 360) return false;

  const nakshatraCount = VIMSHOTTARI_NAKSHATRA_NAMES.length;
  if (nakshatraCount !== 27) return false;
  const nakshatraSpan = 360 / nakshatraCount;
  const nearestBoundaryIndex = Math.round(moon.longitude / nakshatraSpan);
  const nearestBoundaryLongitude = nearestBoundaryIndex * nakshatraSpan;
  const nearBoundary = Math.abs(moon.longitude - nearestBoundaryLongitude) <= MOON_NAKSHATRA_BOUNDARY_TOLERANCE_DEGREES;
  const candidates = nearBoundary
    ? [
      { index: (nearestBoundaryIndex - 1 + nakshatraCount) % nakshatraCount, elapsedFraction: 1 },
      { index: nearestBoundaryIndex % nakshatraCount, elapsedFraction: 0 },
    ]
    : (() => {
      const index = Math.floor(moon.longitude / nakshatraSpan);
      return [{ index, elapsedFraction: (moon.longitude - index * nakshatraSpan) / nakshatraSpan }];
    })();
  const birthBalanceYears = dasha?.birthMahadashaBalanceYears;

  return candidates.some(({ index, elapsedFraction }) => {
    const nakshatraName = VIMSHOTTARI_NAKSHATRA_NAMES[index];
    const lord = DASHA_ORDER[index % DASHA_ORDER.length];
    const expectedBalanceYears = VIMSHOTTARI_YEARS[lord] * (1 - elapsedFraction);
    return names.filter(present).every((name) => name === nakshatraName)
      && lords.filter(present).every((returnedLord) => returnedLord === lord)
      && (!present(moon.nakshatraIndex) || moon.nakshatraIndex === index + 1)
      && (!present(birthBalanceYears)
        || (Number.isFinite(birthBalanceYears)
          && Math.abs(birthBalanceYears - expectedBalanceYears) <= MOON_DASHA_BALANCE_ROUNDING_TOLERANCE_YEARS));
  });
};

const projectAgePeriod = (source, birthMs, horizonEndMs, parent = null) => {
  if (!source || !DASHA_ORDER.includes(source.lord)) return null;
  const startMs = canonicalTimestamp(source.start);
  const endMs = canonicalTimestamp(source.end);
  if (startMs === null || endMs === null || endMs <= startMs) return null;
  if (parent && (startMs < parent.startMs || endMs > parent.endMs)) return null;
  const visibleStartMs = Math.max(startMs, birthMs);
  const visibleEndMs = Math.min(endMs, horizonEndMs);
  if (visibleEndMs <= visibleStartMs) return null;
  const ageStartYears = Math.round(((visibleStartMs - birthMs) / DASHA_YEAR_MS) * 1e6) / 1e6;
  const ageEndYears = Math.round(((visibleEndMs - birthMs) / DASHA_YEAR_MS) * 1e6) / 1e6;
  if (!Number.isFinite(source.ageStartYears) || Math.abs(source.ageStartYears - ageStartYears) > 0.00001) return null;
  if (!Number.isFinite(source.ageEndYears) || Math.abs(source.ageEndYears - ageEndYears) > 0.00001) return null;
  if (source.startsBeforeBirth !== (startMs < birthMs) || source.endsAfterHorizon !== (endMs > horizonEndMs)) return null;
  return {
    lord: source.lord,
    start: source.start,
    end: source.end,
    ageStartYears,
    ageEndYears,
    startsBeforeBirth: source.startsBeforeBirth,
    endsAfterHorizon: source.endsAfterHorizon,
    startMs,
    endMs,
  };
};

export const getReturnedVargaCharts = (featureData) => {
  const candidates = [
    featureData?.d1Chart,
    featureData?.d9Chart,
    featureData?.d10Chart,
    ...(Array.isArray(featureData?.extendedDivisionalCharts) ? featureData.extendedDivisionalCharts : []),
  ];
  const byDivision = new Map();
  for (const chart of candidates) {
    if (!chart || !DIVISION_ORDER.includes(chart.division) || !Array.isArray(chart.houses) || byDivision.has(chart.division)) continue;
    byDivision.set(chart.division, chart);
  }
  return DIVISION_ORDER.flatMap((division) => byDivision.has(division) ? [byDivision.get(division)] : []);
};

const projectValidatedChart = (source) => source && DIVISION_ORDER.includes(source.division)
  ? projectReturnedDivisionalChart(source, source.division)
  : null;

const getValidatedReturnedVargaCharts = (featureData) => getReturnedVargaCharts(featureData).flatMap((source) => {
  const projected = projectValidatedChart(source);
  return projected ? [{ ...source, ...projected }] : [];
});

export const getReturnedPlanetDivision = (featureData, planetName) => {
  if (typeof planetName !== 'string' || !planetName.trim()) return null;
  const matchingCharts = getReturnedVargaCharts(featureData).filter((chart) =>
    getReturnedPlanetChartCell(featureData, planetName, chart.division));
  return matchingCharts.find((chart) => chart.division === 'D1')?.division || matchingCharts[0]?.division || null;
};

export const getReturnedPlanetChartCell = (featureData, planetName, division) => {
  if (typeof planetName !== 'string' || !planetName.trim() || typeof division !== 'string') return null;
  const source = getReturnedVargaCharts(featureData).find((item) => item.division === division);
  const chart = projectValidatedChart(source);
  if (!chart) return null;
  const matchingHouses = chart.houses.filter((house) => Array.isArray(house?.planets) && house.planets.includes(planetName));
  if (matchingHouses.length !== 1) return null;
  const cell = matchingHouses[0];
  if (!Number.isInteger(cell.house) || cell.house < 1 || cell.house > 12
    || typeof cell.sign !== 'string' || !cell.sign.trim()) return null;
  if (chart.houses.filter((house) => house?.house === cell.house).length !== 1
    || chart.houses.filter((house) => house?.sign === cell.sign).length !== 1) return null;
  const matchingPlacements = Array.isArray(source.placements)
    ? source.placements.filter((placement) => placement?.planet === planetName)
    : [];
  if (matchingPlacements.length > 1) return null;
  const placement = matchingPlacements[0];
  if (placement?.sign != null && placement.sign !== ''
    && (typeof placement.sign !== 'string' || placement.sign !== cell.sign)) return null;
  if (placement?.house != null && placement.house !== ''
    && (!Number.isInteger(placement.house) || placement.house !== cell.house)) return null;
  return { division, house: cell.house, sign: cell.sign };
};

export const getReturnedNatalPlanetCell = (featureData, planetName) => {
  if (typeof planetName !== 'string' || !planetName.trim()) return null;
  const natal = Array.isArray(featureData?.planetaryPositions)
    ? featureData.planetaryPositions.find((planet) => planet?.name === planetName)
    : null;
  if (!natal || typeof natal.sign !== 'string' || !natal.sign.trim()
    || !Number.isInteger(natal.house) || natal.house < 1 || natal.house > 12) return null;
  const cell = getReturnedPlanetChartCell(featureData, planetName, 'D1');
  return cell?.house === natal.house && cell.sign === natal.sign ? cell : null;
};

export const getExplorerSelectorData = (featureData) => {
  const charts = getValidatedReturnedVargaCharts(featureData);
  const positions = Array.isArray(featureData?.planetaryPositions) ? featureData.planetaryPositions : [];
  const names = new Set([
    ...positions.map((item) => item?.name),
    ...charts.flatMap((chart) => [
      ...(Array.isArray(chart.placements) ? chart.placements.map((item) => item?.planet) : []),
      ...(Array.isArray(chart.houses) ? chart.houses.flatMap((house) => Array.isArray(house?.planets) ? house.planets : []) : []),
    ]),
  ].filter((name) => EXPLORER_PLANET_ORDER.includes(name)));
  const planets = EXPLORER_PLANET_ORDER.filter((name) => names.has(name)).map((name) => {
    const matchingCharts = charts.filter((chart) => getReturnedPlanetChartCell(featureData, name, chart.division));
    const chart = matchingCharts.find((item) => item.division === 'D1') || matchingCharts[0] || null;
    return { name, division: chart?.division || '' };
  });

  const houses = [];
  const signs = [];
  for (const chart of charts) {
    for (const house of chart.houses) {
      if (!Number.isInteger(house?.house) || house.house < 1 || house.house > 12) continue;
      houses.push({ division: chart.division, house: house.house, sign: typeof house.sign === 'string' ? house.sign : '' });
      if (typeof house.sign === 'string' && house.sign.trim()) signs.push({ division: chart.division, sign: house.sign, house: house.house });
    }
  }

  const uniqueBy = (items, key) => {
    const values = new Map();
    for (const item of items) if (!values.has(key(item))) values.set(key(item), item);
    return [...values.values()];
  };
  const nakshatraNames = new Set([
    ...positions.map((item) => item?.nakshatra),
    featureData?.birthSummary?.moonNakshatra?.name,
    featureData?.birthSummary?.lagna?.nakshatra,
  ].filter((name) => typeof name === 'string' && name.trim()));
  const nakshatras = [...nakshatraNames].map((name) => ({
    name,
    planets: positions.filter((item) => item?.nakshatra === name).map((item) => item.name),
    moon: featureData?.birthSummary?.moonNakshatra?.name === name,
    lagna: featureData?.birthSummary?.lagna?.nakshatra === name,
  }));

  return {
    charts,
    planets,
    signs: uniqueBy(signs, (item) => item.sign),
    houses: uniqueBy(houses, (item) => item.house),
    nakshatras,
  };
};

export const getReturnedChartSelection = (chart) => {
  const projected = projectValidatedChart(chart);
  if (!projected) return null;
  const firstReturnedHouse = projected.houses.find((house) => Number.isInteger(house?.house));
  return firstReturnedHouse ? { type: 'house', house: firstReturnedHouse.house, division: chart.division } : null;
};

export const getReturnedSignSelection = (chart, sign) => {
  const projected = projectValidatedChart(chart);
  if (!projected || typeof sign !== 'string' || !sign.trim()) return null;
  const matchingCells = projected.houses.filter((house) => house?.sign === sign);
  if (matchingCells.length !== 1) return null;
  const target = matchingCells[0];
  if (!Number.isInteger(target.house) || target.house < 1 || target.house > 12
    || projected.houses.filter((house) => house?.house === target.house).length !== 1) return null;
  return { type: 'sign', sign, division: chart.division };
};

export const getReturnedHouseSelection = (chart, houseNumber) => {
  const projected = projectValidatedChart(chart);
  if (!projected || !Number.isInteger(houseNumber) || houseNumber < 1 || houseNumber > 12) return null;
  const matchingCells = projected.houses.filter((house) => house?.house === houseNumber);
  if (matchingCells.length !== 1) return null;
  return { type: 'house', house: houseNumber, division: chart.division };
};

export const getTransitHouseProjection = (featureData) =>
  buildWholeSignTransitHouseProjection(featureData?.d1Chart, featureData?.currentTransits);

export const getTransitNatalSameSignComparison = (featureData) => {
  return buildTransitNatalSameSignComparison(featureData?.d1Chart, featureData?.currentTransits);
};

export const getLinkedPlanetData = (featureData, planetName) => {
  if (!planetName) return null;
  const natalCandidate = Array.isArray(featureData?.planetaryPositions)
    ? featureData.planetaryPositions.find((planet) => planet?.name === planetName) || null
    : null;
  const natal = getReturnedNatalPlanetCell(featureData, planetName) ? natalCandidate : null;
  const chartPlacements = getValidatedReturnedVargaCharts(featureData).flatMap((chart) => {
    if (!getReturnedPlanetChartCell(featureData, planetName, chart.division)) return [];
    const placement = Array.isArray(chart.placements)
      ? chart.placements.find((item) => item?.planet === planetName) || null
      : null;
    const house = Array.isArray(chart.houses)
      ? chart.houses.find((item) => Array.isArray(item?.planets) && item.planets.includes(planetName)) || null
      : null;
    if (!placement && !house) return [];
    return [{ division: chart.division, placement, house }];
  });
  const transitSnapshot = buildValidatedCurrentTransitSnapshot(featureData?.currentTransits, { includeMotion: true });
  const transit = transitSnapshot?.positions.find((position) => position.name === planetName) || null;
  const transitHouseProjection = getTransitHouseProjection(featureData);
  const transitHouse = transitHouseProjection?.positions.find((placement) => placement.name === planetName) || null;
  const dasha = featureData?.vimshottariDasha;
  const inspectedDasha = dasha?.current
    ? inspectVimshottariDashaSnapshot(dasha)
    : (['valid', 'stale', 'unverifiable', 'unavailable'].includes(dasha?.currentSnapshotStatus)
      ? { status: dasha.currentSnapshotStatus, reason: dasha.currentSnapshotReason || null, asOf: canonicalDashaTimestampMs(dasha.asOf) === null ? null : dasha.asOf }
      : inspectVimshottariDashaSnapshot(dasha));
  const currentDasha = inspectedDasha.status === 'valid' ? dasha.current : null;
  const currentDashaRoles = currentDasha
    ? Object.entries(currentDasha).flatMap(([level, period]) => period?.lord === planetName ? [{ level, period }] : [])
    : [];
  const planetsInSameNakshatra = natal?.nakshatra && Array.isArray(featureData?.planetaryPositions)
    ? featureData.planetaryPositions.filter((planet) => planet?.nakshatra === natal.nakshatra
      && Boolean(getReturnedNatalPlanetCell(featureData, planet?.name)))
    : [];
  if (!natal && !chartPlacements.length && !transit && !currentDashaRoles.length) return null;

  return {
    planetName,
    natal,
    chartPlacements,
    transit,
    transitHouse,
    transitHouseReferenceSigns: transitHouseProjection?.referenceSigns || null,
    currentDashaRoles,
    currentDashaSnapshotStatus: inspectedDasha.status,
    currentDashaSnapshotReason: inspectedDasha.reason,
    currentDashaAsOf: inspectedDasha.asOf,
    planetsInSameNakshatra,
  };
};

export const getLinkedHouseData = (featureData, houseNumber) => getValidatedReturnedVargaCharts(featureData).flatMap((chart) => {
  const house = Array.isArray(chart.houses)
    ? chart.houses.find((item) => item?.house === houseNumber) || null
    : null;
  return house ? [{ division: chart.division, house }] : [];
});

export const getLinkedSignData = (featureData, sign) => getValidatedReturnedVargaCharts(featureData).flatMap((chart) => {
  const house = Array.isArray(chart.houses)
    ? chart.houses.find((item) => item?.sign === sign) || null
    : null;
  return house ? [{ division: chart.division, house }] : [];
});

export const getNakshatraData = (featureData, nakshatra) => {
  if (!nakshatra) return { nakshatra: '', planets: [], markers: [] };
  const birth = featureData?.birthSummary || {};
  const markers = [];
  if (birth?.moonNakshatra?.name === nakshatra) markers.push('Moon');
  if (birth?.lagna?.nakshatra === nakshatra) markers.push('Lagna');
  const planets = Array.isArray(featureData?.planetaryPositions)
    ? featureData.planetaryPositions.filter((planet) => planet?.nakshatra === nakshatra)
    : [];
  return { nakshatra, planets, markers };
};

export const getAgeIndexedDashaTimeline = (featureData) => {
  const dasha = featureData?.vimshottariDasha;
  const source = dasha?.ageIndexedTimeline;
  if (source?.horizonAgeYears !== DASHA_TIMELINE_HORIZON_YEARS
    || source.ageBasis !== 'elapsed_mean_solar_years_from_exact_birth_instant'
    || !Array.isArray(source.periods) || source.periods.length < 9 || source.periods.length > 10) return null;
  const moonNakshatraName = featureData?.birthSummary?.moonNakshatra?.name;
  const dashaNakshatra = dasha?.nakshatra;
  if (moonNakshatraName !== undefined && moonNakshatraName !== null
    && dashaNakshatra !== undefined && dashaNakshatra !== null
    && (typeof moonNakshatraName !== 'string' || !moonNakshatraName.trim()
      || typeof dashaNakshatra !== 'string' || !dashaNakshatra.trim()
      || moonNakshatraName !== dashaNakshatra)) return null;
  const moonNakshatraLord = featureData?.birthSummary?.moonNakshatra?.lord;
  if (moonNakshatraLord !== undefined && moonNakshatraLord !== null
    && (typeof moonNakshatraLord !== 'string' || !moonNakshatraLord.trim()
      || moonNakshatraLord !== dasha?.birthMahadashaLord)) return null;
  if (!returnedMoonDashaAnchorMatches(featureData, dasha)) return null;
  const birthMs = canonicalTimestamp(source.birthInstant);
  if (birthMs === null) return null;
  const horizonEndMs = birthMs + DASHA_TIMELINE_HORIZON_YEARS * DASHA_YEAR_MS;
  const periods = [];
  for (const [index, periodSource] of source.periods.entries()) {
    const period = projectAgePeriod(periodSource, birthMs, horizonEndMs);
    if (!period || !Array.isArray(periodSource.antardashas) || !periodSource.antardashas.length || periodSource.antardashas.length > 9) return null;
    const expectedLord = DASHA_ORDER[(DASHA_ORDER.indexOf(source.periods[0]?.lord) + index) % DASHA_ORDER.length];
    if (period.lord !== expectedLord) return null;
    if (index === 0 && period.ageStartYears !== 0) return null;
    if (index > 0 && periods[index - 1].endMs !== period.startMs) return null;

    const antardashas = [];
    for (const antarSource of periodSource.antardashas) {
      const antardasha = projectAgePeriod(antarSource, birthMs, horizonEndMs, period);
      if (!antardasha || !Array.isArray(antarSource.pratyantardashas) || !antarSource.pratyantardashas.length || antarSource.pratyantardashas.length > 9) return null;
      const pratyantardashas = [];
      for (const pratyantarSource of antarSource.pratyantardashas) {
        const pratyantardasha = projectAgePeriod(pratyantarSource, birthMs, horizonEndMs, antardasha);
        if (!pratyantardasha) return null;
        if (pratyantardashas.length && pratyantardashas.at(-1).endMs !== pratyantardasha.startMs) return null;
        pratyantardashas.push(pratyantardasha);
      }
      if (!followsDashaOrder(pratyantardashas) || !hasCompleteAgeCoverage(pratyantardashas, antardasha)) return null;
      if (antardashas.length && antardashas.at(-1).endMs !== antardasha.startMs) return null;
      antardashas.push({ ...antardasha, pratyantardashas });
    }
    if (!followsDashaOrder(antardashas) || !hasCompleteAgeCoverage(antardashas, period)) return null;
    periods.push({ ...period, antardashas });
  }
  if (periods[0].lord !== dasha.birthMahadashaLord
    || periods.at(-1).ageEndYears !== DASHA_TIMELINE_HORIZON_YEARS) return null;
  const birthBalanceYears = dasha.birthMahadashaBalanceYears;
  if (birthBalanceYears !== undefined && birthBalanceYears !== null
    && (!Number.isFinite(birthBalanceYears) || birthBalanceYears < 0 || birthBalanceYears > 20
      || Math.abs(periods[0].ageEndYears - birthBalanceYears) > DASHA_BALANCE_ROUNDING_TOLERANCE_YEARS)) return null;
  const periodAtBirth = (items) => items.find((period) => period.startMs <= birthMs && birthMs < period.endMs) || null;
  const birthMahadasha = periodAtBirth(periods);
  const birthAntardasha = periodAtBirth(birthMahadasha?.antardashas || []);
  const birthPratyantardasha = periodAtBirth(birthAntardasha?.pratyantardashas || []);
  const matchesReturnedPeriod = (returned, expected) => returned === undefined || returned === null
    || Boolean(expected && typeof returned === 'object' && !Array.isArray(returned)
      && returned.lord === expected.lord && returned.start === expected.start && returned.end === expected.end);
  const atBirth = dasha.atBirth;
  if (!birthMahadasha || !birthAntardasha || !birthPratyantardasha
    || !matchesReturnedPeriod(atBirth?.mahadasha, birthMahadasha)
    || !matchesReturnedPeriod(atBirth?.antardasha, birthAntardasha)
    || !matchesReturnedPeriod(atBirth?.pratyantardasha, birthPratyantardasha)) return null;

  return {
    birthInstant: source.birthInstant,
    horizonAgeYears: DASHA_TIMELINE_HORIZON_YEARS,
    ageBasis: source.ageBasis,
    periods: periods.map(({ lord, start, end, ageStartYears, ageEndYears, startsBeforeBirth, endsAfterHorizon, antardashas }) => ({
      lord, start, end, ageStartYears, ageEndYears, startsBeforeBirth, endsAfterHorizon,
      antardashas: antardashas.map(({ lord: antarLord, start: antarStart, end: antarEnd, ageStartYears: antarAgeStart, ageEndYears: antarAgeEnd, startsBeforeBirth: antarBefore, endsAfterHorizon: antarAfter, pratyantardashas }) => ({
        lord: antarLord, start: antarStart, end: antarEnd, ageStartYears: antarAgeStart, ageEndYears: antarAgeEnd,
        startsBeforeBirth: antarBefore, endsAfterHorizon: antarAfter,
        pratyantardashas: pratyantardashas.map(({ lord: subLord, start: subStart, end: subEnd, ageStartYears: subAgeStart, ageEndYears: subAgeEnd, startsBeforeBirth: subBefore, endsAfterHorizon: subAfter }) => ({
          lord: subLord, start: subStart, end: subEnd, ageStartYears: subAgeStart, ageEndYears: subAgeEnd,
          startsBeforeBirth: subBefore, endsAfterHorizon: subAfter,
        })),
      })),
    })),
  };
};
