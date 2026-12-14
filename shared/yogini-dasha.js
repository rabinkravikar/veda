export const YOGINI_DASHA_RULE_VERSION = 'manasagari-yogini-v1';
export const YOGINI_DASHA_ORDER = Object.freeze([
  'Mangala', 'Pingala', 'Dhanya', 'Bhramari', 'Bhadrika', 'Ulka', 'Siddha', 'Sankata',
]);
export const YOGINI_DASHA_YEARS = Object.freeze({
  Mangala: 1, Pingala: 2, Dhanya: 3, Bhramari: 4,
  Bhadrika: 5, Ulka: 6, Siddha: 7, Sankata: 8,
});
export const YOGINI_NAKSHATRA_NAMES = Object.freeze([
  'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha',
  'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha',
  'Jyeshtha', 'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishtha', 'Shatabhisha',
  'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati',
]);
export const YOGINI_DASHA_CYCLE_YEARS = 36;

const round = (value) => Number(value.toFixed(10));
const close = (left, right) => Number.isFinite(left) && Math.abs(left - right) <= 1e-7;

export const buildYoginiAntardashas = (mahadashaLord) => {
  const startIndex = YOGINI_DASHA_ORDER.indexOf(mahadashaLord);
  if (startIndex < 0) throw new RangeError('Choose one of the eight Yogini Mahadasha lords.');
  const mahadashaYears = YOGINI_DASHA_YEARS[mahadashaLord];
  return Array.from({ length: YOGINI_DASHA_ORDER.length }, (_, offset) => {
    const lord = YOGINI_DASHA_ORDER[(startIndex + offset) % YOGINI_DASHA_ORDER.length];
    const lordYears = YOGINI_DASHA_YEARS[lord];
    return {
      lord,
      lordYears,
      durationYears: round(mahadashaYears * lordYears / YOGINI_DASHA_CYCLE_YEARS),
    };
  });
};

export const calculateYoginiDashaFacts = (birthNakshatraNumber, nakshatraElapsedFraction) => {
  if (!Number.isInteger(birthNakshatraNumber) || birthNakshatraNumber < 1 || birthNakshatraNumber > 27) {
    throw new RangeError('Birth Nakshatra number must be an integer from 1 to 27.');
  }
  if (!Number.isFinite(nakshatraElapsedFraction) || nakshatraElapsedFraction < 0 || nakshatraElapsedFraction >= 1) {
    throw new RangeError('Elapsed birth-Nakshatra fraction must be at least 0 and less than 1.');
  }

  const normalizedElapsedFraction = Math.min(round(nakshatraElapsedFraction), 0.9999999999);
  // Manasagari's rule adds 3 to the 1-based Nakshatra number; remainder 0 selects the eighth Yogini.
  const startingIndex = (birthNakshatraNumber + 2) % YOGINI_DASHA_ORDER.length;
  const birthMahadashaLord = YOGINI_DASHA_ORDER[startingIndex];
  const birthMahadashaYears = YOGINI_DASHA_YEARS[birthMahadashaLord];
  const mahadashaSequence = Array.from({ length: YOGINI_DASHA_ORDER.length }, (_, offset) => {
    const lord = YOGINI_DASHA_ORDER[(startingIndex + offset) % YOGINI_DASHA_ORDER.length];
    return { lord, years: YOGINI_DASHA_YEARS[lord] };
  });

  return {
    ruleVersion: YOGINI_DASHA_RULE_VERSION,
    cycleYears: YOGINI_DASHA_CYCLE_YEARS,
    birthNakshatraNumber,
    birthNakshatraName: YOGINI_NAKSHATRA_NAMES[birthNakshatraNumber - 1],
    nakshatraElapsedFraction: normalizedElapsedFraction,
    birthMahadashaLord,
    birthMahadashaYears,
    birthMahadashaElapsedYears: round(birthMahadashaYears * normalizedElapsedFraction),
    birthMahadashaBalanceYears: round(birthMahadashaYears * (1 - normalizedElapsedFraction)),
    mahadashaSequence,
    birthMahadashaAntardashas: buildYoginiAntardashas(birthMahadashaLord),
    antardashaFormula: 'major_period_years × subperiod_lord_years ÷ 36',
    calculationConvention: 'Manasagari Yogini rules, 1983 printed edition pp. 407–409; BPHS Chapter 46 start/balance method. Birth Moon longitude inherits the local approximate astronomy engine.',
  };
};

export const validateYoginiDashaFacts = (source) => {
  if (!source || source.ruleVersion !== YOGINI_DASHA_RULE_VERSION) return null;
  let expected;
  try {
    expected = calculateYoginiDashaFacts(source.birthNakshatraNumber, source.nakshatraElapsedFraction);
  } catch {
    return null;
  }
  if (source.cycleYears !== expected.cycleYears
    || source.birthNakshatraName !== expected.birthNakshatraName
    || source.birthMahadashaLord !== expected.birthMahadashaLord
    || source.birthMahadashaYears !== expected.birthMahadashaYears
    || !close(source.birthMahadashaElapsedYears, expected.birthMahadashaElapsedYears)
    || !close(source.birthMahadashaBalanceYears, expected.birthMahadashaBalanceYears)
    || source.antardashaFormula !== expected.antardashaFormula
    || !Array.isArray(source.mahadashaSequence)
    || !Array.isArray(source.birthMahadashaAntardashas)) return null;

  const sameRows = (actual, canonical, fields) => actual.length === canonical.length
    && actual.every((row, index) => row && fields.every((field) => (
      typeof canonical[index][field] === 'number'
        ? close(row[field], canonical[index][field])
        : row[field] === canonical[index][field]
    )));
  if (!sameRows(source.mahadashaSequence, expected.mahadashaSequence, ['lord', 'years'])) return null;
  if (!sameRows(source.birthMahadashaAntardashas, expected.birthMahadashaAntardashas, ['lord', 'lordYears', 'durationYears'])) return null;
  return expected;
};
