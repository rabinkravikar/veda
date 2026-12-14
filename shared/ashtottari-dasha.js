export const ASHTOTTARI_DASHA_RULE_VERSION = 'bphs-ashtottari-numeric-v2';
export const LEGACY_ASHTOTTARI_DASHA_RULE_VERSION = 'bphs-ashtottari-numeric-v1';
export const ASHTOTTARI_ELIGIBILITY_RULE = 'bphs-ch46-v17';

export const ASHTOTTARI_DASHA_ORDER = Object.freeze([
  'Sun', 'Moon', 'Mars', 'Mercury', 'Saturn', 'Jupiter', 'Rahu', 'Venus',
]);

export const ASHTOTTARI_DASHA_YEARS = Object.freeze({
  Sun: 6, Moon: 15, Mars: 8, Mercury: 17, Saturn: 10, Jupiter: 19, Rahu: 12, Venus: 21,
});

const DASHA_NAKSHATRA_COUNTS = Object.freeze({
  Sun: 4, Moon: 3, Mars: 4, Mercury: 3, Saturn: 4, Jupiter: 3, Rahu: 4, Venus: 3,
});
const NAKSHATRA_SPAN = 360 / 27;
const STANDARD_NAKSHATRAS = Object.freeze([
  'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha',
  'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha',
  'Jyeshtha', 'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishtha', 'Shatabhisha',
  'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati',
]);
const ASHTOTTARI_SEQUENCE = Object.freeze([
  ['Ardra', 'Sun'], ['Punarvasu', 'Sun'], ['Pushya', 'Sun'], ['Ashlesha', 'Sun'],
  ['Magha', 'Moon'], ['Purva Phalguni', 'Moon'], ['Uttara Phalguni', 'Moon'],
  ['Hasta', 'Mars'], ['Chitra', 'Mars'], ['Swati', 'Mars'], ['Vishakha', 'Mars'],
  ['Anuradha', 'Mercury'], ['Jyeshtha', 'Mercury'], ['Mula', 'Mercury'],
  ['Purva Ashadha', 'Saturn'], ['Uttara Ashadha', 'Saturn'], ['Abhijit', 'Saturn'], ['Shravana', 'Saturn'],
  ['Dhanishtha', 'Jupiter'], ['Shatabhisha', 'Jupiter'], ['Purva Bhadrapada', 'Jupiter'],
  ['Uttara Bhadrapada', 'Rahu'], ['Revati', 'Rahu'], ['Ashwini', 'Rahu'], ['Bharani', 'Rahu'],
  ['Krittika', 'Venus'], ['Rohini', 'Venus'], ['Mrigashira', 'Venus'],
].map(([name, lord]) => Object.freeze({ name, lord })));
const LORD_BY_NAKSHATRA = new Map(ASHTOTTARI_SEQUENCE.map(({ name, lord }) => [name, lord]));
const ELIGIBLE_RELATIVE_HOUSES = new Set([1, 4, 5, 7, 9, 10]);
const round = (value) => Number(value.toFixed(9));
const closeTo = (left, right) => Number.isFinite(left) && Math.abs(left - right) <= 1e-8;
const rotateOrder = (lord) => {
  const index = ASHTOTTARI_DASHA_ORDER.indexOf(lord);
  return [...ASHTOTTARI_DASHA_ORDER.slice(index), ...ASHTOTTARI_DASHA_ORDER.slice(0, index)];
};

