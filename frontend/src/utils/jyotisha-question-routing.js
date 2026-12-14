const TOPIC_RULES = Object.freeze([
  { key: 'career', terms: ['career', 'profession', 'professional future', 'professional prospect', 'professional prospects', 'job', 'employment', 'work', 'occupation', 'vocation', 'vocational', 'career prospect', 'career prospects', 'job prospects', 'work prospects', 'promotion', 'पेशा', 'जागिर', 'रोजगारी', 'काम', 'करियर', 'बढुवा', 'पेशागत', 'पेशागत भविष्य', 'पेशागत सम्भावना'] },
  { key: 'education', terms: ['education', 'study', 'studies', 'studying', 'learning', 'school', 'college', 'exam', 'शिक्षा', 'अध्ययन', 'पढाइ', 'पढाई', 'परीक्षा'] },
  { key: 'wealth', terms: ['wealth', 'money', 'income', 'finance', 'financial', 'financial stability', 'financial security', 'financial well-being', 'financial prospects', 'economic stability', 'economic security', 'resources', 'resource', 'gains', 'gain', 'earnings', 'earning', 'धन', 'पैसा', 'आय', 'कमाइ', 'कमाई', 'आर्थिक', 'वित्तीय', 'आर्थिक स्थिरता', 'आर्थिक सुरक्षा', 'वित्तीय स्थिरता', 'वित्तीय सुरक्षा', 'स्रोत', 'लाभ'] },
  { key: 'family', terms: ['family', 'home', 'relatives', 'relative', 'household', 'parents', 'परिवार', 'घर', 'आफन्त', 'अभिभावक'] },
  { key: 'travel', terms: ['travel', 'journey', 'pilgrimage', 'foreign residence', 'abroad', 'migration', 'relocation', 'यात्रा', 'तीर्थ', 'विदेश', 'बसाइँसराइ', 'बसोबास'] },
  { key: 'spirituality', terms: ['spiritual', 'spirituality', 'spiritual path', 'spiritual direction', 'spiritual growth', 'dharma', 'dharma path', 'religious path', 'mantra', 'meditation', 'religion', 'worship', 'pilgrimage', 'आध्यात्मिक', 'आध्यात्मिक मार्ग', 'आध्यात्मिक पथ', 'धर्म', 'धर्ममार्ग', 'धर्म मार्ग', 'साधना', 'मन्त्र', 'मंत्र', 'ध्यान', 'पूजा', 'तीर्थ'] },
  { key: 'relationship', terms: ['relationship', 'relationships', 'relationship prospect', 'relationship prospects', 'partner', 'partnership', 'marriage', 'married', 'marital', 'marital life', 'marital outlook', 'marital prospect', 'marital prospects', 'married life', 'spouse', 'life partner', 'love', 'love life', 'सम्बन्ध', 'विवाह', 'वैवाहिक', 'दाम्पत्य', 'जीवनसाथी', 'साझेदारी', 'प्रेम'] },
]);

export const JYOTISHA_QUESTION_DIVISIONS = Object.freeze([
  'D1', 'D2', 'D3', 'D4', 'D7', 'D9', 'D10', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60',
]);

