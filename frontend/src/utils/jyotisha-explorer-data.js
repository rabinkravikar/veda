const DIVISION_ORDER = Object.freeze(['D1', 'D2', 'D3', 'D4', 'D7', 'D9', 'D10', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60']);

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
