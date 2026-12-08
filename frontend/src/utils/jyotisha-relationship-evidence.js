import { buildJyotishaReportPreview } from './jyotisha-report-preview.js';

export const RELATIONSHIP_EVIDENCE_HOUSES = Object.freeze([2, 5, 7, 8, 11]);

const RASHIS = Object.freeze(['Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya', 'Tula', 'Vrischika', 'Dhanu', 'Makara', 'Kumbha', 'Meena']);
// Keep aligned with backend/src/services/jyotisha.service.js:RASHI_LORDS.
const RASHI_LORDS = Object.freeze(['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter']);
const PLANETS = Object.freeze(['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu']);
const BASE_PLANETS = Object.freeze(['Venus', 'Jupiter']);
const NOT_RETURNED = 'Not returned under the current server-side feature access.';

const nakshatraAt = (longitude) => {
  const names = ['Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha', 'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishtha', 'Shatabhisha', 'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati'];
  const span = 360 / 27;
  const index = Math.min(26, Math.floor(longitude / span));
  return { name: names[index], pada: Math.floor((longitude - index * span) / (span / 4)) + 1 };
};

const projectPlanetaryPositions = (source, d1Chart) => {
  if (!Array.isArray(source) || source.length !== PLANETS.length) return null;
  const d1HouseByPlanet = new Map(d1Chart?.houses.flatMap((house) => house.planets.map((planet) => [planet, house])) || []);
  const byName = new Map();

  for (const item of source) {
    if (!item || !PLANETS.includes(item.name) || byName.has(item.name)) return null;
    if (!Number.isFinite(item.longitude) || item.longitude < 0 || item.longitude >= 360) return null;
    const signIndex = Math.floor(item.longitude / 30);
    const expectedDegree = item.longitude - signIndex * 30;
    const nakshatra = nakshatraAt(item.longitude);
    if (item.signIndex !== signIndex || item.sign !== RASHIS[signIndex]) return null;
    if (!Number.isFinite(item.degreeInSign) || item.degreeInSign < 0 || item.degreeInSign >= 30 || Math.abs(item.degreeInSign - expectedDegree) > 0.00051) return null;
    if (item.signLord !== RASHI_LORDS[signIndex]) return null;
    if (item.nakshatra !== nakshatra.name || item.pada !== nakshatra.pada) return null;
    const d1House = d1HouseByPlanet.get(item.name) || null;
    if (d1Chart && (!d1House || d1House.signIndex !== signIndex)) return null;
    if (item.house != null && (!Number.isInteger(item.house) || item.house < 1 || item.house > 12 || (d1House && item.house !== d1House.house))) return null;
    byName.set(item.name, {
      name: item.name,
      sign: RASHIS[signIndex],
      degreeInSign: item.degreeInSign,
      house: d1House?.house ?? null,
      nakshatra: nakshatra.name,
      pada: nakshatra.pada,
    });
  }
  if (PLANETS.some((planet) => !byName.has(planet))) return null;
  return byName;
};

const placementIn = (chart, planet) => {
  const house = chart?.houses.find((item) => item.planets.includes(planet));
  return house ? { division: chart.division, house: house.house, sign: house.sign } : null;
};

/**
 * Build a navigation index from validated returned chart facts only. This function does
 * not calculate Upapada Lagna, marriage timing, relationship outcomes, or yoga conclusions.
 */
export const buildJyotishaRelationshipEvidence = (featureData) => {
  const report = buildJyotishaReportPreview(featureData, {});
  const charts = report.divisionalCharts;
  const d1Chart = charts.find((chart) => chart.division === 'D1') || null;
  const d9Chart = charts.find((chart) => chart.division === 'D9') || null;
  const natalPositions = projectPlanetaryPositions(featureData?.planetaryPositions, d1Chart);
  const houses = d1Chart
    ? RELATIONSHIP_EVIDENCE_HOUSES.map((houseNumber) => {
      const house = d1Chart.houses.find((item) => item.house === houseNumber);
      if (!house) return null;
      return { house: house.house, sign: house.sign, signIndex: house.signIndex, lord: RASHI_LORDS[house.signIndex], planets: [...house.planets] };
    }).filter(Boolean)
    : [];

  const darakarakaSource = report.charaKarakas?.length === 7
    ? report.charaKarakas.find((item) => item.role.key === 'Darakaraka') || null
    : null;
  const darakaraka = darakarakaSource
    ? { planet: darakarakaSource.planet, sign: darakarakaSource.sign, degreeInSign: darakarakaSource.degreeInSign, house: darakarakaSource.house }
    : null;

  const focusNames = new Set(BASE_PLANETS);
  for (const house of houses) {
    focusNames.add(house.lord);
    for (const planet of house.planets) focusNames.add(planet);
  }
  if (darakaraka) focusNames.add(darakaraka.planet);
  const planets = PLANETS.filter((planet) => focusNames.has(planet)).map((planet) => ({
    planet,
    natal: natalPositions?.get(planet) || null,
    placements: [d1Chart, d9Chart].filter(Boolean).map((chart) => placementIn(chart, planet)).filter(Boolean),
  }));

  const dasha = report.vimshottariDasha;
  const currentMahaEnd = dasha?.current?.mahadasha?.end ? Date.parse(dasha.current.mahadasha.end) : null;
  const upcomingMahadashas = dasha?.upcomingMahadashas
    .filter((period) => !Number.isFinite(currentMahaEnd) || Date.parse(period.start) >= currentMahaEnd);
  const transitSnapshot = report.currentTransitSnapshot;

  return {
    houses,
    charts: charts.filter((chart) => ['D1', 'D9'].includes(chart.division)),
    d1Available: Boolean(d1Chart),
    d9Available: Boolean(d9Chart),
    planetaryPositionsAvailable: Boolean(natalPositions),
    planets,
    darakaraka,
    darakarakaConvention: 'Seven-graha numeric ranking from returned within-sign longitudes; Rahu and Ketu are excluded. No interpretation is added.',
    upapadaLagna: { available: false, value: null, reason: 'Upapada Lagna is not returned or calculated by this build.' },
    dasha: dasha ? { current: dasha.current, upcomingMahadashas } : null,
    currentTransitSnapshot: transitSnapshot ? {
      calculatedAt: transitSnapshot.calculatedAt,
      positions: transitSnapshot.positions.filter((item) => focusNames.has(item.name)),
    } : null,
    marriageTiming: { available: false, reason: 'No relationship-specific timing or marriage-event window is calculated.' },
    yogaStatus: 'Not calculated: classical yoga rules and exceptions have not been independently validated.',
    unavailable: NOT_RETURNED,
  };
};
