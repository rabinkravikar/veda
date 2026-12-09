const CHALDEAN_VEDIC_MAP = Object.freeze({
  A: 1, I: 1, J: 1, Q: 1, Y: 1,
  B: 2, K: 2, R: 2,
  C: 3, G: 3, L: 3, S: 3,
  D: 4, M: 4, T: 4,
  E: 5, H: 5, N: 5, X: 5,
  U: 6, V: 6, W: 6,
  O: 7, Z: 7,
  F: 8, P: 8,
});

const PYTHAGOREAN_MAP = Object.freeze(Object.fromEntries(
  'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((letter, index) => [letter, (index % 9) + 1])
));
const MASTER_NUMBERS = new Set([11, 22, 33]);
const VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);

const resolveMethod = (requestedMethodId = 'site_default', config = {}) => {
  if (!['site_default', 'fixed_chaldean_v1', 'pythagorean_v1'].includes(requestedMethodId)) {
    throw new TypeError('Choose one of the supported numerology methods.');
  }
  const methodId = requestedMethodId === 'site_default'
    ? config?.conventionId === 'admin_custom_v1' ? 'admin_custom_v1' : 'fixed_chaldean_v1'
    : requestedMethodId;
  if (methodId === 'admin_custom_v1' && (!config?.letterValues || Object.keys(config.letterValues).length !== 26)) {
    throw new TypeError('The administrator-configured letter map is unavailable.');
  }
  const label = methodId === 'pythagorean_v1'
    ? 'Pythagorean-style repeating 1–9 Latin letter map; Gregorian digit-sum dates; app-defined preservation of 11, 22, and 33'
    : methodId === 'admin_custom_v1'
      ? `Admin-configured alternative: ${config.conventionLabel} (non-canonical)`
      : 'Fixed app-selected Chaldean-style Latin letter map; Gregorian digit-sum dates; all results reduce to 1–9';
  return {
    methodId,
    requestedMethodId,
    label,
    preserveMasterNumbers: methodId === 'pythagorean_v1',
    letterValues: methodId === 'pythagorean_v1'
      ? PYTHAGOREAN_MAP
      : methodId === 'admin_custom_v1' ? config.letterValues : CHALDEAN_VEDIC_MAP,
  };
};

