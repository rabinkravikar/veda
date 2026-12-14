import { RASHI_NAMES } from './jyotisha-transit-snapshot.js';

// BPHS Chapter 3, verses 49–54. English translations cross-checked at:
// https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-3
// https://archive.org/stream/BPHSEnglish/BPHS%20-%201%20RSanthanam_djvu.txt
// This classifies returned sign/degree categories only; it is not a strength score.
const RULES = Object.freeze({
  Sun: {
    exaltationSign: 'Mesha', debilitationSign: 'Tula', ownSigns: ['Simha'],
    degreeRanges: { Simha: [[0, 20, 'moolatrikona'], [20, 30, 'own_sign']] },
  },
  Moon: {
    exaltationSign: 'Vrishabha', debilitationSign: 'Vrischika', ownSigns: ['Karka'],
    degreeRanges: { Vrishabha: [[0, 3, 'exaltation_sign'], [3, 30, 'moolatrikona']] },
  },
  Mars: {
    exaltationSign: 'Makara', debilitationSign: 'Karka', ownSigns: ['Mesha', 'Vrischika'],
    degreeRanges: { Mesha: [[0, 12, 'moolatrikona'], [12, 30, 'own_sign']] },
  },
  Mercury: {
    exaltationSign: 'Kanya', debilitationSign: 'Meena', ownSigns: ['Mithuna', 'Kanya'],
    degreeRanges: { Kanya: [[0, 15, 'exaltation_sign'], [15, 20, 'moolatrikona'], [20, 30, 'own_sign']] },
  },
  Jupiter: {
    exaltationSign: 'Karka', debilitationSign: 'Makara', ownSigns: ['Dhanu', 'Meena'],
    degreeRanges: { Dhanu: [[0, 10, 'moolatrikona'], [10, 30, 'own_sign']] },
  },
  Venus: {
    exaltationSign: 'Meena', debilitationSign: 'Kanya', ownSigns: ['Vrishabha', 'Tula'],
    degreeRanges: { Tula: [[0, 15, 'moolatrikona'], [15, 30, 'own_sign']] },
  },
  Saturn: {
    exaltationSign: 'Tula', debilitationSign: 'Mesha', ownSigns: ['Makara', 'Kumbha'],
    degreeRanges: { Kumbha: [[0, 20, 'moolatrikona'], [20, 30, 'own_sign']] },
  },
});

export const PARASHARI_DIGNITY_CATEGORY_LABELS = Object.freeze({
  exaltation_sign: ['Exaltation sign / range', 'उच्च राशि / क्षेत्र'],
  debilitation_sign: ['Debilitation sign', 'नीच राशि'],
  moolatrikona: ['Moolatrikona', 'मूलत्रिकोण'],
  own_sign: ['Own sign', 'स्वराशि'],
  unclassified_sign: ['No category in this limited table', 'यस सीमित तालिकामा वर्गीकृत छैन'],
  degree_required: ['Degree unavailable for this category', 'यस वर्गका लागि अंश उपलब्ध छैन'],
});

const DIGNITY_PLANETS = Object.freeze(['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn']);
const DIGNITY_CATEGORIES = new Set(Object.keys(PARASHARI_DIGNITY_CATEGORY_LABELS));

export const validateParashariDignityFacts = (source) => {
  if (!Array.isArray(source) || source.length !== DIGNITY_PLANETS.length) return null;
  const byPlanet = new Map();
  for (const item of source) {
    if (!item || !DIGNITY_PLANETS.includes(item.name) || !DIGNITY_CATEGORIES.has(item.category) || byPlanet.has(item.name)) return null;
    byPlanet.set(item.name, item.category);
  }
  if (DIGNITY_PLANETS.some((planet) => !byPlanet.has(planet))) return null;
  return DIGNITY_PLANETS.map((name) => ({ name, category: byPlanet.get(name) }));
};

export const buildParashariDignityFacts = (source) => {
  if (!Array.isArray(source)) return null;
  const byPlanet = new Map();
  for (const position of source) {
    if (!DIGNITY_PLANETS.includes(position?.name)) continue;
    if (byPlanet.has(position.name)) return null;
    const category = classifyParashariSignDignity(position);
    if (!category || category === 'not_in_seven_graha_scheme') return null;
    byPlanet.set(position.name, { name: position.name, category });
  }
  if (DIGNITY_PLANETS.some((planet) => !byPlanet.has(planet))) return null;
  return validateParashariDignityFacts(DIGNITY_PLANETS.map((planet) => byPlanet.get(planet)));
};

const LONGITUDE_DEGREE_TOLERANCE = 0.001;

export const classifyParashariSignDignity = ({ name, sign, degreeInSign, longitude } = {}) => {
  if (!RASHI_NAMES.includes(sign)) return null;

  let degree = null;
  if (longitude !== undefined && longitude !== null) {
    if (!Number.isFinite(longitude) || longitude < 0 || longitude >= 360) return null;
    const signIndex = Math.floor(longitude / 30);
    if (RASHI_NAMES[signIndex] !== sign) return null;
    degree = longitude - signIndex * 30;
    if (degreeInSign !== undefined && degreeInSign !== null) {
      if (!Number.isFinite(degreeInSign) || degreeInSign < 0 || degreeInSign > 30
        || Math.abs(degree - degreeInSign) > LONGITUDE_DEGREE_TOLERANCE) return null;
    }
  } else if (degreeInSign !== undefined && degreeInSign !== null) {
    if (!Number.isFinite(degreeInSign) || degreeInSign < 0 || degreeInSign >= 30) return null;
    degree = degreeInSign;
  }

  if (name === 'Rahu' || name === 'Ketu') return 'not_in_seven_graha_scheme';
  const rule = RULES[name];
  if (!rule) return null;

  const ranges = rule.degreeRanges?.[sign];
  if (ranges) {
    if (degree === null) return 'degree_required';
    const match = ranges.find(([start, end]) => degree >= start && degree < end);
    return match?.[2] || null;
  }
  if (sign === rule.exaltationSign) return 'exaltation_sign';
  if (sign === rule.debilitationSign) return 'debilitation_sign';
  if (rule.ownSigns.includes(sign)) return 'own_sign';
  return 'unclassified_sign';
};
