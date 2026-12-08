import { getAgeIndexedDashaTimeline } from './jyotisha-explorer-data.js';
import { buildJyotishaReportPreview } from './jyotisha-report-preview.js';

export const CAREER_EVIDENCE_HOUSES = Object.freeze([1, 2, 3, 6, 9, 10, 11]);

const RASHIS = Object.freeze(['Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya', 'Tula', 'Vrischika', 'Dhanu', 'Makara', 'Kumbha', 'Meena']);
// Keep aligned with backend/src/services/jyotisha.service.js:RASHI_LORDS.
const RASHI_LORDS = Object.freeze(['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter']);
const PLANETS = Object.freeze(['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu']);
const FOCUS_PLANETS = Object.freeze(['Saturn', 'Sun', 'Mercury', 'Jupiter']);
const NAKSHATRAS = Object.freeze([
  'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha',
  'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha',
  'Jyeshtha', 'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishtha', 'Shatabhisha',
  'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati',
]);
const DASHA_LORDS = new Set(['Ketu', 'Venus', 'Sun', 'Moon', 'Mars', 'Rahu', 'Jupiter', 'Saturn', 'Mercury']);
const NOT_RETURNED = 'Not returned under the current server-side feature access.';

const nakshatraAt = (longitude) => {
  const span = 360 / 27;
  const index = Math.min(26, Math.floor(longitude / span));
  const pada = Math.floor((longitude - index * span) / (span / 4)) + 1;
  return { name: NAKSHATRAS[index], pada };
};

const projectPlanetaryPositions = (source, d1Chart) => {
  if (!Array.isArray(source) || source.length !== PLANETS.length) return null;
  const byName = new Map();
  const d1HouseByPlanet = new Map(d1Chart?.houses.flatMap((house) => house.planets.map((planet) => [planet, house])) || []);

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
      longitude: item.longitude,
      signIndex,
      sign: RASHIS[signIndex],
      degreeInSign: item.degreeInSign,
      signLord: RASHI_LORDS[signIndex],
      nakshatra: nakshatra.name,
      pada: nakshatra.pada,
      house: d1House?.house ?? null,
    });
  }

  if (PLANETS.some((planet) => !byName.has(planet))) return null;
  return byName;
};

const placementIn = (chart, planet) => {
  const house = chart?.houses.find((item) => item.planets.includes(planet));
  return house ? { division: chart.division, house: house.house, sign: house.sign } : null;
};

const addAgeRange = (period, timeline) => {
  const match = timeline?.periods.find((item) => item.lord === period.lord && item.start === period.start && item.end === period.end);
  return {
    ...period,
    ageStartYears: match?.ageStartYears ?? null,
    ageEndYears: match?.ageEndYears ?? null,
  };
};

/**
 * Prepare a career-focused evidence index from the same validated projections used by
 * the report preview. It maps returned facts for navigation only; it does not interpret
 * placements or calculate career outcomes.
 */
export const buildJyotishaCareerEvidence = (featureData) => {
  const report = buildJyotishaReportPreview(featureData, {});
  const charts = report.divisionalCharts;
  const d1Chart = charts.find((chart) => chart.division === 'D1') || null;
  const dashaTimeline = getAgeIndexedDashaTimeline(featureData);
  const planetaryPositions = projectPlanetaryPositions(featureData?.planetaryPositions, d1Chart);
  const houses = d1Chart
    ? CAREER_EVIDENCE_HOUSES.map((houseNumber) => {
      const house = d1Chart.houses.find((item) => item.house === houseNumber);
      if (!house) return null;
      return {
        house: house.house,
        sign: house.sign,
        signIndex: house.signIndex,
        lord: RASHI_LORDS[house.signIndex],
        planets: [...house.planets],
      };
    }).filter(Boolean)
    : [];

  const charaKarakas = report.charaKarakas?.length === 7
    ? report.charaKarakas.filter((item) => ['Atmakaraka', 'Amatyakaraka'].includes(item.role.key)).map((item) => ({
      role: item.role.key,
      planet: item.planet,
      sign: item.sign,
      degreeInSign: item.degreeInSign,
      house: item.house,
    }))
    : [];

  const focusNames = new Set(FOCUS_PLANETS);
  for (const house of houses) {
    focusNames.add(house.lord);
    for (const planet of house.planets) focusNames.add(planet);
  }
  for (const karaka of charaKarakas) focusNames.add(karaka.planet);
  const orderedFocusNames = PLANETS.filter((planet) => focusNames.has(planet));
  const planetEvidence = orderedFocusNames.map((planet) => ({
    planet,
    natal: planetaryPositions?.get(planet) || null,
    d1Placement: placementIn(d1Chart, planet),
    placements: charts.map((chart) => placementIn(chart, planet)).filter(Boolean),
  }));
  const currentTransitSnapshot = report.currentTransitSnapshot;
  const transitPositions = currentTransitSnapshot
    ? currentTransitSnapshot.positions.filter((item) => focusNames.has(item.name))
    : [];

  const dasha = report.vimshottariDasha;
  const currentMahaEnd = dasha?.current?.mahadasha?.end ? Date.parse(dasha.current.mahadasha.end) : null;
  const upcomingMahadashas = dasha?.upcomingMahadashas
    .filter((period) => !Number.isFinite(currentMahaEnd) || Date.parse(period.start) >= currentMahaEnd)
    .map((period) => addAgeRange(period, dashaTimeline)) || [];

  return {
    houses,
    charts,
    d1Available: Boolean(d1Chart),
    d9Available: charts.some((chart) => chart.division === 'D9'),
    d10Available: charts.some((chart) => chart.division === 'D10'),
    otherCharts: charts.filter((chart) => !['D1', 'D9', 'D10'].includes(chart.division)).map((chart) => chart.division),
    planetaryPositionsAvailable: Boolean(planetaryPositions),
    planets: planetEvidence,
    charaKarakas,
    dasha: dasha ? {
      current: dasha.current,
      upcomingMahadashas,
      ageIndexedTimelineAvailable: Boolean(dashaTimeline),
    } : null,
    currentTransitSnapshot: currentTransitSnapshot ? {
      calculatedAt: currentTransitSnapshot.calculatedAt,
      positions: transitPositions,
    } : null,
    yogaStatus: 'Not calculated: classical yoga rules and exceptions have not been independently validated.',
    unavailable: NOT_RETURNED,
  };
};