const GRAHA_PROFILES = Object.freeze({
  1: {
    graha: 'Surya (Sun)', sanskritTitle: 'सूर्य अङ्क', element: 'Agni (Fire)',
    deity: 'Surya Narayana', mantra: 'ॐ घृणिः सूर्याय नमः',
    qualities: 'Initiative, self-direction, clarity, and responsibility are symbolic themes associated with this number.',
    sadhanaAdvice: 'Optional reflection: notice where clear intention and steady responsibility are useful in daily life.',
    careerReflection: 'Reflect on work that gives room for initiative, accountable leadership, and clearly defined goals.',
    financialReflection: 'Reflect on how confidence and long-term planning influence your financial choices; this number does not predict income or returns.',
  },
  2: {
    graha: 'Chandra (Moon)', sanskritTitle: 'चन्द्र अङ्क', element: 'Jala (Water)',
    deity: 'Chandra / Soma', mantra: 'ॐ सों सोमाय नमः',
    qualities: 'Cooperation, receptivity, care, and sensitivity are symbolic themes associated with this number.',
    sadhanaAdvice: 'Optional reflection: observe how listening, patience, and healthy boundaries support your relationships.',
    careerReflection: 'Reflect on work that values collaboration, attentive communication, and thoughtful support of others.',
    financialReflection: 'Reflect on whether emotion or a wish to please others affects spending and saving; this number is not financial advice.',
  },
  3: {
    graha: 'Brihaspati / Guru (Jupiter)', sanskritTitle: 'बृहस्पति अङ्क', element: 'Akasha (Ether)',
    deity: 'Brihaspati / Guru', mantra: 'ॐ ग्रां ग्रीं ग्रौं सः गुरवे नमः',
    qualities: 'Learning, counsel, generosity, and growth are symbolic themes associated with this number.',
    sadhanaAdvice: 'Optional reflection: make space for study, gratitude, and guidance from trusted teachers.',
    careerReflection: 'Reflect on work involving teaching, research, advising, or the responsible sharing of knowledge.',
    financialReflection: 'Reflect on how optimism balances with careful review of risks and evidence; no number predicts financial outcomes.',
  },
  4: {
    graha: 'Rahu (North Lunar Node)', sanskritTitle: 'राहु अङ्क', element: 'Vayu (Air)',
    deity: 'Rahu / Durga tradition', mantra: 'ॐ दुं दुर्गायै नमः',
    qualities: 'Unconventional thinking, persistence, structure, and change are symbolic themes associated with this number.',
    sadhanaAdvice: 'Optional reflection: use steady routines to give creative or unfamiliar ideas a practical test.',
    careerReflection: 'Reflect on roles involving systems improvement, technology, investigation, or solving unfamiliar problems.',
    financialReflection: 'Reflect on your tolerance for uncertainty and verify claims before taking financial risks; this is not a forecast.',
  },
  5: {
    graha: 'Budha (Mercury)', sanskritTitle: 'बुध अङ्क', element: 'Prithvi (Earth)',
    deity: 'Budha / Vishnu tradition', mantra: 'ॐ बुं बुधाय नमः',
    qualities: 'Communication, analysis, adaptability, and exchange are symbolic themes associated with this number.',
    sadhanaAdvice: 'Optional reflection: practice clear speech, careful listening, and deliberate pauses before important decisions.',
    careerReflection: 'Reflect on work that involves communication, analysis, trade, learning, or adapting to changing tasks.',
    financialReflection: 'Reflect on whether frequent changes or quick decisions affect your budget; the number does not predict wealth.',
  },
  6: {
    graha: 'Shukra (Venus)', sanskritTitle: 'शुक्र अङ्क', element: 'Jala (Water)',
    deity: 'Shukra / Lakshmi tradition', mantra: 'ॐ शुं शुक्राय नमः',
    qualities: 'Harmony, beauty, care, and appreciation of the arts are symbolic themes associated with this number.',
    sadhanaAdvice: 'Optional reflection: balance care for others with sustainable limits and practical commitments.',
    careerReflection: 'Reflect on work involving design, hospitality, care, the arts, or building harmonious environments.',
    financialReflection: 'Reflect on how comfort, beauty, or generosity shape spending; this is a prompt, not financial advice.',
  },
  7: {
    graha: 'Ketu (South Lunar Node)', sanskritTitle: 'केतु अङ्क', element: 'Agni-Akasha',
    deity: 'Ketu / Ganapati tradition', mantra: 'ॐ कें केतवे नमः',
    qualities: 'Contemplation, inquiry, independence, and inward study are symbolic themes associated with this number.',
    sadhanaAdvice: 'Optional reflection: set aside quiet time for study and distinguish careful observation from assumption.',
    careerReflection: 'Reflect on work that allows investigation, focused study, craftsmanship, or independent problem-solving.',
    financialReflection: 'Reflect on whether you have enough information before acting; no numerology result replaces due diligence.',
  },
  8: {
    graha: 'Shani (Saturn)', sanskritTitle: 'शनैश्चर अङ्क', element: 'Vayu (Air)',
    deity: 'Shani / Hanuman tradition', mantra: 'ॐ शं शनैश्चराय नमः',
    qualities: 'Patience, discipline, service, and sustained effort are symbolic themes associated with this number.',
    sadhanaAdvice: 'Optional reflection: choose a steady practice and notice how consistency shapes its results over time.',
    careerReflection: 'Reflect on work involving long-term responsibility, operations, careful stewardship, or service.',
    financialReflection: 'Reflect on long-term planning and realistic commitments; this number does not predict gains or losses.',
  },
  9: {
    graha: 'Mangala (Mars)', sanskritTitle: 'मङ्गल अङ्क', element: 'Agni (Fire)',
    deity: 'Mangala / Skanda tradition', mantra: 'ॐ क्रां क्रीं क्रौं सः भौमाय नमः',
    qualities: 'Courage, energy, action, and protection are symbolic themes associated with this number.',
    sadhanaAdvice: 'Optional reflection: channel energy into constructive action and pause before responding under pressure.',
    careerReflection: 'Reflect on work involving initiative, execution, advocacy, or responding to urgent challenges.',
    financialReflection: 'Reflect on whether urgency or confidence leads to avoidable risk; this is not investment guidance.',
  },
});