const CHART_FACTOR_RULES = Object.freeze([
  { key: 'career_karakas', terms: ['atmakaraka', 'atma karaka', 'atmakāraka', 'ātmakāraka', 'amatyakaraka', 'amatya karaka', 'amātyakāraka', 'āmātyakāraka', 'आत्मकारक', 'आत्म कारक', 'अमात्यकारक', 'अमात्य कारक'] },
  { key: 'moon_nakshatra', terms: ['nakshatra', 'nakshatras', 'nakṣatra', 'nakṣatras', 'moon nakshatra', 'birth nakshatra', 'birth star', 'moon star', 'नक्षत्र', 'चन्द्र नक्षत्र', 'चंद्र नक्षत्र', 'जन्म नक्षत्र'] },
  { key: 'vimshottari_current', terms: ['current mahadasha', 'current maha dasha', 'current antardasha', 'current antar dasha', 'current vimshottari', 'current dasha', 'present mahadasha', 'present antardasha', 'present vimshottari', 'vimshottari dasha', 'my vimshottari', 'हालको महादशा', 'हालको अन्तर्दशा', 'हालको विम्शोत्तरी', 'वर्तमान महादशा', 'वर्तमान अन्तर्दशा', 'वर्तमान विम्शोत्तरी', 'मेरो हालको दशा', 'मेरो विम्शोत्तरी'] },
  { key: 'yogini_birth_facts', terms: ['yogini dasha', 'yoginī dasha', 'yogini facts', 'yogini sequence', 'yogini balance', 'yogini mahadasha', 'yogini antardasha', 'योगिनी दशा', 'योगिनी महादशा', 'योगिनी अन्तर्दशा', 'योगिनी क्रम', 'योगिनी जन्म'] },
  { key: 'divisional_placements', terms: ['divisional chart', 'divisional charts', 'divisional placement', 'divisional placements', 'varga chart', 'varga charts', 'varga placement', 'varga placements', 'वर्ग कुण्डली', 'वर्ग कुन्डली', 'वर्ग चार्ट', 'वर्ग कुण्डलीका स्थिति', 'वर्ग कुण्डलीमा ग्रह', 'वर्गका ग्रह स्थिति'] },
  ...JYOTISHA_QUESTION_DIVISIONS.map((division) => ({
    key: `varga_${division.toLowerCase()}`,
    terms: division === 'D9' ? ['d9', 'navamsha', 'navamsa', 'नवांश', 'नवाम्श']
      : division === 'D10' ? ['d10', 'dashamsha', 'dashamsa', 'दशांश', 'दशमांश']
        : division === 'D1' ? ['d1', 'rashi chart', 'राशि कुण्डली', 'राशि कुन्डली']
          : [division.toLowerCase()],
  })),
]);

export const JYOTISHA_QUESTION_TOPIC_KEYS = Object.freeze(TOPIC_RULES.map(({ key }) => key));
export const JYOTISHA_QUESTION_CHART_FACTOR_KEYS = Object.freeze(CHART_FACTOR_RULES.map(({ key }) => key));
const DIVISION_FACTOR_KEYS = new Set(JYOTISHA_QUESTION_DIVISIONS.map((division) => `varga_${division.toLowerCase()}`));
const TOPIC_CARD_KEYS = Object.freeze(['family', 'travel', 'spirituality', 'relationship', 'education', 'wealth']);
const DASHA_LORDS = new Set(['Ketu', 'Venus', 'Sun', 'Moon', 'Mars', 'Rahu', 'Jupiter', 'Saturn', 'Mercury']);

