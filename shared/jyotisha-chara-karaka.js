import { projectReturnedDivisionalChart } from './jyotisha-transit-projection.js';
import { RASHI_NAMES } from './jyotisha-transit-snapshot.js';

export const CHARA_KARAKA_PLANETS = Object.freeze(['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn']);

export const CHARA_KARAKA_ROLES = Object.freeze([
  Object.freeze({ key: 'Atmakaraka', en: 'Atmakaraka (AK)', ne: 'आत्मकारक (AK)' }),
  Object.freeze({ key: 'Amatyakaraka', en: 'Amatyakaraka (AmK)', ne: 'अमात्यकारक (AmK)' }),
  Object.freeze({ key: 'Bhratrikaraka', en: 'Bhratrikaraka (BK)', ne: 'भ्रातृकारक (BK)' }),
  Object.freeze({ key: 'Matrikaraka', en: 'Matrikaraka (MK)', ne: 'मातृकारक (MK)' }),
  Object.freeze({ key: 'Putrakaraka', en: 'Putrakaraka (PuK)', ne: 'पुत्रकारक (PuK)' }),
  Object.freeze({ key: 'Gnatikaraka', en: 'Gnatikaraka (GK)', ne: 'ज्ञातिकारक (GK)' }),
  Object.freeze({ key: 'Darakaraka', en: 'Darakaraka (DK)', ne: 'दारकारक (DK)' }),
]);

const roundDegree = (value) => Math.round(value * 100000) / 100000;

const makeD1Indexes = (chart) => {
  const validatedChart = projectReturnedDivisionalChart(chart, 'D1');
  if (!validatedChart) return null;
  const signsByPlanet = new Map();
  const housesByPlanet = new Map();
  for (const house of validatedChart.houses) {
    for (const planet of house.planets) {
      if (!CHARA_KARAKA_PLANETS.includes(planet)) continue;
      if (signsByPlanet.has(planet)) return null;
      signsByPlanet.set(planet, house.signIndex);
      housesByPlanet.set(planet, house.house);
    }
  }
  return { signsByPlanet, housesByPlanet };
};

export const validateCharaKarakas = (source) => {
  if (!Array.isArray(source) || source.length !== CHARA_KARAKA_ROLES.length) return null;
  const seen = new Set();
  let previousDegree = Number.POSITIVE_INFINITY;
  const rows = [];
  for (let index = 0; index < CHARA_KARAKA_ROLES.length; index += 1) {
    const item = source[index];
    const role = CHARA_KARAKA_ROLES[index];
    if (!item || item.role?.key !== role.key || !CHARA_KARAKA_PLANETS.includes(item.planet)
      || seen.has(item.planet) || !RASHI_NAMES.includes(item.sign)
      || !Number.isFinite(item.degreeInSign) || item.degreeInSign < 0 || item.degreeInSign >= 30
      || item.degreeInSign >= previousDegree
      || (item.house !== null && item.house !== undefined
        && (!Number.isInteger(item.house) || item.house < 1 || item.house > 12))) return null;
    seen.add(item.planet);
    previousDegree = item.degreeInSign;
    rows.push({
      planet: item.planet,
      sign: item.sign,
      degreeInSign: roundDegree(item.degreeInSign),
      house: Number.isInteger(item.house) && item.house >= 1 && item.house <= 12 ? item.house : null,
      role,
    });
  }
  if (CHARA_KARAKA_PLANETS.some((planet) => !seen.has(planet))) return null;
  return rows;
};

export const buildCharaKarakas = (source, d1Chart = null) => {
  if (!Array.isArray(source)) return null;
  const d1Indexes = d1Chart === null || d1Chart === undefined ? null : makeD1Indexes(d1Chart);

  const byPlanet = new Map();
  for (const item of source) {
    if (!CHARA_KARAKA_PLANETS.includes(item?.name)) continue;
    if (byPlanet.has(item.name) || !Number.isFinite(item.longitude) || item.longitude < 0 || item.longitude >= 360) return null;
    const signIndex = Math.floor(item.longitude / 30);
    if (item.sign !== RASHI_NAMES[signIndex]) return null;
    if (d1Indexes && d1Indexes.signsByPlanet.get(item.name) !== signIndex) return null;
    byPlanet.set(item.name, {
      planet: item.name,
      sign: RASHI_NAMES[signIndex],
      degreeInSign: roundDegree(item.longitude - signIndex * 30),
      house: d1Indexes?.housesByPlanet.get(item.name)
        || (Number.isInteger(item.house) && item.house >= 1 && item.house <= 12 ? item.house : null),
    });
  }
  if (CHARA_KARAKA_PLANETS.some((planet) => !byPlanet.has(planet))) return null;

  const ordered = [...byPlanet.values()].sort((left, right) => right.degreeInSign - left.degreeInSign);
  if (ordered.some((item, index) => index > 0 && item.degreeInSign === ordered[index - 1].degreeInSign)) return null;
  return validateCharaKarakas(ordered.map((item, index) => ({ ...item, role: CHARA_KARAKA_ROLES[index] })));
};
