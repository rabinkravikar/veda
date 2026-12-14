const TOPIC_RULES = Object.freeze([
  { key: 'career', terms: ['career', 'profession', 'professional future', 'professional prospect', 'professional prospects', 'job', 'employment', 'work', 'occupation', 'vocation', 'vocational', 'career prospect', 'career prospects', 'job prospects', 'work prospects', 'promotion', 'पेशा', 'जागिर', 'रोजगारी', 'काम', 'करियर', 'बढुवा', 'पेशागत', 'पेशागत भविष्य', 'पेशागत सम्भावना'] },
  { key: 'education', terms: ['education', 'study', 'studies', 'studying', 'learning', 'school', 'college', 'exam', 'शिक्षा', 'अध्ययन', 'पढाइ', 'पढाई', 'परीक्षा'] },
  { key: 'wealth', terms: ['wealth', 'money', 'income', 'finance', 'financial', 'financial stability', 'financial security', 'financial well-being', 'financial prospects', 'economic stability', 'economic security', 'resources', 'resource', 'gains', 'gain', 'earnings', 'earning', 'धन', 'पैसा', 'आय', 'कमाइ', 'कमाई', 'आर्थिक', 'वित्तीय', 'आर्थिक स्थिरता', 'आर्थिक सुरक्षा', 'वित्तीय स्थिरता', 'वित्तीय सुरक्षा', 'स्रोत', 'लाभ'] },
  { key: 'family', terms: ['family', 'home', 'relatives', 'relative', 'household', 'parents', 'परिवार', 'घर', 'आफन्त', 'अभिभावक'] },
  { key: 'travel', terms: ['travel', 'journey', 'pilgrimage', 'foreign residence', 'abroad', 'migration', 'relocation', 'यात्रा', 'तीर्थ', 'विदेश', 'बसाइँसराइ', 'बसोबास'] },
  { key: 'spirituality', terms: ['spiritual', 'spirituality', 'spiritual path', 'spiritual direction', 'spiritual growth', 'dharma', 'dharma path', 'religious path', 'mantra', 'meditation', 'religion', 'worship', 'pilgrimage', 'आध्यात्मिक', 'आध्यात्मिक मार्ग', 'आध्यात्मिक पथ', 'धर्म', 'धर्ममार्ग', 'धर्म मार्ग', 'साधना', 'मन्त्र', 'मंत्र', 'ध्यान', 'पूजा', 'तीर्थ'] },
  { key: 'relationship', terms: ['relationship', 'relationships', 'relationship prospect', 'relationship prospects', 'partner', 'partnership', 'marriage', 'married', 'marital', 'marital life', 'marital outlook', 'marital prospect', 'marital prospects', 'married life', 'spouse', 'life partner', 'love', 'love life', 'सम्बन्ध', 'विवाह', 'वैवाहिक', 'दाम्पत्य', 'जीवनसाथी', 'साझेदारी', 'प्रेम'] },
]);

const CHART_FACTOR_RULES = Object.freeze([
  { key: 'career_karakas', terms: ['atmakaraka', 'atma karaka', 'atmakāraka', 'ātmakāraka', 'amatyakaraka', 'amatya karaka', 'amātyakāraka', 'āmātyakāraka', 'आत्मकारक', 'आत्म कारक', 'अमात्यकारक', 'अमात्य कारक'] },
  { key: 'moon_nakshatra', terms: ['nakshatra', 'nakshatras', 'nakṣatra', 'nakṣatras', 'moon nakshatra', 'birth nakshatra', 'birth star', 'moon star', 'नक्षत्र', 'चन्द्र नक्षत्र', 'चंद्र नक्षत्र', 'जन्म नक्षत्र'] },
]);

export const JYOTISHA_QUESTION_TOPIC_KEYS = Object.freeze(TOPIC_RULES.map(({ key }) => key));
export const JYOTISHA_QUESTION_CHART_FACTOR_KEYS = Object.freeze(CHART_FACTOR_RULES.map(({ key }) => key));
const TOPIC_CARD_KEYS = Object.freeze(['family', 'travel', 'spirituality', 'relationship', 'education', 'wealth']);

export const getVisibleJyotishaTopicCardKeys = (route, focusedTopicKey = null) => {
  if (focusedTopicKey !== null && focusedTopicKey !== undefined) {
    const routeTopicKeys = route?.topicKeys;
    const isExistingTopic = TOPIC_CARD_KEYS.includes(focusedTopicKey) || focusedTopicKey === 'career';
    if (!isExistingTopic || !Array.isArray(routeTopicKeys) || !routeTopicKeys.includes(focusedTopicKey)) return [];
    return focusedTopicKey === 'career' ? [] : [focusedTopicKey];
  }
  if (!route || route.status === 'empty') return [...TOPIC_CARD_KEYS];
  return [];
};

