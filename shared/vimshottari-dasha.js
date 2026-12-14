export const VIMSHOTTARI_ORDER = Object.freeze([
  'Ketu', 'Venus', 'Sun', 'Moon', 'Mars', 'Rahu', 'Jupiter', 'Saturn', 'Mercury',
]);

export const VIMSHOTTARI_NAKSHATRA_NAMES = Object.freeze([
  'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha',
  'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha',
  'Jyeshtha', 'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishtha', 'Shatabhisha',
  'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati',
]);

export const VIMSHOTTARI_YEARS = Object.freeze({
  Ketu: 7, Venus: 20, Sun: 6, Moon: 10, Mars: 7, Rahu: 18, Jupiter: 16, Saturn: 19, Mercury: 17,
});

export const VIMSHOTTARI_CYCLE_YEARS = 120;

const roundToFourPlaces = (value) => Number(value.toFixed(4));

// Pure arithmetic only: the caller supplies a Nakshatra index and elapsed fraction.
export const calculateVimshottariBirthFacts = (nakshatraIndex, nakshatraElapsedFraction) => {
  if (!Number.isInteger(nakshatraIndex) || nakshatraIndex < 0 || nakshatraIndex > 26) {
    throw new RangeError('Nakshatra index must be an integer from 0 to 26.');
  }
  if (!Number.isFinite(nakshatraElapsedFraction) || nakshatraElapsedFraction < 0 || nakshatraElapsedFraction >= 1) {
    throw new RangeError('Elapsed Nakshatra fraction must be at least 0 and less than 1.');
  }

  const startingIndex = nakshatraIndex % VIMSHOTTARI_ORDER.length;
  const birthMahadashaLord = VIMSHOTTARI_ORDER[startingIndex];
  const birthMahadashaYears = VIMSHOTTARI_YEARS[birthMahadashaLord];
  const mahadashaSequence = Array.from({ length: VIMSHOTTARI_ORDER.length }, (_, offset) => {
    const lord = VIMSHOTTARI_ORDER[(startingIndex + offset) % VIMSHOTTARI_ORDER.length];
    return { lord, years: VIMSHOTTARI_YEARS[lord] };
  });

  return {
    cycleYears: VIMSHOTTARI_CYCLE_YEARS,
    nakshatraIndex,
    nakshatraElapsedFraction,
    birthMahadashaLord,
    birthMahadashaYears,
    birthMahadashaElapsedYears: birthMahadashaYears * nakshatraElapsedFraction,
    birthMahadashaBalanceYears: roundToFourPlaces(birthMahadashaYears * (1 - nakshatraElapsedFraction)),
    mahadashaSequence,
  };
};

export const buildVimshottariAntardashas = (mahadashaLord) => {
  const startingIndex = VIMSHOTTARI_ORDER.indexOf(mahadashaLord);
  if (startingIndex < 0) throw new RangeError('Choose one of the nine Vimshottari Mahadasha lords.');
  const mahadashaYears = VIMSHOTTARI_YEARS[mahadashaLord];

  return Array.from({ length: VIMSHOTTARI_ORDER.length }, (_, offset) => {
    const lord = VIMSHOTTARI_ORDER[(startingIndex + offset) % VIMSHOTTARI_ORDER.length];
    const lordYears = VIMSHOTTARI_YEARS[lord];
    return {
      lord,
      lordYears,
      durationYears: mahadashaYears * lordYears / VIMSHOTTARI_CYCLE_YEARS,
    };
  });
};