export const getAvailableJyotishaQuestionChartFactors = ({ careerEvidence, currentMoonNakshatra = null, returnedDivisions = [] } = {}) => {
  const available = [];
  const karakas = careerEvidence?.charaKarakas;
  const karakaRoles = Array.isArray(karakas) ? karakas.map((item) => item?.role) : [];
  if (karakas?.length === 2 && new Set(karakaRoles).size === 2
    && karakaRoles.includes('Atmakaraka') && karakaRoles.includes('Amatyakaraka')) {
    available.push('career_karakas');
  }
  if (typeof currentMoonNakshatra === 'string' && currentMoonNakshatra.trim()) available.push('moon_nakshatra');

  const current = careerEvidence?.dasha?.current;
  const currentSnapshotIsValid = careerEvidence?.dasha?.currentSnapshotStatus === 'valid'
    && Number.isFinite(Date.parse(careerEvidence.dasha.asOf));
  if (currentSnapshotIsValid && ['mahadasha', 'antardasha', 'pratyantardasha'].every((level) => DASHA_LORDS.has(current?.[level]?.lord))) {
    available.push('vimshottari_current');
  }

  const yogini = careerEvidence?.yoginiDasha;
  const yoginiViewAvailable = Boolean(careerEvidence?.dasha)
    && typeof yogini?.birthMahadashaLord === 'string'
    && Number.isFinite(yogini?.birthMahadashaBalanceYears)
    && Array.isArray(yogini?.mahadashaSequence) && yogini.mahadashaSequence.length === 8
    && Array.isArray(yogini?.birthMahadashaAntardashas) && yogini.birthMahadashaAntardashas.length === 8;
  if (yoginiViewAvailable) available.push('yogini_birth_facts');

  const divisions = [...new Set(Array.isArray(returnedDivisions)
    ? returnedDivisions.filter((division) => JYOTISHA_QUESTION_DIVISIONS.includes(division))
    : [])];
  if (divisions.length) {
    available.push('divisional_placements');
    for (const division of JYOTISHA_QUESTION_DIVISIONS) {
      if (divisions.includes(division)) available.push(`varga_${division.toLowerCase()}`);
    }
  }
  return available;
};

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
const FUTURE_DASHA_PERIOD = /(?:\b(?:next|upcoming|future|later)\s+(?:(?:vimshottari|yogini)\s+)?(?:mahadasha|antardasha|pratyantardasha|dasha)\b|\b(?:mahadasha|antardasha|pratyantardasha|dasha)\b.{0,36}\b(?:next|upcoming|future|later)\b|(?:अर्को|आगामी|भावी|भविष्यको)\s*(?:विम्शोत्तरी|योगिनी)?\s*(?:महादशा|अन्तर्दशा|प्रत्यन्तर्दशा|दशा))/iu;
const DASHA_BOUNDARY_TIMING_REQUEST = /(?:\b(?:mahadasha|antardasha|pratyantardasha|dasha|period)\b.{0,40}\b(?:start|starts|starting|begin|begins|beginning|end|ends|ending|finish|finishes|expire|expires|expiry|soon|date|timing|duration|lasts?)\b|\b(?:when|what\s+date|how\s+long|how\s+soon|duration)\b.{0,40}\b(?:mahadasha|antardasha|pratyantardasha|dasha|period)\b|(?:महादशा|अन्तर्दशा|प्रत्यन्तर्दशा|दशा).{0,28}(?:सुरु|समाप्त|सकिन|कति\s*समय|मिति|अन्त्य|कहिले))/iu;
const CURRENT_YOGINI_REQUEST = /(?:\b(?:current|present|ongoing|now)\b.{0,40}\b(?:yogini|yoginī)\b|\b(?:yogini|yoginī)\b.{0,40}\b(?:current|present|ongoing|now)\b|(?:हालको|वर्तमान|अहिलेको)\s*(?:योगिनी|योगिनि)|(?:योगिनी|योगिनि)\s*(?:हालको|वर्तमान|अहिलेको))/iu;

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const matchesTerm = (question, term) => {
  const escaped = term.split(/\s+/).map(escapeRegExp).join('\\s+');
  return new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}(?=$|[^\\p{L}\\p{N}])`, 'u').test(question);
};

/**
 * Route only to existing premium outlook categories or returned-data surfaces. This is local keyword
 * matching, not interpretation. It never evaluates chart evidence, predicts an outcome, or calculates a date.
 * Callers provide only validated fact surfaces actually available in the current report view.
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
  const matchedDivisionKeys = matchedChartFactorKeys.filter((key) => DIVISION_FACTOR_KEYS.has(key));
  const requestedChartFactorKeys = matchedDivisionKeys.length
    ? matchedChartFactorKeys.filter((key) => key !== 'divisional_placements')
    : matchedChartFactorKeys;

  if (SPECIFIC_OUTCOME_OR_TIMING.test(question) || FUTURE_DASHA_PERIOD.test(question) || DASHA_BOUNDARY_TIMING_REQUEST.test(question)) {
    return { status: 'unsupported', reason: 'specific_outcome_or_timing', topicKeys };
  }
  if (CURRENT_YOGINI_REQUEST.test(question)) {
    return { status: 'unsupported', reason: 'current_yogini_unavailable', topicKeys };
  }

  const availableFactors = new Set(Array.isArray(availableChartFactors)
    ? availableChartFactors.filter((key) => JYOTISHA_QUESTION_CHART_FACTOR_KEYS.includes(key))
    : []);
  const unavailableChartFactorKeys = requestedChartFactorKeys.filter((key) => !availableFactors.has(key));
  if (unavailableChartFactorKeys.length) {
    return { status: 'unsupported', reason: 'chart_factor_unavailable', topicKeys, unavailableChartFactorKeys };
  }

  const chartFactorKeys = requestedChartFactorKeys.filter((key) => availableFactors.has(key));
  if (!topicKeys.length && !chartFactorKeys.length) return { status: 'unsupported', reason: 'no_supported_topic', topicKeys };
  if (topicKeys.length > 1 || chartFactorKeys.length > 1) {
    const reason = topicKeys.length > 1 && chartFactorKeys.length ? 'multiple_targets'
      : topicKeys.length > 1 ? 'multiple_topics' : 'multiple_chart_factors';
    return { status: 'ambiguous', reason, topicKeys, chartFactorKeys };
  }
  return { status: 'supported', reason: null, topicKeys, ...(chartFactorKeys.length ? { chartFactorKeys } : {}) };
};