export const NUMEROLOGY_CONVENTION = Object.freeze({
  title: 'Selected app-documented Latin-letter mapping with Gregorian birth-number sums',
  mulank: 'Use the Gregorian day of birth and reduce its digits under the selected method; the Pythagorean-style option preserves 11, 22, and 33 under the app-defined rule.',
  bhagyank: 'Add every digit in the Gregorian YYYY-MM-DD birth date, then reduce under the selected method; this is also labeled Destiny / Life Path for discoverability.',
  namank: 'Use the selected A–Z letter map. Accented Latin letters are normalized; spaces, punctuation, and digits are ignored. Mixed-script letters are rejected, and non-Latin scripts are not transliterated automatically.',
  nameComponents: 'Expression / Name number sums all normalized Latin letters. Soul Urge sums A, E, I, O, U; Y is treated as a consonant. Personality sums the remaining consonants. A component with no applicable letters is unavailable, not zero.',
  masterNumbers: 'The Pythagorean-style option preserves 11, 22, or 33 when the final digit-sum reduction reaches one of them. This is an explicitly app-defined convention; the fixed Chaldean-style and admin custom maps reduce all results to 1–9.',
  grahaAnka: 'The app maps 1 Surya, 2 Chandra, 3 Brihaspati, 4 Rahu, 5 Budha, 6 Shukra, 7 Ketu, 8 Shani, and 9 Mangala. This contemporary mapping is not asserted as a single universal or scripturally canonical Vedic standard; associations differ among traditions.',
  compatibility: 'The 0–100 number-alignment indicator gives 50 points for matching Mulank and 50 for matching Bhagyank. It is a transparent arithmetic comparison, not a relationship prediction.',
  advancedNameSuggestions: 'For an exploratory spelling exercise only, the report tests one-letter A–Z substitutions against the chosen target of matching Namank to Bhagyank. It does not assess language, pronunciation, culture, legal identity, or tradition and is not a recommendation to change a name.',
  interpretation: 'Numerological readings are symbolic reflection prompts, not verified facts, scientific predictions, financial advice, or substitutes for professional guidance. Mantra and deity associations vary by lineage; follow a qualified teacher where initiation or practice guidance is relevant.',
  letterValues: CHALDEAN_VEDIC_MAP,
});

export const getDefaultNumerologyConfig = () => JSON.parse(JSON.stringify({
  configKey: 'default',
  isVisible: true,
  advancedVisible: true,
  displayPrice: null,
  currency: 'AED',
  conventionId: 'fixed_chaldean_v1',
  conventionLabel: 'Fixed app-selected Chaldean-style Latin letter table',
  letterValues: CHALDEAN_VEDIC_MAP,
  numberContent: Object.fromEntries(Object.entries(GRAHA_PROFILES).map(([number, profile]) => [number, {
    qualities: profile.qualities,
    sadhanaAdvice: profile.sadhanaAdvice,
    careerReflection: profile.careerReflection,
    financialReflection: profile.financialReflection,
  }])),
}));

export const normalizeLatinName = (name = '') => {
  const original = String(name ?? '');
  const source = original.normalize('NFKD').replace(/\p{M}/gu, '').toUpperCase();
  const unsupportedLetters = [...source].filter((character) => /\p{L}/u.test(character) && !/^[A-Z]$/.test(character));
  if (unsupportedLetters.length) throw new TypeError('Use one consistent Latin-script spelling; mixed or non-Latin letters are not transliterated automatically.');
  const normalized = source.replace(/[^A-Z]/g, '');
  if (original.trim() && !normalized) throw new TypeError('A nonempty name must include at least one Latin letter.');
  return normalized;
};

export const reduceToSingleDigit = (number) => {
  let current = Math.trunc(Number(number));
  if (!Number.isFinite(current) || current <= 0) return 0;
  while (current > 9) {
    current = String(current).split('').reduce((sum, digit) => sum + Number(digit), 0);
  }
  return current;
};

