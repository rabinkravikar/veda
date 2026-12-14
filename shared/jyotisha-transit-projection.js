import { buildValidatedCurrentTransitSnapshot, RASHI_NAMES } from './jyotisha-transit-snapshot.js';

const PLANET_NAMES = Object.freeze(['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu']);
const NATAL_COMPARISON_ORDER = Object.freeze(['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Rahu', 'Ketu']);

export const projectReturnedDivisionalChart = (source, expectedDivision) => {
  if (!source || source.division !== expectedDivision || !Array.isArray(source.houses) || source.houses.length !== 12) return null;
  const ascendantSignIndex = source.ascendantSignIndex;
  if (!Number.isInteger(ascendantSignIndex) || ascendantSignIndex < 0 || ascendantSignIndex > 11 || source.ascendantSign !== RASHI_NAMES[ascendantSignIndex]) return null;
  const houses = [];
  for (let index = 0; index < 12; index += 1) {
    const sourceHouse = source.houses[index];
    const signIndex = (ascendantSignIndex + index) % 12;
    if (sourceHouse?.house !== index + 1 || sourceHouse.signIndex !== signIndex || sourceHouse.sign !== RASHI_NAMES[signIndex] || sourceHouse.isLagna !== (index === 0)) return null;
    if (!Array.isArray(sourceHouse.planets) || !sourceHouse.planets.every((planet) => PLANET_NAMES.includes(planet)) || new Set(sourceHouse.planets).size !== sourceHouse.planets.length) return null;
    houses.push({ house: index + 1, signIndex, sign: RASHI_NAMES[signIndex], isLagna: index === 0, planets: [...sourceHouse.planets] });
  }
  const chartPlanets = houses.flatMap((house) => house.planets);
  if (chartPlanets.length !== PLANET_NAMES.length || PLANET_NAMES.some((planet) => chartPlanets.filter((found) => found === planet).length !== 1)) return null;
  return { division: expectedDivision, ascendantSignIndex, ascendantSign: RASHI_NAMES[ascendantSignIndex], houses };
};

export const buildWholeSignTransitHouseProjection = (d1Source, transitSource) => {
  const d1 = projectReturnedDivisionalChart(d1Source, 'D1');
  const transit = buildValidatedCurrentTransitSnapshot(transitSource);
  if (!d1 || !transit) return null;

  const moonHouse = d1.houses.find((house) => house.planets.includes('Moon'));
  if (!moonHouse) return null;

  const positions = [];
  for (const planet of transit.positions) {
    const transitSignIndex = RASHI_NAMES.indexOf(planet.sign);
    if (!Number.isInteger(transitSignIndex) || transitSignIndex < 0) return null;
    positions.push({
      name: planet.name,
      fromLagna: ((transitSignIndex - d1.ascendantSignIndex + 12) % 12) + 1,
      fromMoon: ((transitSignIndex - moonHouse.signIndex + 12) % 12) + 1,
    });
  }

  return {
    referenceSigns: { lagna: d1.ascendantSign, moon: moonHouse.sign },
    positions,
  };
};

export const buildTransitNatalSameSignComparison = (d1Source, transitSource) => {
  const d1 = projectReturnedDivisionalChart(d1Source, 'D1');
  const transit = buildValidatedCurrentTransitSnapshot(transitSource);
  if (!d1 || !transit) return null;

  const natalSignByPlanet = new Map();
  for (const house of d1.houses) {
    for (const planet of house.planets) natalSignByPlanet.set(planet, house.sign);
  }

  return {
    positions: transit.positions.map(({ name, sign }) => ({
      name,
      sign,
      natalPlanetsSameSign: NATAL_COMPARISON_ORDER.filter((planet) => natalSignByPlanet.get(planet) === sign),
    })),
  };
};