const getNakshatraSegment = (longitude) => {
  const normalized = longitude % 360;
  const uttaraAshadhaStart = 20 * NAKSHATRA_SPAN;
  const uttaraAshadhaFirstThreePadasEnd = uttaraAshadhaStart + (3 / 4) * NAKSHATRA_SPAN;
  const shravanaStart = 21 * NAKSHATRA_SPAN;
  const shravanaEnd = 22 * NAKSHATRA_SPAN;
  const abhijitEnd = shravanaStart + NAKSHATRA_SPAN / 15;

  if (normalized >= uttaraAshadhaStart && normalized < uttaraAshadhaFirstThreePadasEnd) {
    return { name: 'Uttara Ashadha', lord: LORD_BY_NAKSHATRA.get('Uttara Ashadha'), start: uttaraAshadhaStart, end: uttaraAshadhaFirstThreePadasEnd };
  }
  if (normalized >= uttaraAshadhaFirstThreePadasEnd && normalized < abhijitEnd) {
    return { name: 'Abhijit', lord: LORD_BY_NAKSHATRA.get('Abhijit'), start: uttaraAshadhaFirstThreePadasEnd, end: abhijitEnd };
  }
  if (normalized >= shravanaStart && normalized < shravanaEnd) {
    const adjustedShravanaStart = abhijitEnd;
    if (normalized < adjustedShravanaStart) {
      return { name: 'Abhijit', lord: LORD_BY_NAKSHATRA.get('Abhijit'), start: uttaraAshadhaFirstThreePadasEnd, end: abhijitEnd };
    }
    return { name: 'Shravana', lord: LORD_BY_NAKSHATRA.get('Shravana'), start: adjustedShravanaStart, end: shravanaEnd };
  }

  const index = Math.min(STANDARD_NAKSHATRAS.length - 1, Math.floor(normalized / NAKSHATRA_SPAN));
  const name = STANDARD_NAKSHATRAS[index];
  return {
    name,
    lord: LORD_BY_NAKSHATRA.get(name),
    start: index * NAKSHATRA_SPAN,
    end: (index + 1) * NAKSHATRA_SPAN,
  };
};

const buildAvailableFacts = (nakshatraName, elapsedFraction) => {
  const lord = LORD_BY_NAKSHATRA.get(nakshatraName);
  if (!lord || !Number.isFinite(elapsedFraction) || elapsedFraction < 0 || elapsedFraction >= 1) return null;
  const lordYears = ASHTOTTARI_DASHA_YEARS[lord];
  const nakshatraCount = DASHA_NAKSHATRA_COUNTS[lord];
  const nakshatraPortionYears = lordYears / nakshatraCount;
  const lordSequence = ASHTOTTARI_SEQUENCE.filter((item) => item.lord === lord);
  const birthNakshatraIndex = lordSequence.findIndex((item) => item.name === nakshatraName);
  if (birthNakshatraIndex < 0) return null;
  // BPHS Ch. 46 note 2 examples count earlier shares into elapsed years and later shares into balance.
  const elapsedYears = nakshatraPortionYears * (birthNakshatraIndex + elapsedFraction);
  const antardashaOrder = rotateOrder(lord);
  return {
    ruleVersion: ASHTOTTARI_DASHA_RULE_VERSION,
    eligibilityRule: ASHTOTTARI_ELIGIBILITY_RULE,
    status: 'available',
    birthNakshatraName: nakshatraName,
    birthNakshatraElapsedFraction: round(elapsedFraction),
    birthMahadashaLord: lord,
    birthMahadashaYears: lordYears,
    birthNakshatraPortionYears: round(nakshatraPortionYears),
    birthMahadashaElapsedYears: round(elapsedYears),
    birthMahadashaBalanceYears: round(lordYears - elapsedYears),
    cycleYears: 108,
    mahadashaSequence: antardashaOrder.map((sequenceLord) => ({ lord: sequenceLord, years: ASHTOTTARI_DASHA_YEARS[sequenceLord] })),
    birthMahadashaAntardashas: antardashaOrder.map((subperiodLord) => ({
      lord: subperiodLord,
      durationYears: round(lordYears * ASHTOTTARI_DASHA_YEARS[subperiodLord] / 108),
    })),
  };
};

const buildLegacyAvailableFacts = (nakshatraName, elapsedFraction) => {
  const facts = buildAvailableFacts(nakshatraName, elapsedFraction);
  if (!facts) return null;
  // Keep v1 snapshots readable without presenting their local-share values as a full Mahadasha balance.
  return {
    ...facts,
    ruleVersion: LEGACY_ASHTOTTARI_DASHA_RULE_VERSION,
    birthMahadashaElapsedYears: round(facts.birthNakshatraPortionYears * elapsedFraction),
    birthMahadashaBalanceYears: round(facts.birthNakshatraPortionYears * (1 - elapsedFraction)),
    legacyBalanceScope: 'birth_nakshatra_share_only',
  };
};

