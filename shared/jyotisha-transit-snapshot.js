export const RASHI_NAMES = Object.freeze(['Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya', 'Tula', 'Vrischika', 'Dhanu', 'Makara', 'Kumbha', 'Meena']);

const TRANSIT_PLANETS = Object.freeze(['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu']);
const POSITION_ROUNDING_TOLERANCE = 0.00051;

export const buildValidatedCurrentTransitSnapshot = (source, { includeMotion = false } = {}) => {
  if (!source || typeof source.calculatedAt !== 'string' || !Array.isArray(source.positions) || source.positions.length !== TRANSIT_PLANETS.length) return null;
  const timestamp = Date.parse(source.calculatedAt);
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString() !== source.calculatedAt) return null;

  const byPlanet = new Map();
  for (const item of source.positions) {
    if (!item || !TRANSIT_PLANETS.includes(item.name) || byPlanet.has(item.name) || !Number.isFinite(item.longitude) || item.longitude < 0 || item.longitude >= 360) return null;
    const signIndex = Math.floor(item.longitude / 30);
    const expectedDegree = item.longitude - signIndex * 30;
    if (item.signIndex !== signIndex || item.sign !== RASHI_NAMES[signIndex] || !Number.isFinite(item.degreeInSign) || item.degreeInSign < 0 || item.degreeInSign >= 30 || Math.abs(item.degreeInSign - expectedDegree) > POSITION_ROUNDING_TOLERANCE) return null;

    const projected = {
      name: item.name,
      longitude: item.longitude,
      sign: RASHI_NAMES[signIndex],
      degreeInSign: item.degreeInSign,
    };
    if (includeMotion && ['direct', 'retrograde'].includes(item.motionDirection)) projected.motionDirection = item.motionDirection;
    if (includeMotion && Number.isFinite(item.dailyMotionDegPerDay)) projected.dailyMotionDegPerDay = item.dailyMotionDegPerDay;
    byPlanet.set(item.name, projected);
  }
  if (TRANSIT_PLANETS.some((name) => !byPlanet.has(name))) return null;
  return { calculatedAt: source.calculatedAt, positions: TRANSIT_PLANETS.map((name) => byPlanet.get(name)) };
};