const SPECIFIC_OUTCOME_OR_TIMING = /(?:\b(?:when|date|timing|future\s+(?:events?|outcomes?|predictions?)|outcomes?|results?|what\s+lies\s+ahead|this\s+year|next\s+year|by\s+20\d{2}|in\s+20\d{2}|at\s+what\s+age|how\s+much|will\s+(?:i|my|we|our)|can\s+i|should\s+i|job\s+offer|promotion|salary|exam\s+result|visa|health|illness|diagnos(?:is|e)|property\s+(?:purchase|transaction)|relationship\s+status|marriage\s+(?:date|timing|status)|investment\s+advice|financial\s+advice)\b|\bwhat\s+(?:will|happens?\s+to)\b|कहिले|कति\s*बेला|कुन\s+मिति|कुन\s+वर्ष|यस\s+वर्ष|अर्को\s+वर्ष|कति\s+(?:रुपैयाँ|रुपियाँ|पैसा)|के\s+(?:हुन्छ|होला)|कस्तो\s+(?:हुन्छ|होला|हुनेछ)|भविष्यमा\s*(?:के|कस्तो)|भविष्यका?\s+घटना(?:हरू)?|भविष्यको\s+परिणाम|आगामी\s+घटना(?:हरू)?|परिणाम|नतिजा|हुनेछ|हुन्छ\s+कि|पाउनेछु|पाउँछु|विवाह(?:को)?\s+(?:समय|मिति)|सम्बन्धको\s+अवस्था|स्वास्थ्य|बिरामी|रोग|चिकित्सा|भिसा|लगानी\s+सल्लाह)/iu;

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const matchesTerm = (question, term) => {
  const escaped = term.split(/\s+/).map(escapeRegExp).join('\\s+');
  return new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}(?=$|[^\\p{L}\\p{N}])`, 'u').test(question);
};

/**
 * Route only to existing premium outlook categories or returned-data surfaces. This is local keyword
 * matching, not interpretation. It never evaluates chart evidence, predicts an outcome, or calculates a date.
 * Callers provide the chart-factor surfaces actually available in the current report view.
 */
export const routeJyotishaQuestion = (value, { availableChartFactors = [] } = {}) => {
  const raw = typeof value === 'string' ? value : '';
  const question = raw.normalize('NFKC').trim().toLocaleLowerCase('en');
  if (!question) return { status: 'empty', reason: 'empty', topicKeys: [] };
  if ([...question].length > 500) return { status: 'unsupported', reason: 'question_too_long', topicKeys: [] };

  const topicKeys = TOPIC_RULES
    .filter(({ terms }) => terms.some((term) => matchesTerm(question, term)))
    .map(({ key }) => key);
  const matchedChartFactorKeys = CHART_FACTOR_RULES
    .filter(({ terms }) => terms.some((term) => matchesTerm(question, term)))
    .map(({ key }) => key);

  if (SPECIFIC_OUTCOME_OR_TIMING.test(question)) {
    return { status: 'unsupported', reason: 'specific_outcome_or_timing', topicKeys };
  }

  const availableFactors = new Set(Array.isArray(availableChartFactors)
    ? availableChartFactors.filter((key) => JYOTISHA_QUESTION_CHART_FACTOR_KEYS.includes(key))
    : []);
  const unavailableChartFactorKeys = matchedChartFactorKeys.filter((key) => !availableFactors.has(key));
  if (unavailableChartFactorKeys.length) {
    return { status: 'unsupported', reason: 'chart_factor_unavailable', topicKeys, unavailableChartFactorKeys };
  }

  const chartFactorKeys = matchedChartFactorKeys.filter((key) => availableFactors.has(key));
  if (!topicKeys.length && !chartFactorKeys.length) return { status: 'unsupported', reason: 'no_supported_topic', topicKeys };
  if (topicKeys.length > 1 || chartFactorKeys.length > 1) {
    const reason = topicKeys.length > 1 && chartFactorKeys.length ? 'multiple_targets'
      : topicKeys.length > 1 ? 'multiple_topics' : 'multiple_chart_factors';
    return { status: 'ambiguous', reason, topicKeys, chartFactorKeys };
  }
  return { status: 'supported', reason: null, topicKeys, ...(chartFactorKeys.length ? { chartFactorKeys } : {}) };
};
