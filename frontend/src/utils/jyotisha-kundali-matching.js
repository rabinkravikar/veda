import { buildJyotishaReportPreview } from './jyotisha-report-preview.js';
import { getReturnedPlanetChartCell } from './jyotisha-explorer-data.js';

const RASHIS = new Set(['Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya', 'Tula', 'Vrischika', 'Dhanu', 'Makara', 'Kumbha', 'Meena']);
const NAKSHATRAS = new Set(['Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha', 'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishtha', 'Shatabhisha', 'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati']);
const PLANETS = Object.freeze(['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Rahu', 'Ketu']);

const personFacts = (featureData) => {
  const report = buildJyotishaReportPreview(featureData, {});
  const moonRashi = RASHIS.has(report.birth.moonRashi) ? report.birth.moonRashi : null;
  const moonNakshatra = report.birth.moonNakshatra && NAKSHATRAS.has(report.birth.moonNakshatra.name) && Number.isInteger(report.birth.moonNakshatra.pada) && report.birth.moonNakshatra.pada >= 1 && report.birth.moonNakshatra.pada <= 4
    ? { name: report.birth.moonNakshatra.name, pada: report.birth.moonNakshatra.pada }
    : null;
  const d1 = report.divisionalCharts.find((chart) => chart.division === 'D1') || null;
  const d9 = report.divisionalCharts.find((chart) => chart.division === 'D9') || null;
  const d1PlanetPlacements = d1
    ? Object.fromEntries(d1.houses.flatMap((house) => house.planets.map((planet) => [planet, { sign: house.sign, house: house.house }])))
    : {};
  const d9PlanetPlacements = d9
    ? Object.fromEntries(PLANETS.flatMap((planet) => {
      const placement = getReturnedPlanetChartCell(featureData, planet, 'D9');
      return placement ? [[planet, placement]] : [];
    }))
    : {};
  return {
    moonRashi,
    moonNakshatra,
    d1Available: Boolean(d1),
    d9Available: Boolean(d9),
    d1Lagna: d1?.ascendantSign || null,
    d9Lagna: d9?.ascendantSign || null,
    d1PlanetPlacements,
    d9PlanetPlacements,
  };
};

const compareValue = (left, right) => left == null || right == null ? 'unavailable' : left === right ? 'same' : 'different';
const formatPlacement = (placement) => placement ? `${placement.sign} · House ${placement.house}` : null;

/**
 * Compare labels from two already returned and access-filtered Kundali results.
 * This is a data comparison, not a traditional matchmaking score or prediction.
 */
export const buildJyotishaKundaliComparison = (primaryFeatureData, comparisonFeatureData) => {
  const primary = personFacts(primaryFeatureData);
  const comparison = personFacts(comparisonFeatureData);
  const formatNakshatra = (value) => value ? `${value.name} · Pada ${value.pada}` : null;
  const rows = [
    { key: 'moonRashi', label: 'Moon Rashi', primary: primary.moonRashi, comparison: comparison.moonRashi, status: compareValue(primary.moonRashi, comparison.moonRashi) },
    { key: 'moonNakshatra', label: 'Janma Nakshatra · Pada', primary: formatNakshatra(primary.moonNakshatra), comparison: formatNakshatra(comparison.moonNakshatra), status: compareValue(formatNakshatra(primary.moonNakshatra), formatNakshatra(comparison.moonNakshatra)) },
    { key: 'd1Lagna', label: 'D1 Lagna sign', primary: primary.d1Lagna, comparison: comparison.d1Lagna, status: compareValue(primary.d1Lagna, comparison.d1Lagna) },
    { key: 'd9Lagna', label: 'D9 Lagna sign', primary: primary.d9Lagna, comparison: comparison.d9Lagna, status: compareValue(primary.d9Lagna, comparison.d9Lagna) },
  ];
  const placementRows = (division) => PLANETS.map((planet) => {
    const placementsKey = `${division.toLowerCase()}PlanetPlacements`;
    const primaryPlacement = primary[placementsKey]?.[planet] || null;
    const comparisonPlacement = comparison[placementsKey]?.[planet] || null;
    const primaryValue = primaryPlacement ? `${primaryPlacement.sign}|${primaryPlacement.house}` : null;
    const comparisonValue = comparisonPlacement ? `${comparisonPlacement.sign}|${comparisonPlacement.house}` : null;
    return {
      key: `${division.toLowerCase()}Planet-${planet}`,
      planet,
      division,
      label: `${division} ${planet} placement`,
      primary: formatPlacement(primaryPlacement),
      comparison: formatPlacement(comparisonPlacement),
      status: compareValue(primaryValue, comparisonValue),
    };
  });
  const d1PlacementRows = placementRows('D1');
  const d9PlacementRows = placementRows('D9');

  return {
    type: 'returned_chart_fact_comparison',
    primary,
    comparison,
    rows: [...rows, ...d1PlacementRows, ...d9PlacementRows],
    compatibilityScore: null,
    compatibilityConclusion: null,
    unavailableMethods: [
      'Ashtakoota / 36-guna scoring is not implemented or independently validated.',
      'Manglik dosha and other traditional koota, dosha, cancellation, and exception rules are not calculated or independently validated.',
    ],
    disclosure: 'Same/different indicates only exact equality of returned labels. It is not a compatibility assessment, Manglik assessment, relationship outcome, or guarantee.',
  };
};