export const calculateAshtottariDashaFacts = ({ moonLongitude, lagnaSignIndex, lagnaLordSignIndex, rahuSignIndex } = {}) => {
  if (!Number.isFinite(moonLongitude) || moonLongitude < 0 || moonLongitude >= 360) {
    throw new RangeError('Ashtottari requires a finite sidereal Moon longitude from 0° to less than 360°.');
  }
  for (const [label, signIndex] of Object.entries({ lagnaSignIndex, lagnaLordSignIndex, rahuSignIndex })) {
    if (!Number.isInteger(signIndex) || signIndex < 0 || signIndex > 11) {
      throw new RangeError(`Ashtottari requires a valid ${label} from 0 to 11.`);
    }
  }

  const rahuRelativeHouse = ((rahuSignIndex - lagnaLordSignIndex + 12) % 12) + 1;
  if (rahuSignIndex === lagnaSignIndex || !ELIGIBLE_RELATIVE_HOUSES.has(rahuRelativeHouse)) {
    return {
      ruleVersion: ASHTOTTARI_DASHA_RULE_VERSION,
      eligibilityRule: ASHTOTTARI_ELIGIBILITY_RULE,
      status: 'not_applicable',
      reasonCode: 'bphs_46_17_condition_not_met',
    };
  }

  const segment = getNakshatraSegment(moonLongitude);
  const elapsedFraction = (moonLongitude - segment.start) / (segment.end - segment.start);
  const facts = buildAvailableFacts(segment.name, elapsedFraction);
  if (!facts) throw new RangeError('The local Ashtottari Nakshatra segment could not be resolved.');
  return facts;
};

export const validateAshtottariDashaFacts = (source) => {
  if (!source || typeof source !== 'object' || Array.isArray(source)
    || ![ASHTOTTARI_DASHA_RULE_VERSION, LEGACY_ASHTOTTARI_DASHA_RULE_VERSION].includes(source.ruleVersion)
    || source.eligibilityRule !== ASHTOTTARI_ELIGIBILITY_RULE) return null;
  if (source.status === 'not_applicable') {
    return source.reasonCode === 'bphs_46_17_condition_not_met'
      ? { ruleVersion: source.ruleVersion, eligibilityRule: ASHTOTTARI_ELIGIBILITY_RULE, status: 'not_applicable', reasonCode: 'bphs_46_17_condition_not_met' }
      : null;
  }
  if (source.status !== 'available') return null;

  const expected = source.ruleVersion === LEGACY_ASHTOTTARI_DASHA_RULE_VERSION
    ? buildLegacyAvailableFacts(source.birthNakshatraName, source.birthNakshatraElapsedFraction)
    : buildAvailableFacts(source.birthNakshatraName, source.birthNakshatraElapsedFraction);
  if (!expected
    || source.birthMahadashaLord !== expected.birthMahadashaLord
    || source.cycleYears !== 108
    || !closeTo(source.birthMahadashaYears, expected.birthMahadashaYears)
    || !closeTo(source.birthNakshatraPortionYears, expected.birthNakshatraPortionYears)
    || !closeTo(source.birthMahadashaElapsedYears, expected.birthMahadashaElapsedYears)
    || !closeTo(source.birthMahadashaBalanceYears, expected.birthMahadashaBalanceYears)
    || !Array.isArray(source.mahadashaSequence)
    || !Array.isArray(source.birthMahadashaAntardashas)
    || source.mahadashaSequence.length !== expected.mahadashaSequence.length
    || source.birthMahadashaAntardashas.length !== expected.birthMahadashaAntardashas.length) return null;

  const sequenceMatches = expected.mahadashaSequence.every((row, index) =>
    source.mahadashaSequence[index]?.lord === row.lord && closeTo(source.mahadashaSequence[index]?.years, row.years));
  const antardashasMatch = expected.birthMahadashaAntardashas.every((row, index) =>
    source.birthMahadashaAntardashas[index]?.lord === row.lord
      && closeTo(source.birthMahadashaAntardashas[index]?.durationYears, row.durationYears));
  return sequenceMatches && antardashasMatch ? expected : null;
};

export const getAshtottariNakshatraSequence = () => ASHTOTTARI_SEQUENCE.map(({ name, lord }) => ({ name, lord }));