const digitsTotal = (value) => String(value).split('').reduce((sum, digit) => sum + Number(digit), 0);

const reduceForMethod = (value, method) => {
  let current = Math.trunc(Number(value));
  if (!Number.isFinite(current) || current <= 0) return 0;
  while (current > 9 && !(method.preserveMasterNumbers && MASTER_NUMBERS.has(current))) current = digitsTotal(current);
  return current;
};

const reductionTrace = (value, method) => {
  let current = Math.trunc(Number(value));
  const trace = [current];
  while (current > 9 && !(method.preserveMasterNumbers && MASTER_NUMBERS.has(current))) {
    current = digitsTotal(current);
    trace.push(current);
  }
  return trace.join(' → ');
};

const numberDetails = (number, label, calculation, method, numberContent = {}) => {
  const isMasterNumber = method.preserveMasterNumbers && MASTER_NUMBERS.has(number);
  const profile = GRAHA_PROFILES[number] || (isMasterNumber ? {
    graha: null,
    sanskritTitle: `Master number ${number}`,
    element: 'No Graha or element mapping configured',
    deity: null,
    mantra: null,
    qualities: `${number} is preserved under the selected app-defined rule; no Graha interpretation for master numbers is configured in this build.`,
    sadhanaAdvice: 'No method-specific practice interpretation is configured for this preserved master number.',
    careerReflection: 'No career interpretation is configured for this preserved master number.',
    financialReflection: 'No financial interpretation is configured for this preserved master number.',
  } : {});
  return {
    number,
    reducedNumber: reduceToSingleDigit(number),
    isMasterNumber,
    label,
    calculation,
    ...profile,
    ...numberContent,
  };
};

const isValidGregorianBirthDate = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  if (year < 1 || month < 1 || month > 12) return false;
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (day < 1 || day > daysInMonth[month - 1]) return false;
  return value <= new Date().toISOString().slice(0, 10);
};

const birthNumbers = (dateOfBirth, method) => {
  const [year, month, day] = dateOfBirth.split('-');
  const dayValue = Number(day);
  const birthDigitsTotal = digitsTotal(`${year}${month}${day}`);
  return {
    mulank: reduceForMethod(dayValue, method),
    bhagyank: reduceForMethod(birthDigitsTotal, method),
    mulankCalculation: reductionTrace(dayValue, method),
    bhagyankCalculation: `${year}-${month}-${day} → ${reductionTrace(birthDigitsTotal, method)}`,
    mulankTotal: dayValue,
    bhagyankTotal: birthDigitsTotal,
  };
};

const aggregateLetters = (items, method) => {
  if (!items.length) return null;
  const compoundNumber = items.reduce((sum, item) => sum + item.value, 0);
  const number = reduceForMethod(compoundNumber, method);
  return {
    number,
    reducedNumber: reduceToSingleDigit(compoundNumber),
    isMasterNumber: method.preserveMasterNumbers && MASTER_NUMBERS.has(number),
    compoundNumber,
    letterBreakdown: items,
    calculation: `${items.map((item) => `${item.letter}(${item.value})`).join(' + ')} = ${reductionTrace(compoundNumber, method)}`,
  };
};

const nameNumber = (fullName, method) => {
  const normalizedName = normalizeLatinName(fullName);
  if (!normalizedName) return null;
  const letterBreakdown = [...normalizedName].map((letter) => ({ letter, value: method.letterValues[letter] }));
  const expression = aggregateLetters(letterBreakdown, method);
  const vowels = letterBreakdown.filter((item) => VOWELS.has(item.letter));
  const consonants = letterBreakdown.filter((item) => !VOWELS.has(item.letter));
  return {
    ...expression,
    normalizedName,
    soulUrge: aggregateLetters(vowels, method),
    personality: aggregateLetters(consonants, method),
    vowelRule: 'A, E, I, O, U are vowels; Y is treated as a consonant in this app convention.',
  };
};

