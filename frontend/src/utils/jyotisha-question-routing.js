const TOPIC_RULES = Object.freeze([
  { key: 'career', terms: ['career', 'profession', 'job', 'employment', 'work', 'occupation', 'promotion', 'पेशा', 'जागिर', 'रोजगारी', 'काम', 'करियर', 'बढुवा'] },
  { key: 'education', terms: ['education', 'study', 'studies', 'studying', 'learning', 'school', 'college', 'exam', 'शिक्षा', 'अध्ययन', 'पढाइ', 'पढाई', 'परीक्षा'] },
  { key: 'wealth', terms: ['wealth', 'money', 'income', 'finance', 'financial', 'resources', 'resource', 'gains', 'gain', 'earnings', 'earning', 'धन', 'पैसा', 'आय', 'कमाइ', 'कमाई', 'आर्थिक', 'स्रोत', 'लाभ'] },
  { key: 'family', terms: ['family', 'home', 'relatives', 'relative', 'household', 'parents', 'परिवार', 'घर', 'आफन्त', 'अभिभावक'] },
  { key: 'travel', terms: ['travel', 'journey', 'pilgrimage', 'foreign residence', 'abroad', 'migration', 'relocation', 'यात्रा', 'तीर्थ', 'विदेश', 'बसाइँसराइ', 'बसोबास'] },
  { key: 'spirituality', terms: ['spiritual', 'spirituality', 'dharma', 'mantra', 'meditation', 'religion', 'worship', 'pilgrimage', 'आध्यात्मिक', 'धर्म', 'मन्त्र', 'मंत्र', 'ध्यान', 'पूजा', 'तीर्थ'] },
  { key: 'relationship', terms: ['relationship', 'relationships', 'partner', 'partnership', 'marriage', 'married', 'spouse', 'love', 'सम्बन्ध', 'विवाह', 'जीवनसाथी', 'साझेदारी', 'प्रेम'] },
]);

export const JYOTISHA_QUESTION_TOPIC_KEYS = Object.freeze(TOPIC_RULES.map(({ key }) => key));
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

const SPECIFIC_OUTCOME_OR_TIMING = /(?:\b(?:when|date|timing|this\s+year|next\s+year|by\s+20\d{2}|in\s+20\d{2}|at\s+what\s+age|how\s+much|will\s+(?:i|my|we|our)|can\s+i|should\s+i|job\s+offer|promotion|salary|exam\s+result|visa|health|illness|diagnos(?:is|e)|property\s+(?:purchase|transaction)|relationship\s+status|marriage\s+(?:date|timing|status)|investment\s+advice|financial\s+advice)\b|\bwhat\s+(?:will|happens?\s+to)\b|कहिले|कति\s*बेला|कुन\s+मिति|कुन\s+वर्ष|यस\s+वर्ष|अर्को\s+वर्ष|कति\s+(?:रुपैयाँ|रुपियाँ|पैसा)|के\s+(?:हुन्छ|होला)|कस्तो\s+हुन्छ|हुन्छ\s+कि|पाउनेछु|पाउँछु|विवाह(?:को)?\s+(?:समय|मिति)|सम्बन्धको\s+अवस्था|स्वास्थ्य|बिरामी|रोग|चिकित्सा|भिसा|लगानी\s+सल्लाह)/iu;

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const matchesTerm = (question, term) => {
  const escaped = term.split(/\s+/).map(escapeRegExp).join('\\s+');
  return new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}(?=$|[^\\p{L}\\p{N}])`, 'u').test(question);
};

/**
 * Route only to existing premium outlook categories. This is local keyword matching, not interpretation.
 * It never evaluates chart evidence, predicts an outcome, or calculates a date.
 */
export const routeJyotishaQuestion = (value) => {
  const raw = typeof value === 'string' ? value : '';
  const question = raw.normalize('NFKC').trim().toLocaleLowerCase('en');
  if (!question) return { status: 'empty', reason: 'empty', topicKeys: [] };
  if ([...question].length > 500) return { status: 'unsupported', reason: 'question_too_long', topicKeys: [] };

  const topicKeys = TOPIC_RULES
    .filter(({ terms }) => terms.some((term) => matchesTerm(question, term)))
    .map(({ key }) => key);

  if (SPECIFIC_OUTCOME_OR_TIMING.test(question)) {
    return { status: 'unsupported', reason: 'specific_outcome_or_timing', topicKeys };
  }
  if (!topicKeys.length) return { status: 'unsupported', reason: 'no_supported_topic', topicKeys };
  if (topicKeys.length > 1) return { status: 'ambiguous', reason: 'multiple_topics', topicKeys };
  return { status: 'supported', reason: null, topicKeys };
};
