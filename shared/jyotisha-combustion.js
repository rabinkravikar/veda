export const PARASHARI_COMBUSTION_RULE_VERSION = 'bphs-ch92-v2-single-orb-v1';
export const PARASHARI_COMBUSTION_SOURCE = 'Brihat Parashara Hora Shastra, Chapter 92, verse 2';
export const PARASHARI_COMBUSTION_SOURCE_URL = 'https://learning.astro-fusion.com/en/books/brihat-parashara-hora-shastra/chapter/92/verse/2';
export const PARASHARI_COMBUSTION_BOUNDARY_RULE = 'strictly_less_than_orb';

// The verse lists one orb per visible graha. This version deliberately does not
// mix in separate retrograde-specific tables or interpret strength/affliction.
export const PARASHARI_COMBUSTION_ORBS = Object.freeze([
  Object.freeze({ name: 'Moon', orbDegrees: 12 }),
  Object.freeze({ name: 'Mars', orbDegrees: 17 }),
  Object.freeze({ name: 'Mercury', orbDegrees: 14 }),
  Object.freeze({ name: 'Venus', orbDegrees: 10 }),
  Object.freeze({ name: 'Jupiter', orbDegrees: 11 }),
  Object.freeze({ name: 'Saturn', orbDegrees: 15 }),
]);

const EXPECTED_PLANETS = new Set(['Sun', 'Moon', 'Mars', 'Mercury', 'Venus', 'Jupiter', 'Saturn', 'Rahu', 'Ketu']);
const circularSeparation = (left, right) => {
  const difference = Math.abs(left - right) % 360;
  return Math.min(difference, 360 - difference);
};

const validPositionMap = (positions) => {
  if (!Array.isArray(positions) || positions.length !== EXPECTED_PLANETS.size) return null;
  const byName = new Map();
  for (const position of positions) {
    if (!position || !EXPECTED_PLANETS.has(position.name) || byName.has(position.name)
      || !Number.isFinite(position.longitude) || position.longitude < 0 || position.longitude >= 360) return null;
    byName.set(position.name, position.longitude);
  }
  return byName.size === EXPECTED_PLANETS.size ? byName : null;
};

export const buildParashariCombustionFacts = (planetaryPositions) => {
  const positions = validPositionMap(planetaryPositions);
  if (!positions) return null;
  const sunLongitude = positions.get('Sun');
  return {
    ruleVersion: PARASHARI_COMBUSTION_RULE_VERSION,
    source: PARASHARI_COMBUSTION_SOURCE,
    boundaryRule: PARASHARI_COMBUSTION_BOUNDARY_RULE,
    facts: PARASHARI_COMBUSTION_ORBS.map(({ name, orbDegrees }) => {
      const separationDegrees = circularSeparation(positions.get(name), sunLongitude);
      return {
        name,
        separationDegrees,
        orbDegrees,
        status: separationDegrees < orbDegrees ? 'combust' : 'not_combust',
      };
    }),
  };
};

export const validateParashariCombustionFacts = (source, planetaryPositions = null) => {
  if (!source || typeof source !== 'object' || Array.isArray(source)
    || source.ruleVersion !== PARASHARI_COMBUSTION_RULE_VERSION
    || source.source !== PARASHARI_COMBUSTION_SOURCE
    || source.boundaryRule !== PARASHARI_COMBUSTION_BOUNDARY_RULE
    || !Array.isArray(source.facts) || source.facts.length !== PARASHARI_COMBUSTION_ORBS.length) return null;

  const facts = [];
  for (const [index, expected] of PARASHARI_COMBUSTION_ORBS.entries()) {
    const item = source.facts[index];
    if (!item || item.name !== expected.name || item.orbDegrees !== expected.orbDegrees
      || !Number.isFinite(item.separationDegrees) || item.separationDegrees < 0 || item.separationDegrees > 180
      || item.status !== (item.separationDegrees < item.orbDegrees ? 'combust' : 'not_combust')) return null;
    facts.push({ name: item.name, separationDegrees: item.separationDegrees, orbDegrees: item.orbDegrees, status: item.status });
  }

  if (planetaryPositions !== null && planetaryPositions !== undefined) {
    const positions = validPositionMap(planetaryPositions);
    if (!positions) return null;
    const expected = buildParashariCombustionFacts(planetaryPositions);
    if (expected.facts.some((fact, index) => fact.name !== facts[index].name
      || fact.orbDegrees !== facts[index].orbDegrees
      || fact.separationDegrees !== facts[index].separationDegrees
      || fact.status !== facts[index].status)) return null;
  }

  return {
    ruleVersion: PARASHARI_COMBUSTION_RULE_VERSION,
    source: PARASHARI_COMBUSTION_SOURCE,
    boundaryRule: PARASHARI_COMBUSTION_BOUNDARY_RULE,
    facts,
  };
};