const compatibilityFor = (primaryDate, comparisonDate, method) => {
  const primary = birthNumbers(primaryDate, method);
  const comparison = birthNumbers(comparisonDate, method);
  const mulankMatch = primary.mulank === comparison.mulank;
  const bhagyankMatch = primary.bhagyank === comparison.bhagyank;
  const score = (mulankMatch ? 50 : 0) + (bhagyankMatch ? 50 : 0);
  return {
    score,
    label: 'Numerical alignment (not a relationship prediction)',
    components: {
      mulank: { first: primary.mulank, second: comparison.mulank, matches: mulankMatch, points: mulankMatch ? 50 : 0 },
      bhagyank: { first: primary.bhagyank, second: comparison.bhagyank, matches: bhagyankMatch, points: bhagyankMatch ? 50 : 0 },
    },
    explanation: `${mulankMatch ? 'Mulank matches' : 'Mulank differs'} and ${bhagyankMatch ? 'Bhagyank matches' : 'Bhagyank differs'} under the stated convention. The score is only the sum of those two matches.`,
  };
};

export const calculateVedicNumerology = ({ fullName = '', dateOfBirth, comparisonDateOfBirth = '', methodId = 'site_default' }, config = getDefaultNumerologyConfig()) => {
  if (!isValidGregorianBirthDate(dateOfBirth)) throw new TypeError('A real Gregorian date of birth on or before today is required.');
  if (comparisonDateOfBirth && !isValidGregorianBirthDate(comparisonDateOfBirth)) {
    throw new TypeError('A real Gregorian comparison date of birth on or before today is required.');
  }
  const method = resolveMethod(methodId, config);
  const letterValues = method.letterValues;
  const numberContent = config?.numberContent || {};
  const profileLabelFor = (number) => GRAHA_PROFILES[number]?.graha || (
    method.preserveMasterNumbers && MASTER_NUMBERS.has(number)
      ? 'preserved master number; no Graha mapping configured'
      : 'no Graha mapping configured'
  );
  const values = birthNumbers(dateOfBirth, method);
  const name = nameNumber(fullName, method);
  const mulank = numberDetails(values.mulank, 'Mulank (birth-day number)', values.mulankCalculation, method, numberContent[values.mulank]);
  const bhagyank = numberDetails(values.bhagyank, 'Bhagyank (Destiny / Life Path number)', values.bhagyankCalculation, method, numberContent[values.bhagyank]);
  const namank = name
    ? numberDetails(name.number, 'Expression / Name number (Namank)', name.calculation, method, numberContent[name.number])
    : null;
  const conventionId = method.methodId;
  const conventionLabel = method.label;
  const conventions = {
    ...NUMEROLOGY_CONVENTION,
    title: conventionLabel,
    conventionId,
    requestedMethodId: method.requestedMethodId,
    namank: conventionId === 'admin_custom_v1'
      ? `Admin-configured custom Latin letter map: ${config.conventionLabel} (non-canonical); every A–Z value is shown below.`
      : NUMEROLOGY_CONVENTION.namank,
    letterValues,
  };

  return {
    fullName: String(fullName || '').trim(),
    dateOfBirth,
    methodId: method.methodId,
    methodLabel: method.label,
    mulank,
    bhagyank,
    namank: namank ? {
      ...namank,
      compoundNumber: name.compoundNumber,
      letterBreakdown: name.letterBreakdown,
      soulUrge: name.soulUrge ? numberDetails(name.soulUrge.number, 'Soul Urge (vowel total)', name.soulUrge.calculation, method, numberContent[name.soulUrge.number]) : null,
      personality: name.personality ? numberDetails(name.personality.number, 'Personality (consonant total)', name.personality.calculation, method, numberContent[name.personality.number]) : null,
      soulUrgeDetails: name.soulUrge,
      personalityDetails: name.personality,
      vowelRule: name.vowelRule,
    } : null,
    grahaAnka: Object.fromEntries(Object.entries(GRAHA_PROFILES).map(([number, profile]) => [number, profile.graha])),
    harmonySummary: values.mulank === values.bhagyank
      ? `Both birth numbers resolve to ${values.mulank} (${profileLabelFor(values.mulank)}) under this convention.`
      : `The birth-day number is ${values.mulank} (${profileLabelFor(values.mulank)}) and the full-date number is ${values.bhagyank} (${profileLabelFor(values.bhagyank)}); this is a symbolic comparison, not a prediction.`,
    compatibility: comparisonDateOfBirth ? compatibilityFor(dateOfBirth, comparisonDateOfBirth, method) : null,
    conventions,
    featureAccess: {
      basicCalculations: 'free',
      basicInterpretations: 'free',
      compatibility: 'free',
      advancedAnalysis: 'active premium entitlement required',
      advancedReportIncluded: false,
    },
  };
};

