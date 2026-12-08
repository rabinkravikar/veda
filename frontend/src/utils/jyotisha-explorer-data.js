const DIVISION_ORDER = Object.freeze(['D1', 'D2', 'D3', 'D4', 'D7', 'D9', 'D10', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60']);
const DASHA_ORDER = Object.freeze(['Ketu', 'Venus', 'Sun', 'Moon', 'Mars', 'Rahu', 'Jupiter', 'Saturn', 'Mercury']);
const DASHA_YEAR_MS = 365.2425 * 86400000;
const DASHA_TIMELINE_HORIZON_YEARS = 120;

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

export const getLinkedPlanetData = (featureData, planetName) => {
  if (!planetName) return null;
  const natal = Array.isArray(featureData?.planetaryPositions)
    ? featureData.planetaryPositions.find((planet) => planet?.name === planetName) || null
    : null;
  const chartPlacements = getReturnedVargaCharts(featureData).flatMap((chart) => {
    const placement = Array.isArray(chart.placements)
      ? chart.placements.find((item) => item?.planet === planetName) || null
      : null;
    const house = Array.isArray(chart.houses)
      ? chart.houses.find((item) => Array.isArray(item?.planets) && item.planets.includes(planetName)) || null
      : null;
    if (!placement && !house) return [];
    return [{ division: chart.division, placement, house }];
  });
  const transit = Array.isArray(featureData?.currentTransits?.positions)
    ? featureData.currentTransits.positions.find((position) => position?.name === planetName) || null
    : null;
  const currentDasha = featureData?.vimshottariDasha?.current || null;
  const currentDashaRoles = currentDasha
    ? Object.entries(currentDasha).flatMap(([level, period]) => period?.lord === planetName ? [{ level, period }] : [])
    : [];
  const planetsInSameNakshatra = natal?.nakshatra && Array.isArray(featureData?.planetaryPositions)
    ? featureData.planetaryPositions.filter((planet) => planet?.nakshatra === natal.nakshatra)
    : [];
  if (!natal && !chartPlacements.length && !transit && !currentDashaRoles.length) return null;

  return { planetName, natal, chartPlacements, transit, currentDashaRoles, planetsInSameNakshatra };
};

export const getLinkedHouseData = (featureData, houseNumber) => getReturnedVargaCharts(featureData).flatMap((chart) => {
  const house = Array.isArray(chart.houses)
    ? chart.houses.find((item) => item?.house === houseNumber) || null
    : null;
  return house ? [{ division: chart.division, house }] : [];
});

export const getLinkedSignData = (featureData, sign) => getReturnedVargaCharts(featureData).flatMap((chart) => {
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
  const source = featureData?.vimshottariDasha?.ageIndexedTimeline;
  if (source?.horizonAgeYears !== DASHA_TIMELINE_HORIZON_YEARS
    || source.ageBasis !== 'elapsed_mean_solar_years_from_exact_birth_instant'
    || !Array.isArray(source.periods) || source.periods.length < 9 || source.periods.length > 10) return null;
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
  if (periods[0].lord !== featureData.vimshottariDasha.birthMahadashaLord
    || periods.at(-1).ageEndYears !== DASHA_TIMELINE_HORIZON_YEARS) return null;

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