const nameCorrectionSuggestions = (report) => {
  const name = report.namank;
  if (!name) return { available: false, reason: 'Enter a Latin-script name to generate an exploratory spelling exercise.', targetNumber: report.bhagyank.number, candidates: [] };
  const letterValues = report.conventions?.letterValues || CHALDEAN_VEDIC_MAP;
  const method = { preserveMasterNumbers: report.methodId === 'pythagorean_v1' };
  const targetNumber = report.bhagyank.number;
  if (name.number === targetNumber) return { available: true, targetNumber, alreadyMatches: true, candidates: [] };

  const candidates = [];
  const letters = [...name.letterBreakdown.map((item) => item.letter)];
  for (let index = 0; index < letters.length; index += 1) {
    const currentLetter = letters[index];
    for (const [replacement, replacementValue] of Object.entries(letterValues)) {
      if (replacement === currentLetter) continue;
      const compoundNumber = name.compoundNumber - letterValues[currentLetter] + replacementValue;
      const resultNumber = reduceForMethod(compoundNumber, method);
      if (resultNumber !== targetNumber) continue;
      const variantLetters = [...letters];
      variantLetters[index] = replacement;
      candidates.push({
        variant: variantLetters.join(''),
        number: resultNumber,
        compoundNumber,
        changedLetter: { position: index + 1, from: currentLetter, to: replacement },
        numericChange: Math.abs(replacementValue - letterValues[currentLetter]),
      });
    }
  }
  candidates.sort((a, b) => a.numericChange - b.numericChange || a.variant.localeCompare(b.variant));
  return {
    available: true,
    targetNumber,
    targetRule: 'For this exploratory exercise only, target Namank equals Bhagyank.',
    alreadyMatches: false,
    candidates: candidates.slice(0, 5).map(({ numericChange: _numericChange, ...candidate }) => candidate),
    caution: 'Variants are generated from the normalized Latin letters only. They are not screened for pronunciation, meaning, cultural suitability, legal use, or any tradition’s approval.',
  };
};

export const createAdvancedNumerologyReport = (report) => ({
  detailedNumberAnalysis: [
    report.mulank,
    report.bhagyank,
    ...(report.namank ? [report.namank, report.namank.soulUrge, report.namank.personality].filter(Boolean) : []),
  ].map((item) => ({
    label: item.label,
    number: item.number,
    graha: item.graha,
    interpretation: item.qualities,
    reflection: item.sadhanaAdvice,
  })),
  nameAnalysis: report.namank ? {
    number: report.namank.number,
    graha: report.namank.graha,
    compoundNumber: report.namank.compoundNumber,
    letterBreakdown: report.namank.letterBreakdown,
    soulUrge: report.namank.soulUrge,
    personality: report.namank.personality,
    vowelRule: report.namank.vowelRule,
    relationshipToBhagyank: report.namank.number === report.bhagyank.number
      ? 'The name number and Bhagyank reduce to the same number under this convention.'
      : 'The name number and Bhagyank reduce to different numbers under this convention.',
  } : null,
  nameCorrectionSuggestions: nameCorrectionSuggestions(report),
  careerAndFinancialReflection: {
    career: { basedOn: `Bhagyank ${report.bhagyank.number}`, text: report.bhagyank.careerReflection },
    finance: { basedOn: `Bhagyank ${report.bhagyank.number}`, text: report.bhagyank.financialReflection },
    disclaimer: 'These are symbolic reflection prompts only—not career, investment, tax, or financial advice, and not predictions.',
  },
  conventions: report.conventions,
});
