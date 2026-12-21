const TOPIC_RULES = Object.freeze([
  { key: 'career', terms: ['career', 'profession', 'professional future', 'professional prospect', 'professional prospects', 'job', 'employment', 'work', 'occupation', 'vocation', 'vocational', 'career prospect', 'career prospects', 'job prospects', 'work prospects', 'promotion', 'पेशा', 'जागिर', 'रोजगारी', 'काम', 'करियर', 'बढुवा', 'पेशागत', 'पेशागत भविष्य', 'पेशागत सम्भावना'] },
  { key: 'education', terms: ['education', 'study', 'studies', 'studying', 'learning', 'school', 'college', 'exam', 'exams', 'शिक्षा', 'अध्ययन', 'पढाइ', 'पढाई', 'सिकाइ', 'परीक्षा'] },
  { key: 'wealth', terms: ['wealth', 'money', 'income', 'finance', 'finances', 'financial', 'financial stability', 'financial security', 'financial well-being', 'financial prospects', 'economic stability', 'economic security', 'resources', 'resource', 'gains', 'gain', 'earnings', 'earning', 'धन', 'पैसा', 'आय', 'आम्दानी', 'कमाइ', 'कमाई', 'आर्थिक', 'वित्तीय', 'आर्थिक स्थिरता', 'आर्थिक सुरक्षा', 'वित्तीय स्थिरता', 'वित्तीय सुरक्षा', 'स्रोत', 'लाभ'] },
  { key: 'family', terms: ['family', 'home', 'relatives', 'relative', 'household', 'parents', 'परिवार', 'घर', 'आफन्त', 'अभिभावक'] },
  { key: 'travel', terms: ['travel', 'trip', 'trips', 'journey', 'journeys', 'holiday', 'holidays', 'vacation', 'vacations', 'pilgrimage', 'foreign residence', 'foreign residency', 'foreign settlement', 'settlement abroad', 'permanent residence', 'permanent residency', 'overseas', 'abroad', 'migration', 'relocation', 'यात्रा', 'तीर्थ', 'विदेश', 'परदेश', 'बसाइँसराइ', 'बसोबास'] },
  { key: 'spirituality', terms: ['spiritual', 'spirituality', 'spiritual path', 'spiritual direction', 'spiritual growth', 'spiritual practice', 'sadhana', 'sādhana', 'dharma', 'dharma path', 'religious path', 'mantra', 'meditation', 'religion', 'worship', 'pilgrimage', 'आध्यात्मिक', 'आध्यात्मिक मार्ग', 'आध्यात्मिक पथ', 'धर्म', 'धर्ममार्ग', 'धर्म मार्ग', 'साधना', 'मन्त्र', 'मंत्र', 'ध्यान', 'पूजा', 'तीर्थ'] },
  { key: 'relationship', terms: ['relationship', 'relationships', 'relationship prospect', 'relationship prospects', 'partner', 'partnership', 'marriage', 'married', 'marital', 'marital life', 'marital outlook', 'marital prospect', 'marital prospects', 'married life', 'spouse', 'life partner', 'love', 'love life', 'सम्बन्ध', 'विवाह', 'वैवाहिक', 'दाम्पत्य', 'जीवनसाथी', 'श्रीमान्', 'श्रीमान', 'श्रीमती', 'पति', 'पत्नी', 'साझेदारी', 'प्रेम'] },
]);

export const JYOTISHA_QUESTION_DIVISIONS = Object.freeze([
  'D1', 'D2', 'D3', 'D4', 'D7', 'D9', 'D10', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60',
]);

const RASHIS = Object.freeze(['Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya', 'Tula', 'Vrischika', 'Dhanu', 'Makara', 'Kumbha', 'Meena']);
const RASHI_LORDS = Object.freeze(['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter']);
const PLANET_RULES = Object.freeze([
  { name: 'Sun', aliases: ['sun', 'surya', 'सूर्य'] },
  { name: 'Moon', aliases: ['moon', 'chandra', 'chand', 'चन्द्र', 'चंद्र'] },
  { name: 'Mars', aliases: ['mars', 'mangal', 'मङ्गल', 'मंगल'] },
  { name: 'Mercury', aliases: ['mercury', 'budha', 'बुध'] },
  { name: 'Jupiter', aliases: ['jupiter', 'guru', 'brihaspati', 'बृहस्पति', 'गुरु'] },
  { name: 'Venus', aliases: ['venus', 'shukra', 'शुक्र'] },
  { name: 'Saturn', aliases: ['saturn', 'shani', 'शनि'] },
  { name: 'Rahu', aliases: ['rahu', 'राहु'] },
  { name: 'Ketu', aliases: ['ketu', 'केतु'] },
]);
const RASHI_RULES = Object.freeze([
  { name: 'Mesha', aliases: ['mesha', 'aries', 'मेष'] },
  { name: 'Vrishabha', aliases: ['vrishabha', 'vrishabh', 'taurus', 'वृषभ'] },
  { name: 'Mithuna', aliases: ['mithuna', 'gemini', 'मिथुन'] },
  { name: 'Karka', aliases: ['karka', 'cancer', 'कर्क', 'कर्कट'] },
  { name: 'Simha', aliases: ['simha', 'leo', 'सिंह'] },
  { name: 'Kanya', aliases: ['kanya', 'virgo', 'कन्या'] },
  { name: 'Tula', aliases: ['tula', 'libra', 'तुला'] },
  { name: 'Vrischika', aliases: ['vrischika', 'vrishchika', 'scorpio', 'वृश्चिक'] },
  { name: 'Dhanu', aliases: ['dhanu', 'sagittarius', 'धनु'] },
  { name: 'Makara', aliases: ['makara', 'makar', 'capricorn', 'मकर'] },
  { name: 'Kumbha', aliases: ['kumbha', 'kumbh', 'aquarius', 'कुम्भ', 'कुंभ'] },
  { name: 'Meena', aliases: ['meena', 'meen', 'pisces', 'मीन'] },
]);
const NAKSHATRAS = Object.freeze([
  'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha',
  'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha',
  'Jyeshtha', 'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishtha', 'Shatabhisha',
  'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati',
]);
const NAKSHATRA_ALIASES = Object.freeze({
  Ashwini: ['अश्विनी'], Bharani: ['भरणी'], Krittika: ['कृत्तिका'], Rohini: ['रोहिणी'],
  Mrigashira: ['मृगशिरा'], Ardra: ['आर्द्रा'], Punarvasu: ['पुनर्वसु'], Pushya: ['पुष्य'],
  Ashlesha: ['आश्लेषा'], Magha: ['मघा'], 'Purva Phalguni': ['पूर्वाफाल्गुनी'],
  'Uttara Phalguni': ['उत्तराफाल्गुनी'], Hasta: ['हस्त'], Chitra: ['चित्रा'], Swati: ['स्वाती'],
  Vishakha: ['विशाखा'], Anuradha: ['अनुराधा'], Jyeshtha: ['ज्येष्ठा'], Mula: ['मूल'],
  'Purva Ashadha': ['पूर्वाषाढा'], 'Uttara Ashadha': ['उत्तराषाढा'], Shravana: ['श्रवण'],
  Dhanishtha: ['धनिष्ठा'], Shatabhisha: ['शतभिषा'], 'Purva Bhadrapada': ['पूर्वाभाद्रपदा'],
  'Uttara Bhadrapada': ['उत्तराभाद्रपदा'], Revati: ['रेवती'],
});
const FACT_FIELD_RULES = Object.freeze([
  { key: 'rashi', terms: ['rashi', 'sign', 'zodiac sign', 'zodiac', 'राशि', 'राशी'] },
  { key: 'house', terms: ['house', 'houses', 'bhava', 'bhavas', 'भाव', 'भावहरू'] },
  { key: 'nakshatra', terms: ['nakshatra', 'nakṣatra', 'star', 'नक्षत्र'] },
  { key: 'pada', terms: ['pada', 'padas', 'pāda', 'quarter', 'पाद'] },
]);
const FACT_CATEGORY_RULES = Object.freeze([
  { key: 'planet_facts', type: 'planet', terms: ['planet', 'planets', 'graha', 'grahas', 'planetary position', 'planetary positions', 'graha sthiti', 'ग्रह', 'ग्रहहरू', 'ग्रहस्थिति', 'ग्रह स्थिति'] },
  { key: 'rashi_facts', type: 'sign', terms: ['rashi', 'rashis', 'sign', 'signs', 'zodiac', 'राशि', 'राशी'] },
  { key: 'house_facts', type: 'house', terms: ['house', 'houses', 'bhava', 'bhavas', 'भाव', 'भावहरू'] },
  { key: 'nakshatra_facts', type: 'nakshatra', terms: ['nakshatra', 'nakshatras', 'nakṣatra', 'nakṣatras', 'नक्षत्र'] },
  { key: 'pada_facts', type: 'pada', terms: ['pada', 'padas', 'pāda', 'पाद'] },
]);
const LEGACY_CHART_FACTOR_RULES = Object.freeze([
  { key: 'career_karakas', terms: ['atmakaraka', 'atma karaka', 'atmakāraka', 'ātmakāraka', 'amatyakaraka', 'amatya karaka', 'amātyakāraka', 'āmātyakāraka', 'आत्मकारक', 'आत्म कारक', 'अमात्यकारक', 'अमात्य कारक'] },
  { key: 'moon_nakshatra', terms: ['moon nakshatra', 'nakshatra of moon', 'birth nakshatra', 'birth star', 'moon star', 'my nakshatra', 'my birth star', 'मेरो नक्षत्र', 'मेरो जन्म नक्षत्र', 'जन्म नक्षत्र', 'चन्द्र नक्षत्र', 'चंद्र नक्षत्र'] },
  { key: 'vimshottari_current', terms: ['current mahadasha', 'current maha dasha', 'current antardasha', 'current antar dasha', 'current vimshottari', 'current dasha', 'present mahadasha', 'present antardasha', 'present vimshottari', 'vimshottari dasha', 'my vimshottari', 'हालको महादशा', 'हालको अन्तर्दशा', 'हालको विम्शोत्तरी', 'वर्तमान महादशा', 'वर्तमान अन्तर्दशा', 'वर्तमान विम्शोत्तरी', 'मेरो हालको दशा', 'मेरो विम्शोत्तरी'] },
  { key: 'vimshottari_next', terms: ['next mahadasha', 'next maha dasha', 'upcoming mahadasha', 'upcoming maha dasha', 'next vimshottari mahadasha', 'upcoming vimshottari mahadasha', 'अर्को महादशा', 'अर्को महा दशा', 'आगामी महादशा', 'आगामी महा दशा', 'मेरो अर्को महादशा', 'मेरो आगामी महादशा'] },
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

function slug(value) {
  return String(value || '').toLocaleLowerCase('en').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

const FACT_TARGET_KEYS = Object.freeze([
  ...PLANET_RULES.flatMap(({ name }) => {
    const planetKey = slug(name);
    return [
      `planet_${planetKey}`,
      ...FACT_FIELD_RULES.map(({ key }) => `planet_${planetKey}_${key}`),
      ...JYOTISHA_QUESTION_DIVISIONS.map((division) => `planet_${planetKey}_${division.toLowerCase()}`),
    ];
  }),
  ...RASHI_RULES.map(({ name }) => `rashi_${slug(name)}`),
  ...Array.from({ length: 12 }, (_, index) => `house_${index + 1}`),
  ...NAKSHATRAS.map((name) => `nakshatra_${slug(name)}`),
  ...Array.from({ length: 4 }, (_, index) => `pada_${index + 1}`),
]);
const FACT_CATEGORY_KEYS = Object.freeze(FACT_CATEGORY_RULES.map(({ key }) => key));

export const JYOTISHA_QUESTION_TOPIC_KEYS = Object.freeze(TOPIC_RULES.map(({ key }) => key));
export const JYOTISHA_QUESTION_CHART_FACTOR_KEYS = Object.freeze([
  ...LEGACY_CHART_FACTOR_RULES.map(({ key }) => key),
  ...FACT_CATEGORY_KEYS,
  ...FACT_TARGET_KEYS,
]);
const DIVISION_FACTOR_KEYS = new Set(JYOTISHA_QUESTION_DIVISIONS.map((division) => `varga_${division.toLowerCase()}`));
const TOPIC_CARD_KEYS = Object.freeze(['family', 'travel', 'spirituality', 'relationship', 'education', 'wealth']);
const PLANETS = Object.freeze(PLANET_RULES.map(({ name }) => name));
const RASHI_INDEX = new Map(RASHIS.map((name, index) => [name, index]));
const PLANET_ALIASES_BY_NAME = new Map(PLANET_RULES.map((item) => [item.name, item.aliases]));
const NAKSHATRA_INDEX = new Map(NAKSHATRAS.map((name, index) => [name, index]));
const HOUSE_ORDINALS = Object.freeze([
  ['first', '1st', 'पहिलो'], ['second', '2nd', 'दोस्रो'], ['third', '3rd', 'तेस्रो'], ['fourth', '4th', 'चौथो'],
  ['fifth', '5th', 'पाँचौँ', 'पाँचौं'], ['sixth', '6th', 'छैटौँ', 'छैटौं'], ['seventh', '7th', 'सातौँ', 'सातौं'], ['eighth', '8th', 'आठौँ', 'आठौं'],
  ['ninth', '9th', 'नवौँ', 'नवौं'], ['tenth', '10th', 'दशौँ', 'दशौं'], ['eleventh', '11th', 'एघारौँ', 'एघारौं'], ['twelfth', '12th', 'बाह्रौँ', 'बाह्रौं'],
]);
const NEPALI_SUFFIXES = Object.freeze(['को', 'का', 'की', 'लाई', 'ले', 'मा', 'बाट', 'सँग', 'हरू', 'हरूलाई']);
const DASHA_LORDS = new Set(['Ketu', 'Venus', 'Sun', 'Moon', 'Mars', 'Rahu', 'Jupiter', 'Saturn', 'Mercury']);
const NEXT_MAHADASHA_FACT_REQUEST = /(?:\b(?:next|upcoming)\s+(?:(?:vimshottari|vedic)\s+)?maha\s*dasha\b|\bmaha\s*dasha\b.{0,36}\b(?:next|upcoming)\b|(?:अर्को|आगामी)\s*(?:विम्शोत्तरी\s*)?महा\s*दशा)/iu;
const FOREIGN_SETTLEMENT_OUTCOME_REQUEST = new RegExp([
  String.raw`\b(?:(?:can|could|will|would|should|might)\s+i|am\s+i\s+going\s+to|are\s+we\s+going\s+to|is\s+(?:my|our)\s+\w+\s+going\s+to)\b.{0,96}\b(?:settle|settling|live|living|reside|residing|move|moving|relocate|relocating|migrate|migrating|get|obtain|secure)\b.{0,96}\b(?:abroad|overseas|foreign|permanent\s+(?:residence|residency))\b`,
  String.raw`\b(?:foreign\s+settlement|settlement\s+abroad|permanent\s+(?:residence|residency))(?:\s+(?:prospects?|outlook|prediction|forecast|chance|likelihood))?\b`,
  String.raw`\b(?:prospects?|chances?|likelihood|likely|odds|probability|outlook|prediction|forecast)\b.{0,60}\b(?:foreign\s+(?:residence|residency|settlement)|permanent\s+(?:residence|residency)|settlement\s+abroad)\b`,
  String.raw`\b(?:prospects?|chances?|likelihood|likely|odds|probability|outlook|prediction|forecast)\b.{0,60}\b(?:settle|settling|live|living|reside|residing|move|moving|relocate|relocating|migrate|migrating|settlement|residence|residency)\b.{0,60}\b(?:abroad|overseas|foreign)\b`,
  String.raw`\b(?:abroad|overseas)\b.{0,48}\b(?:settle|settling|live|living|reside|residing|settlement|residence|residency)\b.{0,48}\b(?:prospects?|chances?|likelihood|odds|probability|outlook|prediction|forecast)\b`,
  String.raw`(?:के\s+म|मेरो|म)?[^?]{0,48}(?:विदेश|परदेश|बसोबास|बसाइँसराइ|स्थानान्तरण)[^?]{0,48}(?:सक्छु|सक्छौँ|सक्छौं|सक्छ|सक्ला|मिल्छ|सम्भव|सम्भावना|हुन्छ|होला|योग|रहन्छु|रहन्छ|रहनेछु|रहनेछौँ|रहनेछौं|रहनेछ|रहला|जान्छु|जान्छ|जानेछु|जानेछौँ|जानेछौं|जानेछ|बस्छु|बस्छ|बस्नेछु|बस्नेछौँ|बस्नेछौं|बस्नेछ)`,
].join('|'), 'iu');
const CAREER_OUTCOME_REQUEST = new RegExp([
  String.raw`\b(?:my|our)\s+(?:career|job|profession)\b.{0,48}\b(?:will|could|might|would|can|may|going\s+to)\b.{0,24}\b(?:improve\w*|advance\w*|succeed\w*|take\s+off|flourish\w*|prosper\w*|fail\w*|grow|become)\b`,
  String.raw`\b(?:could|might|would|can|may)\s+(?:my|our)\s+(?:career|job|profession)\b.{0,48}\b(?:improve\w*|advance\w*|succeed\w*|take\s+off|flourish\w*|prosper\w*|fail\w*|grow|become)\b`,
  String.raw`\b(?:is|are)\s+(?:my|our)\s+(?:career|job|profession|employment|work)\b.{0,32}\b(?:successful|unsuccessful|good|bad|poor|promising|bright|going\s+well|doing\s+well)\b`,
  String.raw`\b(?:am|was)\s+i\b.{0,32}\b(?:successful|unsuccessful|doing\s+well|succeeding|struggling|failing)\b.{0,32}\b(?:in|at)\s+(?:my\s+)?(?:career|job|profession|employment|work)\b`,
  String.raw`\bdo\s+i\s+have\b.{0,24}\b(?:good|bad|strong|weak|promising|positive|bright|poor|uncertain|limited)\b.{0,24}\b(?:career|job|profession(?:al)?|employment|work)\b.{0,20}\b(?:prospects?|outlook|future)\b`,
  String.raw`\bhow\s+(?:is|are)\s+(?:my|our)\s+(?:career|job|profession|employment|work)\b.{0,24}\b(?:going|doing|performing|progressing)\b`,
  String.raw`\bhow\s+am\s+i\b.{0,20}\b(?:doing|performing|progressing)\b.{0,20}\b(?:at|in)\s+(?:my\s+)?(?:career|job|profession|employment|work)\b`,
  String.raw`\b(?:is|are)\s+(?:my|our)\s+(?:career|job|profession|employment|work)\b.{0,40}\b(?:improv\w*|progress\w*|advanc\w*|develop\w*|grow\w*|getting\s+better|moving\s+forward|going\s+in\s+the\s+right\s+direction|heading\s+in\s+the\s+right\s+direction)\b`,
  String.raw`\b(?:my|our)\s+(?:career|job|profession|employment|work)\b.{0,32}\b(?:is|are|seems?|appears?|has\s+been|have\s+been)\b.{0,24}\b(?:improv\w*|progress\w*|advanc\w*|develop\w*|grow\w*|getting\s+better|moving\s+forward)\b`,
  String.raw`\b(?:am|was)\s+i\b.{0,32}\b(?:progress\w*|improv\w*|advanc\w*|develop\w*|grow\w*)\b.{0,32}\b(?:at|in)\s+(?:my\s+)?(?:career|job|profession|employment|work)\b`,
  String.raw`\b(?:(?:could|might|would|can|may|should|will)\s+i|am\s+i\s+going\s+to)\b.{0,36}\b(?:find|get|secure|land|obtain)\b.{0,20}\b(?:a\s+)?(?:job|position|employment|career|profession)\b`,
  String.raw`\b(?:(?:could|might|would|can|may|should|will)\s+i|am\s+i\s+going\s+to)\b.{0,36}\b(?:be\s+)?(?:hired|employed)\b`,
  String.raw`\b(?:could|might|would|can|may|should|will)\s+i\b.{0,32}\b(?:lose|keep|retain|hold|leave|quit)\b.{0,20}\b(?:my\s+)?(?:job|position|employment)\b`,
  String.raw`\b(?:(?:is|are|will|could|might|would|can|may|should)\s+(?:my|our))\s+(?:job|position|employment|career)\b.{0,32}\b(?:secure|stable|safe|permanent|at\s+risk|remain|continue|last)\b`,
  String.raw`\bhow\s+(?:is|are)\s+(?:my|our)\s+(?:career|job|profession|employment|work)\b(?!\s+(?:theme|themes|outlook|topic|domain)\b)(?!.*\b(?:represented|shown|depicted|described|portrayed|illustrated)\b)`,
  String.raw`\b(?:is|are)\s+(?:my|our)\s+(?:career|job|profession|employment|work)\b.{0,40}\b(?:in\s+(?:trouble|crisis|difficulty|a\s+bad\s+place)|going\s+(?:badly|poorly|wrong)|doing\s+(?:badly|poorly)|struggl\w*|badly|poorly|not\s+going\s+well|getting\s+worse)\b`,
  String.raw`\b(?:my|our)\s+(?:career|job|profession|employment|work)\b.{0,32}\b(?:is|are|seems?|appears?)\b.{0,24}\b(?:in\s+(?:trouble|crisis|difficulty)|going\s+(?:badly|poorly|wrong)|doing\s+(?:badly|poorly)|struggl\w*|not\s+going\s+well|get(?:ting)?\s+worse)\b`,
  String.raw`(?:मेरो|हाम्रो|म|हामी)[^?]{0,24}(?:करियर|क्यारियर|पेशा|पेशागत(?:\s+जीवन)?|जागिर|रोजगारी|काम|रोजगार)(?:मा|को|का)?[^?]{0,24}(?:कस्तो\s*(?:छ|हो)|(?:राम्रो|खराब|ठीक|ठिक|सुरक्षित|असुरक्षित|स्थिर|अस्थिर|समस्यामा|समस्या|कठिनाइ)[^?]{0,12}(?:छ|हो|हुँदैछ|भइरहेको|रहेको|पर्छ))`,
  String.raw`(?:के\s*)?(?:मेरो|हाम्रो|म|मैले|हामी)(?:ले)?[^?]{0,24}(?:जागिर|रोजगारी|पेशा)(?:[^?]{0,20})(?:पाउँछु|पाउनेछु|पाउन\s+सक्छु|सक्छु|मिल्छ|प्राप्त|हुन्छ|होला|हुनेछ|पाउनु)`,
  String.raw`(?:के\s*)?(?:मेरो|हाम्रो|म|मैले|हामी)(?:ले)?[^?]{0,24}(?:जागिर|रोजगारी|पेशा)(?:[^?]{0,20})(?:गुमाउँछु|गुमाउँछ|गुम्नेछ|गुमाउनेछु|सुरक्षित|असुरक्षित|स्थिर|अस्थिर|टिक्छ|टिक्नेछ|रहन्छ|रहनेछ|जोगिन्छ|जोगिनेछ|जोखिममा)`,
  String.raw`(?:मेरो|हाम्रो)?\s*(?:करियर|क्यारियर|पेशा|पेशागत(?:\s+जीवन)?|जागिर|रोजगारी|व्यवसाय).{0,40}(?:बढ्छ|बढ्नेछ|बढ्ने|उन्नति|प्रगति|सफल|असफल|राम्रो|खराब|ठीक|कस्तो\s*छ|फस्टाउँ|अगाडि\s*बढ|विकास|हुन्छ|होला|हुनेछ)`,
  String.raw`(?:मेरो|हाम्रो)\s*(?:करियर|क्यारियर|पेशा|पेशागत(?:\s+जीवन)?|जागिर|रोजगारी|व्यवसाय)(?:मा|को|का)?[^?]{0,28}(?:प्रगति|सुधार|उन्नति|राम्रो|अघि\s*बढ|अगाडि\s*बढ)[^?]{0,20}(?:भइरहेको|हुँदैछ|हुँदै|रहेको|रहन्छ|हुन्छ|भयो|भएको|छ)`,
  String.raw`\bwhat\s+(?:is|are|was|were)\s+(?:happening|going\s+on)\b.{0,32}\b(?:with|in|at)\s+(?:my|our)\s+(?:career|job|profession|employment|work)\b(?!\s+(?:theme|themes|outlook|topic|domain)\b)`,
  String.raw`\bhow\s+(?:are|is)\s+(?:things|everything)\s+going\b.{0,24}\b(?:at|in|with)\s+(?:(?:my|our)\s+)?(?:career|job|profession|employment|work)\b`,
  String.raw`\bhow\s+(?:has|have)\s+(?:(?:my|our|the)\s+)?(?:career|job|profession|employment|work)\b(?!\s+(?:theme|themes|outlook|topic|domain)\b)(?!.*\b(?:represented|shown|depicted|described|portrayed|illustrated)\b)`,
  String.raw`\b(?:is|are)\s+(?:anything|something)\s+going\s+(?:wrong|badly|poorly)\b.{0,24}\b(?:at|in|with)\s+(?:(?:my|our)\s+)?(?:career|job|profession|employment|work)\b`,
  String.raw`\bwhat\s+(?:is|are|was|were|has\s+been|have\s+been)\s+(?:happening|going\s+on)\b.{0,32}\b(?:with|in|at)\s+(?:(?:my|our)\s+)?(?:career|job|profession|employment|work)\b(?!\s+(?:theme|themes|outlook|topic|domain)\b)`,
  String.raw`\bhow\s+is\s+(?:(?:my|our)\s+)?(?:work|job)\s+going\b`,
  String.raw`\bhow\s+(?:are|is)\s+(?:things|everything)\b.{0,20}\b(?:at|in|with)\s+(?:(?:my|our)\s+)?(?:work|job|employment)\b(?!\s+(?:theme|themes|outlook|topic|domain)\b)`,
  String.raw`\b(?:am|was)\s+i\b.{0,20}\b(?:doing|faring)\b.{0,12}\b(?:okay|fine|well|badly|poorly|great|terribly)\b.{0,24}\b(?:at|in)\s+(?:my\s+)?(?:work|job|employment|career)\b`,
  String.raw`(?:मेरो|हाम्रो)[^?]{0,24}(?:करियर|क्यारियर|पेशा|पेशागत(?:\s+जीवन)?|जागिर|रोजगारी|काम|रोजगार)(?:मा|को|का)?[^?]{0,28}(?:अहिले|हाल)[^?]{0,24}(?:के\s+)?(?:भइरहेको|चलिरहेको|चल्दैछ|हुँदैछ)|(?:मेरो|हाम्रो)[^?]{0,24}(?:करियर|क्यारियर|पेशा|पेशागत(?:\s+जीवन)?|जागिर|रोजगारी|काम|रोजगार)(?:मा|को|का)?[^?]{0,24}(?:कस्तो\s*(?:चलिरहेको|चल्दैछ|भइरहेको|हुँदैछ)|(?:अवस्था|स्थिति)\s*(?:के\s*)?(?:छ|हो|भइरहेको|रहेको))`,
  String.raw`\bhow\s+(?:have|has)\s+(?:things|everything)\s+been\b.{0,24}\b(?:at|in|with)\s+(?:(?:my|our)\s+)?(?:career|job|profession|employment|work)\b(?!\s+(?:theme|themes|outlook|topic|domain)\b)(?!.*\b(?:represented|shown|depicted|described|portrayed|illustrated)\b)`,
  String.raw`(?:(?:पछिल्लो\s+समय|हालै|हाल|अहिले)\s*)?(?:मेरो|हाम्रो)[^?]{0,20}(?:करियर|क्यारियर|पेशा|पेशागत(?:\s+जीवन)?|जागिर|रोजगारी|काम|रोजगार)(?:मा|को|का)?[^?]{0,28}(?:के\s*)?(?:भइरहेको|हुँदै(?:\s*आएको)?|आइरहेको|चलिरहेको|चल्दै(?:\s*आएको)?|रहेको)\s*(?:छ|छन्|छौँ|छौं)?`,
  String.raw`(?:(?:मेरो|हाम्रो)\s*|(?:^|[^\p{L}\p{M}\p{N}]))(?:करियर|क्यारियर|पेशा|पेशागत(?:\s+जीवन)?|जागिर|रोजगारी|काम|रोजगार)(?:मा|को|का)?(?=$|[^\p{L}\p{M}\p{N}])[^?]{0,28}(?:कस्तो\s*(?:छ|हो|भइरहेको|चलिरहेको|चल्दै(?:\s*आएको)?|हुँदै(?:\s*आएको)?)(?:\s*(?:छ|छन्|छौँ|छौं))?|(?:अवस्था|स्थिति)\s*(?:कस्तो\s*)?(?:के\s*)?(?:छ|हो|भइरहेको|रहेको|चलिरहेको|चल्दै(?:\s*आएको)?|हुँदै(?:\s*आएको)?))`,
].join('|'), 'iu');
const EDUCATION_OUTCOME_REQUEST = new RegExp([
  String.raw`\b(?:my|our)\s+(?:study|studies|education|learning|exam(?:s)?|school|college|university)\b.{0,48}\b(?:will|could|might|would|can|may|going\s+to|be|is|are)\b.{0,32}\b(?:succeed\w*|pass\w*|fail\w*|graduate\w*|admit\w*|score\w*|perform\w*|achiev\w*|improve\w*|advance\w*|successful|doing\s+well|going\s+well)\b`,
  String.raw`\b(?:could|would|might|may|can|should)\s+(?:my|our)\s+(?:study|studies|education|learning|exam(?:s)?|school|college|university)\b.{0,32}\b(?:succeed\w*|pass\w*|fail\w*|graduate\w*|admit\w*|score\w*|perform\w*|achiev\w*|improve\w*|advance\w*|successful|be\s+successful|doing\s+well|going\s+well)\b`,
  String.raw`\b(?:could|would|might|may|can|should)\s+i\b.{0,48}\b(?:pass|fail|graduate|score|succeed\w*|get\s+admitted|get\s+into)\b.{0,32}\b(?:my\s+)?(?:exam(?:s)?|study|studies|school|college|university|course|program)\b`,
  String.raw`\b(?:is|are|was|were)\s+(?:my|our)\s+(?:study|studies|education|learning|exam(?:s)?|school|college|university)\b.{0,32}\b(?:good|bad|poor|excellent|successful|unsuccessful|promising|going\s+well|doing\s+well)\b`,
  String.raw`\bhow\s+(?:is|are|was|were)\s+(?:my|our)\s+(?:study|studies|education|learning|exam(?:s)?|school|college|university)\b.{0,20}\b(?:going|doing|performing|progressing)\b`,
  String.raw`\b(?:is|are)\s+(?:my|our)\s+(?:study|studies|education|learning|exam(?:s)?|school|college|university)(?:\s+(?:performance|results?))?\b.{0,40}\b(?:improv\w*|progress\w*|advanc\w*|develop\w*|perform\w*|grow\w*|get(?:ting)?\s+better|do(?:ing)?\s+better|do(?:ing)?\s+well|go(?:ing)?\s+well|get(?:ting)?\s+worse|do(?:ing)?\s+worse|worsen\w*|declin\w*|fall\w*)\b`,
  String.raw`\b(?:my|our)\s+(?:study|studies|education|learning|exam(?:s)?|school|college|university)(?:\s+(?:performance|results?))?\b.{0,32}\b(?:is|are|seems?|appears?|has\s+been|have\s+been)\b.{0,24}\b(?:improv\w*|progress\w*|advanc\w*|develop\w*|perform\w*|grow\w*|get(?:ting)?\s+better|do(?:ing)?\s+better|do(?:ing)?\s+well|go(?:ing)?\s+well|get(?:ting)?\s+worse|do(?:ing)?\s+worse|worsen\w*|declin\w*|fall\w*)\b`,
  String.raw`\b(?:am|was)\s+i\b.{0,32}\b(?:progress\w*|improv\w*|advanc\w*|develop\w*|perform\w*|score\w*)\b.{0,32}\b(?:in|at|with|on)\s+(?:my\s+)?(?:study|studies|education|learning|exam(?:s)?|school|college|university)\b`,
  String.raw`\bhow\s+did\s+my\s+(?:exam(?:s)?|study|studies|education|course|program)\s+.{0,20}\b(?:go|turn\s+out)\b`,
  String.raw`\bhow(?:\s+(?:well|badly|poorly))?\s+did\s+(?:i|we)\b.{0,24}\b(?:do|perform|score)\b.{0,24}\b(?:on|in)\s+(?:my|our|the)\s+(?:exam(?:s)?|test|course)\b`,
  String.raw`(?:मेरो|हाम्रो)?\s*(?:शिक्षा|अध्ययन|पढाइ|पढाई|परीक्षा|कलेज|विद्यालय|विश्वविद्यालय)(?:मा|को|का)?[^?]{0,28}(?:सफल(?:ता)?|पास|उत्तीर्ण|असफल|नतिजा|प्रवेश|भर्ना|ग्रेड|अङ्क|अंक|उपलब्धि|प्रगति)`,
  String.raw`(?:मेरो|हाम्रो)\s*(?:सिकाइ|शिक्षा|अध्ययन|पढाइ|पढाई|परीक्षा|कलेज|विद्यालय|विश्वविद्यालय)(?:मा|को|का)?[^?]{0,28}(?:सुधार\s*(?:हुँदै|भइरहेको|गर्दै|गरिरहेको)|प्रगति\s*(?:भइरहेको|हुँदै|गर्दै|गरिरहेको)|उन्नति\s*(?:भइरहेको|हुँदै|गर्दै|गरिरहेको)|(?:अघि|अगाडि)\s*बढ(?:िरहेको|्दै|्ने|्छ))`,
  String.raw`(?:म|के\s+मैले)\s*(?:परीक्षामा|पढाइमा|अध्ययनमा|कलेजमा|विश्वविद्यालयमा)\s*(?:पास|उत्तीर्ण|भर्ना|प्रवेश|सफल)`,
  String.raw`(?:मेरो|हाम्रो)\s*(?:शिक्षा|अध्ययन|पढाइ|पढाई|परीक्षा|कलेज|विद्यालय|विश्वविद्यालय)(?:मा|को|का)?[^?]{0,28}(?:राम्रो|खराब|कस्तो\s*(?:छ|भयो)|सफल\s*(?:छ|हुन्छ)|असफल\s*(?:छ|हुन्छ)|ठीक|सन्तोषजनक)`,
  String.raw`(?:म|के\s+म)\s*(?:परीक्षामा|पढाइमा|अध्ययनमा|कलेजमा|विश्वविद्यालयमा)\s*(?:राम्रो|खराब|ठीक|सफल|असफल|सन्तोषजनक)(?:\s*(?:छु|छ|भएँ|हुन्छ|होला|हुनेछ))?`,
  String.raw`\bhow\s+(?:is|are)\s+(?:my|our)\s+(?:study|studies|education|learning|school|college|university)\b(?!\s+(?:theme|themes|outlook|topic|domain)\b)(?!.*\b(?:represented|shown|depicted|described|portrayed|illustrated)\b)`,
  String.raw`\b(?:is|are)\s+(?:my|our)\s+(?:study|studies|education|learning|school|college|university)\b.{0,40}\b(?:okay|fine|alright|all\s+right|on\s+track|off\s+track|going\s+(?:okay|fine)|doing\s+(?:okay|fine))\b`,
  String.raw`\b(?:am|was)\s+i\b.{0,20}\b(?:doing|performing|faring)\b.{0,12}\b(?:okay|fine|well|badly|poorly|great|terribly)\b.{0,24}\b(?:in|at|with)\s+(?:my\s+)?(?:study|studies|education|learning|exam(?:s)?|school|college|university)\b`,
  String.raw`(?:मेरो|हाम्रो)[^?]{0,24}(?:शिक्षा|अध्ययन|पढाइ|पढाई|सिकाइ|परीक्षा|कलेज|विद्यालय|विश्वविद्यालय)(?:मा|को|का)?[^?]{0,24}कस्तो\s*(?:चलिरहेको|चल्दैछ|भइरहेको|हुँदैछ)`,
  String.raw`\bwhat\s+(?:is|are)\s+(?:happening|going\s+on)\b.{0,32}\b(?:with|in|at)\s+(?:my|our)\s+(?:study|studies|education|learning|school|college|university)\b`,
  String.raw`\bhow\s+(?:are|is)\s+(?:things|everything)\s+going\b.{0,24}\b(?:with|in|at)\s+(?:(?:my|our)\s+)?(?:study|studies|education|learning|school|college|university)\b`,
  String.raw`(?:मेरो|हाम्रो)\s*(?:शिक्षा|अध्ययन|पढाइ|पढाई|सिकाइ|परीक्षा|कलेज|विद्यालय|विश्वविद्यालय)(?:मा|को|का)?[^?]{0,32}(?:अहिले\s*)?(?:के\s+)?(?:भइरहेको|चलिरहेको|चल्दैछ|हुँदैछ)`,
  String.raw`\bhow\s+(?:has|have)\s+(?:(?:my|our|the)\s+)?(?:study|studies|education|learning|exam(?:s)?|school|college|university)(?:\s+(?:performance|results?))?\b(?!\s+(?:theme|themes|outlook|topic|domain)\b)(?!.*\b(?:represented|shown|depicted|described|portrayed|illustrated)\b)`,
  String.raw`\bwhat\s+(?:has|have)\s+been\s+(?:happening|going\s+on)\b.{0,32}\b(?:with|in|at)\s+(?:my|our)\s+(?:study|studies|education|learning|school|college|university)\b(?!\s+(?:theme|themes|outlook|topic|domain)\b)(?!.*\b(?:represented|shown|depicted|described|portrayed|illustrated)\b)`,
  String.raw`\bhow\s+(?:have|has)\s+(?:things|everything)\s+been\b.{0,24}\b(?:at|in|with)\s+(?:the\s+)?(?:school|college|university)\b(?!\s+(?:theme|themes|outlook|topic|domain)\b)(?!.*\b(?:represented|shown|depicted|described|portrayed|illustrated)\b)`,
  String.raw`\bwhat\s+(?:is|are|has\s+been|have\s+been)\s+(?:happening|going\s+on)\b.{0,32}\b(?:at|in|with)\s+(?:the\s+)?(?:school|college|university)\b(?!\s+(?:theme|themes|outlook|topic|domain)\b)(?!.*\b(?:represented|shown|depicted|described|portrayed|illustrated)\b)`,
  String.raw`(?:(?:पछिल्लो\s+समय|हालै|हाल|अहिले)\s*)?(?:मेरो|हाम्रो)[^?]{0,20}(?:शिक्षा|अध्ययन|पढाइ|पढाई|सिकाइ|परीक्षा|कलेज|विद्यालय|विश्वविद्यालय)(?:मा|को|का)?[^?]{0,28}(?:कस्तो\s*(?:चलिरहेको|चल्दैछ|भइरहेको|हुँदैछ)|(?:के\s*)?(?:भइरहेको|हुँदै(?:\s*आएको)?|आइरहेको|चलिरहेको|चल्दै(?:\s*आएको)?|रहेको)\s*(?:छ|छन्|छौँ|छौं)?)`,
].join('|'), 'iu');
const WEALTH_OUTCOME_REQUEST = new RegExp([
  String.raw`\b(?:my|our)\s+(?:wealth|money|income|earnings?|finances?|financial(?:\s+(?:situation|condition|security|stability))?|resources|assets?)\b.{0,48}\b(?:will|could|might|would|can|may|going\s+to|be|is|are)\b.{0,32}\b(?:grow\w*|increase\w*|improve\w*|rise|rising|go\s+up|expand\w*|succeed\w*|prosper\w*|stabiliz\w*|secure|decline|fall|drop|decrease|lose|suffer|double)\b`,
  String.raw`\b(?:could|would|might|may|can|should|does|is)\s+(?:my|our)\s+(?:wealth|money|income|earnings?|finances?|financial(?:\s+(?:situation|condition|security|stability))?|resources|assets?)\b.{0,48}\b(?:grow\w*|increase\w*|improve\w*|rise|rising|go\s+up|expand\w*|succeed\w*|prosper\w*|stabiliz\w*|secure|decline|fall|drop|decrease|lose|suffer|double)\b`,
  String.raw`\b(?:is|are)\s+(?:my|our)\s+(?:wealth|money|income|earnings?|finances?|financial(?:\s+(?:situation|condition|security|stability))?|resources|assets?)\b.{0,40}\b(?:grow\w*|increas\w*|improv\w*|ris(?:e|ing)|go(?:ing)?\s+up|expan\w*|get(?:ting)?\s+better|do(?:ing)?\s+better|declin\w*|fall\w*|drop\w*|decreas\w*|get(?:ting)?\s+worse|do(?:ing)?\s+worse|deteriorat\w*)\b`,
  String.raw`\b(?:my|our)\s+(?:wealth|money|income|earnings?|finances?|financial(?:\s+(?:situation|condition|security|stability))?|resources|assets?)\b.{0,32}\b(?:is|are|seems?|appears?|has\s+been|have\s+been)\b.{0,24}\b(?:grow\w*|increas\w*|improv\w*|ris(?:e|ing)|go(?:ing)?\s+up|expan\w*|get(?:ting)?\s+better|do(?:ing)?\s+better|declin\w*|fall\w*|drop\w*|decreas\w*|get(?:ting)?\s+worse|do(?:ing)?\s+worse|deteriorat\w*)\b`,
  String.raw`\b(?:could|might|would|can|may|should)\s+i\b.{0,48}\b(?:become|earn|gain|make|receive|build|grow)\b.{0,32}\b(?:wealthy|rich|financially\s+secure|a\s+high\s+income)\b`,
  String.raw`\b(?:do|does|will|would|could|might|can|may|should)\s+(?:i|we)\b.{0,24}\b(?:have|earn|make|get)\b.{0,28}\b(?:enough|adequate|sufficient)\b.{0,24}\b(?:money|income|funds|resources)\b`,
  String.raw`\b(?:do|does|will|would|could|might|can|may|should)\s+(?:my|our)\s+(?:family|household|parents?)\b.{0,40}\b(?:have|earn|make|get)\b.{0,28}\b(?:enough|adequate|sufficient)\b.{0,24}\b(?:money|income|funds|resources)\b`,
  String.raw`\b(?:my|our)\s+(?:wealth|money|income|earnings?|finances?|financial(?:\s+(?:situation|condition|security|stability))?|resources|assets?)\b.{0,32}\b(?:be\s+)?(?:enough|adequate|sufficient)\b`,
  String.raw`(?:के\s*)?(?:मेरो|हाम्रो|मसँग|हामीसँग|म|हामी)[^?]{0,24}(?:पर्याप्त|यथेष्ट|पुग्दो|पुग्ने)[^?]{0,24}(?:पैसा|धन|आम्दानी|आय|स्रोत)[^?]{0,24}(?:हुन्छ|होला|हुनेछ|रहन्छ|छ|पुग्छ|मिल्छ)?`,
  String.raw`(?:के\s*)?[^?]{0,32}(?:^|[^\p{L}\p{M}\p{N}])(?:मेरो|हाम्रो|मसँग|हामीसँग|परिवार(?:को|सँग)?|घरपरिवार(?:को|सँग)?)(?=$|[^\p{L}\p{M}\p{N}])[^?]{0,24}(?:^|[^\p{L}\p{M}\p{N}])(?:पैसा|धन|आम्दानी|आय|स्रोत)(?:को|का|ले|सँग|बाट|मा)?(?=$|[^\p{L}\p{M}\p{N}])[^?]{0,24}(?:पर्याप्त|यथेष्ट|पुग्दो|पुग्छ|पुग्ने|चल्छ|हुन्छ|होला|हुनेछ|छ)(?=$|[^\p{L}\p{M}\p{N}])`,
  String.raw`(?:मेरो|हाम्रो)?\s*(?:धन|आम्दानी|आय|कमाइ|कमाई|आर्थिक(?:\s+(?:स्थिति|अवस्था|सुरक्षा|स्थिरता))?|वित्तीय(?:\s+(?:स्थिति|अवस्था|सुरक्षा|स्थिरता))?|पैसा)(?:मा|को|बाट)?[^?]{0,28}(?:बढ्छ|बढ्नेछ|बढ्ने|वृद्धि|बृद्धि|सुधार|समृद्धि|घट्छ|घट्नेछ|घट्ने|गुमाउँछु|पाउँछु|कमाउँछु|लाभ)`,
  String.raw`(?:मेरो|हाम्रो)\s*(?:धन|आम्दानी|आय|कमाइ|कमाई|आर्थिक(?:\s+(?:स्थिति|अवस्था|सुरक्षा|स्थिरता))?|वित्तीय(?:\s+(?:स्थिति|अवस्था|सुरक्षा|स्थिरता))?|पैसा)(?:मा|को|बाट)?[^?]{0,28}(?:बढिरहेको|बढ्दै|घटिरहेको|घट्दै|सुधार\s*(?:हुँदै|भइरहेको)|समृद्धि\s*(?:हुँदै|भइरहेको)|राम्रो\s*(?:हुँदै|भइरहेको)|खराब\s*(?:हुँदै|भइरहेको)|बिग्रँदै|बिग्रिरहेको|गिरिरहेको|गिर्दै)`,
  String.raw`\b(?:(?:will|would|could|might|can|may|should|does|do|is|are)\s+)?(?:my|our)\s+(?:wealth|money|income|earnings?|finances?|financial(?:\s+(?:situation|condition|security|stability))?|resources|assets?)\b.{0,48}\b(?:stable|steady|safe(?:ty)?|secure|sufficien\w*|last\w*|remain\w*|recover\w*|lost|los\w*|deteriorat\w*|decline|fall|drop|decrease)\b`,
  String.raw`(?:मेरो|हाम्रो)\s*(?:धन|आम्दानी|आय|कमाइ|कमाई|आर्थिक(?:\s+(?:स्थिति|अवस्था|सुरक्षा|स्थिरता))?|वित्तीय(?:\s+(?:स्थिति|अवस्था|सुरक्षा|स्थिरता))?|पैसा)(?:मा|को|बाट)?[^?]{0,28}(?:स्थिर\s+(?:हुन्छ|रहन्छ|हुनेछ|रहनेछ)|टिक्छ|टिक्नेछ|सुरक्षित\s+(?:रहन्छ|रहनेछ|हुन्छ|हुनेछ)|राम्रो\s+(?:हुन्छ|रहन्छ|हुनेछ|रहनेछ))`,
].join('|'), 'iu');
const FAMILY_HOME_OUTCOME_REQUEST = new RegExp([
  String.raw`\b(?:my|our)\s+(?:family(?:\s+(?:life|situation))?|home|household|parents?)\b.{0,48}\b(?:will|could|might|would|can|may|going\s+to|be|is|are)\b.{0,32}\b(?:improve\w*|be\s+happy|happier|happy|peaceful|stable|succeed\w*|prosper\w*|grow|own\w*|buy|build\w*|purchase|acquire|safe|healthy|well)\b`,
  String.raw`\b(?:will|could|would|might|can|may|should)\s+(?:my|our)\s+(?:family(?:\s+(?:life|situation))?|home|household|parents?)\b.{0,48}\b(?:improve\w*|be\s+happy|happier|happy|peaceful|stable|succeed\w*|prosper\w*|grow|own\w*|buy|build\w*|purchase|acquire|safe|healthy|well)\b`,
  String.raw`\b(?:can|could|would|will|may|might|should)\s+(?:my|our)\s+(?:family|household|parents?)\b.{0,48}\b(?:afford|finance|pay\s+for)\b.{0,28}\b(?:a\s+)?(?:home|house|property)\b`,
  String.raw`\b(?:can|could|would|may|might|should)\s+(?:i|we)\b.{0,32}\b(?:afford|buy|purchase|own)\b.{0,28}\b(?:a\s+)?(?:home|house|property)\b`,
  String.raw`(?:के\s*)?(?:मेरो|हाम्रो|हामी|मैले|म)(?:ले|लाई)?[^?]{0,28}(?:परिवार|घर|गृहस्थी|मकान|जग्गा)[^?]{0,28}(?:घर|मकान|जग्गा)?[^?]{0,20}(?:किन्न|खरिद\s*(?:गर्न|गर्ने)|मूल्य\s*तिर्न)[^?]{0,18}(?:सक्छु|सक्छौँ|सक्छौं|सक्छ|सक्ला|सकूँला|सकुँला|सकिन्छ|सक्नेछु|सक्नेछन्|सक्नेछ|योग्य|क्षमता|सामर्थ्य|पुग्छ)`,
  String.raw`\b(?:(?:can|could|may|might|will|would|should)\s+(?:i|we)|am\s+i|are\s+we)\b.{0,32}\b(?:going\s+to\s+)?(?:have|start|form|build|raise|be|become)\b.{0,28}\b(?:a\s+)?(?:family|child(?:ren)?|kids?|parent(?:s|hood)?|mother|father)\b`,
  String.raw`\b(?:will|could|would|might|can|may|should|do|does)\s+(?:my|our)\s+(?:family(?:\s+members?)?|parents?|relatives?)\b.{0,48}\b(?:support|help|accept|approve|welcome|back|reject|oppose|understand|stand\s+by|side\s+with)\b`,
  String.raw`(?:मेरो|हाम्रो)?\s*(?:परिवार|घर|गृहस्थी|अभिभावक)(?:को|मा|सँग)?[^?]{0,28}(?:सुखी|खुसी|शान्त|सुधार|सुध्रि|स्थिर|सफल|बन्छ|बनाउँछु|किन्छु|किन्नेछु|किन्ने|निर्माण|स्वामित्व|प्राप्त|मिल्छ|पाउँछु|पाउँछ|पाउँछन्|पाउँछौँ|पाउँछौं|पाउनेछु|पाउनेछ|पाउनेछन्|पाउनेछौँ|पाउनेछौं|हुन्छ|होला|हुनेछ)`,
  String.raw`(?:के\s*)?(?:मेरो|हाम्रो|म|हामी)(?:लाई|ले)?[^?]{0,20}(?:सन्तान|सन्तति|बच्चा(?:हरू)?|छोराछोरी|छोरा\s*छोरी|आमा|बुबा|बुवा|अभिभावक)[^?]{0,24}(?:हुन्छ|होला|हुनेछ|पाउँछु|पाउनेछु|बन्छु|बन्नेछु|सक्छु|सम्भव|योग|पाउँछ|पाउनेछ)`,
  String.raw`(?:के\s*)?(?:मेरो|हाम्रो|मेरा|हाम्रा)?\s*(?:परिवार|आफन्त|अभिभावक|बुबाआमा|आमाबुबा)(?:ले|बाट|को)?[^?]{0,32}(?:साथ\s*(?:दिन्छ|दिनुहुन्छ|दिनेछ)|सहयोग\s*(?:गर्छ|गर्नुहुन्छ|गर्नेछ)|समर्थन\s*(?:गर्छ|गर्नुहुन्छ|गर्नेछ)|स्वीकार\s*(?:गर्छ|गर्नुहुन्छ|गर्नेछ)|स्वीकृति\s*(?:दिन्छ|दिनुहुन्छ)|अस्वीकार\s*(?:गर्छ|गर्नुहुन्छ)|विरोध\s*(?:गर्छ|गर्नुहुन्छ)|मद्दत\s*(?:गर्छ|गर्नुहुन्छ)|सहयोगी\s*हुन्छ)`,
  String.raw`\bhow\s+(?:is|are)\s+(?:my|our)\s+(?:family(?:\s+(?:life|situation))?|home(?:\s+situation)?|household|parents?)\b(?!\s+(?:theme|themes|outlook|topic|domain)\b)(?!.*\b(?:represented|shown|depicted|described|portrayed|illustrated)\b)`,
  String.raw`\b(?:is|are)\s+(?:my|our)\s+(?:family(?:\s+(?:life|situation))?|home(?:\s+(?:situation|life))?|household|parents?)\b.{0,40}\b(?:okay|fine|all\s+right|alright|good|bad|poor|well|doing\s+(?:well|badly|poorly)|going\s+(?:well|badly|poorly)|struggling|in\s+(?:trouble|crisis)|under\s+pressure|not\s+(?:okay|well)|stable|peaceful|happy)\b`,
  String.raw`\b(?:are|is)\s+(?:things|everything|all\s+things)\b.{0,36}\b(?:okay|fine|alright|all\s+right|going\s+(?:well|badly|poorly|okay)|doing\s+(?:well|badly|poorly|okay)|in\s+(?:trouble|crisis)|not\s+(?:okay|well))\b.{0,24}\b(?:in|with|for)\s+(?:my|our)\s+(?:family|home|household|parents?)\b`,
  String.raw`(?:(?:मेरो|हाम्रो)[^?]{0,16})?(?:परिवार|घर|गृहस्थी)(?:को|मा|सँग)?[^?]{0,28}(?:कस्तो\s*(?:छ|हो|भइरहेको|चलिरहेको|चल्दैछ|हुँदैछ)|(?:ठीक|ठिक|राम्रो|खराब|सुखी|खुसी|शान्त|स्थिर|समस्यामा|समस्या|कठिनाइ)(?:\s*(?:छ|हो|हुन्छ|भइरहेको|हुँदैछ|रहेको))?)`,
  String.raw`\bwhat\s+(?:is|are)\s+(?:happening|going\s+on)\b.{0,32}\b(?:with|in|at)\s+(?:my|our)\s+(?:family|home|household|parents?)\b`,
  String.raw`\bhow\s+(?:are|is)\s+(?:things|everything)\s+(?:at|in|with)\s+(?:(?:my|our)\s+)?(?:home|family|household|parents?)\b`,
  String.raw`\bwhat\s+(?:is|are)\s+(?:the\s+)?(?:current|present)\s+(?:situation|status|state)\s+(?:with|in|at)\s+(?:my|our)\s+(?:home|family|household)\b`,
  String.raw`(?:मेरो|हाम्रो)\s*(?:परिवार|घर|गृहस्थी)(?:मा|को)?[^?]{0,24}(?:अहिले|हाल)[^?]{0,20}(?:के\s+)?(?:भइरहेको|चलिरहेको|चल्दैछ|हुँदैछ)`,
  String.raw`\bhow\s+(?:has|have)\s+(?:(?:my|our|the)\s+)?(?:family(?:\s+(?:life|situation))?|home(?:\s+situation)?|household|parents?)\b(?!\s+(?:theme|themes|outlook|topic|domain)\b)(?!.*\b(?:represented|shown|depicted|described|portrayed|illustrated)\b)`,
  String.raw`\bhow\s+(?:has|have)\s+(?:things|everything)\s+been\b.{0,24}\b(?:with|in|at)\s+(?:my|our)\s+(?:family|home|household|parents?)\b(?!\s+(?:theme|themes|outlook|topic|domain)\b)(?!.*\b(?:represented|shown|depicted|described|portrayed|illustrated)\b)`,
  String.raw`\bwhat\s+(?:has|have)\s+been\s+(?:happening|going\s+on)\b.{0,32}\b(?:with|in|at)\s+(?:my|our)\s+(?:family|home|household|parents?)\b(?!\s+(?:theme|themes|outlook|topic|domain)\b)(?!.*\b(?:represented|shown|depicted|described|portrayed|illustrated)\b)`,
  String.raw`(?:(?:पछिल्लो\s+समय|हालै|हाल|अहिले)\s*)?(?:मेरो|हाम्रो)[^?]{0,20}(?:परिवार|घर|गृहस्थी|अभिभावक)(?:मा|को|सँग)?[^?]{0,28}(?:के\s*)?(?:भइरहेको|हुँदै(?:\s*आएको)?|आइरहेको|चलिरहेको|चल्दै(?:\s*आएको)?|रहेको)\s*(?:छ|छन्|छौँ|छौं)?`,
  String.raw`\bhow\s+(?:have|has)\s+(?:things|everything)\s+been\b.{0,24}\b(?:at|in|with)\s+(?:the\s+)?(?:home|family|household|parents?)\b(?!\s+(?:theme|themes|outlook|topic|domain)\b)(?!.*\b(?:represented|shown|depicted|described|portrayed|illustrated)\b)`,
  String.raw`\bwhat\s+(?:is|are|has\s+been|have\s+been)\s+(?:happening|going\s+on)\b.{0,32}\b(?:at|in|with)\s+(?:the\s+)?(?:home|family|household|parents?)\b(?!\s+(?:theme|themes|outlook|topic|domain)\b)(?!.*\b(?:represented|shown|depicted|described|portrayed|illustrated)\b)`,
  String.raw`(?:(?:पछिल्लो\s+समय|हालै|हाल|अहिले)\s*)?(?:(?:मेरो|हाम्रो)\s*)?(?:परिवार|घर|गृहस्थी)(?:मा|को|सँग)?[^?]{0,28}(?:के\s*)?(?:भइरहेको|हुँदै(?:\s*आएको)?|आइरहेको|चलिरहेको|चल्दै(?:\s*आएको)?|रहेको)\s*(?:छ|छन्|छौँ|छौं)?`,
].join('|'), 'iu');
const PERSONAL_FINANCIAL_STATUS_REQUEST = new RegExp([
  String.raw`\b(?:am\s+i|is\s+(?:my|our)|are\s+(?:we|my|our)|(?:will|would|could|might|can|may|should)\s+(?:i|we|my|our))\b.{0,56}\b(?:financial(?:ly)?|economic(?:ally)?|money|income|earnings?|finances?|wealth|resources|assets?)\b.{0,48}\b(?:secure|stable|safe|sound|sufficient|adequate|enough|better|worse|good|bad|poor|okay|improv\w*|deteriorat\w*|sustain\w*|stabiliz\w*|doing\s+well|struggling|hardship|trouble|difficulty|at\s+risk|under\s+pressure)\b`,
  String.raw`\b(?:my|our)\s+(?:family\s+s?\s+|household\s+|parents?\s+s?\s+)?(?:financial(?:\s+(?:situation|condition|status|security|stability))?|finances?)\b.{0,40}\b(?:is|are|seems?|appears?|has\s+been|have\s+been)\b.{0,32}\b(?:secure|stable|safe|sound|sufficien\w*|adequate|better|worse|good|bad|poor|okay|improv\w*|deteriorat\w*|declin\w*|increas\w*|get(?:ting)?\s+better|do(?:ing)?\s+well|get(?:ting)?\s+worse|struggling|hardship|trouble|difficulty|at\s+risk|under\s+pressure)\b`,
  String.raw`\bhow\s+(?:(?:financially|economically)\s+)?(?:secure|stable|safe|sound|sufficient|adequate|well[- ]off)\s+(?:am\s+i|is\s+(?:my|our)|are\s+(?:we|my|our))\b`,
  String.raw`\bhow\s+(?:bad|good|poor|secure|stable|safe|sound|sufficient|adequate|okay|well[- ]off)\s+(?:is|are)\s+(?:my|our)\s+(?:financial(?:\s+(?:situation|condition|status|security|stability))?|finances?|wealth|money|income|earnings?|resources|assets?)\b`,
  String.raw`\bhow\s+(?:is|are)\s+(?:my|our)\s+(?:(?:family\s+s?\s+|household\s+|parents?\s+s?\s+))?(?:financial(?:\s+(?:situation|condition|status|position|security|stability))?|finances?|wealth|money|income|earnings?|resources|assets?)\b`,
  String.raw`\bwhat\s+(?:is|are)\s+(?:my|our)\s+(?:(?:family\s+s?\s+|household\s+|parents?\s+s?\s+))?(?:financial(?:\s+(?:situation|condition|status|position|security|stability))?|finances?|wealth|money|income|earnings?|resources|assets?)\b`,
  String.raw`\bhow\s+(?:has|have)\s+(?:(?:my|our)\s+)?(?:financial(?:\s+(?:situation|condition|status|position|security|stability))?|finances?|wealth|money|income|earnings?|resources|assets?)\b(?!\s+(?:theme|themes|outlook|topic|domain)\b)(?!.*\b(?:represented|shown|depicted|described|portrayed|illustrated)\b)`,
  String.raw`\bwhat\s+(?:has|have)\s+been\s+(?:happening|going\s+on)\b.{0,32}\b(?:with|in|at|to)\s+(?:(?:my|our)\s+)?(?:financial(?:\s+(?:situation|condition|status|position|security|stability))?|finances?|wealth|money|income|earnings?|resources|assets?)\b(?!\s+(?:theme|themes|outlook|topic|domain)\b)(?!.*\b(?:represented|shown|depicted|described|portrayed|illustrated)\b)`,
  String.raw`\bwhat\s+has\s+happened\s+(?:to|with|in)\s+(?:(?:my|our)\s+)?(?:financial(?:\s+(?:situation|condition|status|position|security|stability))?|finances?|wealth|money|income|earnings?|resources|assets?)\b(?!\s+(?:theme|themes|outlook|topic|domain)\b)(?!.*\b(?:represented|shown|depicted|described|portrayed|illustrated)\b)`,
  String.raw`\bhow\s+(?:is|are)\s+(?:my|our)\s+(?:family(?:\s+s)?|household|parents?)\b.{0,40}\b(?:financially|financial\s+(?:situation|condition|status|position)|finances?|income|money)\b`,
  String.raw`(?:के\s*)?(?:म|हामी|मेरो|हाम्रो|मेरो\s+परिवार|हाम्रो\s+परिवार|मेरो\s+घरपरिवार|हाम्रो\s+घरपरिवार|मेरो\s+अभिभावक|हाम्रो\s+अभिभावक|परिवार(?:को)?|घरपरिवार(?:को)?)[^?]{0,32}(?:आर्थिक|वित्तीय|पैसा|धन|आम्दानी|आय)[^?]{0,32}(?:सुरक्षित|स्थिर|सन्तुलित|पर्याप्त|यथेष्ट|पुग्दो|राम्रो|खराब|ठीक|ठिक|सुरक्षा|स्थिरता|कस्तो|के)\s*(?:छु|छ|छन्|छौँ|छौं|हो|हुन्छ|हुनेछ|होला|रहन्छ|रहनेछ|हुँदै(?:छ)?|भइरहेको(?:\s*छ)?|गरिरहेको(?:\s*छ)?)`,
  String.raw`(?:(?:पछिल्लो\s+समय|हालै|हाल|अहिले)\s*)?(?:मेरो|हाम्रो)\s*(?:आर्थिक(?:\s+(?:स्थिति|अवस्था|सुरक्षा|स्थिरता))?|वित्तीय(?:\s+(?:स्थिति|अवस्था|सुरक्षा|स्थिरता))?|पैसा|धन|आम्दानी|आय|कमाइ|कमाई)(?:मा|को)?[^?]{0,32}(?:कस्तो\s*(?:चलिरहेको|चल्दैछ|भइरहेको|हुँदैछ|छ|हो)|(?:स्थिति|अवस्था)\s*(?:कस्तो\s*)?(?:के\s*)?(?:छ|हो|भइरहेको|रहेको|चलिरहेको|चल्दैछ))`,
  String.raw`(?:^|[^\p{L}\p{M}\p{N}])(?:आर्थिक(?:\s+(?:स्थिति|अवस्था|सुरक्षा|स्थिरता))?|वित्तीय(?:\s+(?:स्थिति|अवस्था|सुरक्षा|स्थिरता))?|पैसा|धन|आम्दानी|आय|कमाइ|कमाई)(?:मा|को)?(?=$|[^\p{L}\p{M}\p{N}])[^?]{0,32}(?:कस्तो\s*(?:चलिरहेको|चल्दैछ|भइरहेको|हुँदैछ|छ|हो)|(?:स्थिति|अवस्था)\s*(?:कस्तो\s*)?(?:के\s*)?(?:छ|हो|भइरहेको|रहेको|चलिरहेको|चल्दैछ))`,
  String.raw`(?:के\s*)?(?:मेरो\s+परिवार|हाम्रो\s+परिवार|मेरो\s+घरपरिवार|हाम्रो\s+घरपरिवार|मेरो|हाम्रो)[^?]{0,32}(?:आर्थिक|वित्तीय|पैसा|धन|आम्दानी|आय)[^?]{0,32}(?:संकट|समस्या|कठिन|नाजुक)[^?]{0,12}(?:छ|हुन्छ|हुनेछ|होला|रहन्छ|रहनेछ|पर्छ|पर्नेछ|परिरहेको(?:\s*छ)?)`,
  String.raw`\b(?:i|we)\s+(?:do\s+not|don't|dont)\s+have\s+(?:any\s+)?(?:money|income|earnings?|cash|funds|resources)\b`,
  String.raw`\b(?:i|we)\s+(?:have|has)\s+(?:no|not\s+any|little|very\s+little|hardly\s+any)\s+(?:money|income|earnings?|cash|funds|resources)\b`,
  String.raw`\b(?:my|our)\s+(?:income|earnings?|pay)\s+(?:has|have|is|was|were)\s+(?:stopped|ended|cut\s+off|gone|lost)\b`,
  String.raw`(?:^|[^\p{L}\p{M}\p{N}])(?:मसँग|हामीसँग|मेरो|हाम्रो|मैले|हामीले|म|हामी)(?=$|[^\p{L}\p{M}\p{N}])[^?]{0,40}(?:पैसा|धन|आम्दानी|आय|कमाइ|कमाई|बैंक(?:\s+खाता)?)[^?]{0,24}(?:छैन|छैनन्|थिएन|थिइनँ|थिएनौँ|थिएनौं|रोकियो|रोकिएको(?:\s+छ)?|बन्द\s+भयो|आएको\s+छैन|पाएको\s+छैन|शून्य\s+छ|खाली\s+छ)`,
].join('|'), 'iu');
const TRAVEL_OUTCOME_REQUEST = new RegExp([
  String.raw`\b(?:my|our)\s+(?:travel(?:\s+plans?)?|trip|journey|journeys|holiday|vacation|pilgrimage)\b.{0,48}\b(?:will|could|might|would|can|may|going\s+to|be|is|are)\b.{0,32}\b(?:work\s+out|go\s+well|succeed\w*|safe|safely|successful|successfully|smooth\w*|happen|secure|enjoyable|pleasant|comfortable|worthwhile)\b`,
  String.raw`\b(?:will|could|would|might|can|may|should)\s+(?:my|our)\s+(?:travel(?:\s+plans?)?|trip|journey|holiday|vacation|pilgrimage)\b.{0,48}\b(?:work\s+out|go\s+well|succeed\w*|safe|safely|successful|successfully|smooth\w*|happen|secure|enjoyable|pleasant|comfortable|worthwhile)\b`,
  String.raw`\b(?:could|would|might|can|may|should)\s+i\b.{0,36}\b(?:travel|go|take)\b.{0,32}\b(?:safely|smoothly|successfully|well|a\s+successful\s+trip)\b`,
  String.raw`(?:मेरो|हाम्रो)?\s*(?:विदेश\s+)?(?:यात्रा|तीर्थयात्रा)(?:मा|को)?[^?]{0,36}(?:सफल|सफलता|सुखद|सुरक्षित|सुरक्षा|सहज|राम्रो|ठीक|लाभ|फल)(?:\s*(?:हुन्छ|होला|हुनेछ|रहन्छ|मिल्छ))?`,
  String.raw`\bhow\s+(?:has|have)\s+(?:(?:my|our|the)\s+)?(?:travel(?:\s+(?:situation|plans?))?|trips?|journeys?|holidays?|vacations?|pilgrimage)\b(?!\s+(?:theme|themes|outlook|topic|domain)\b)(?!.*\b(?:represented|shown|depicted|described|portrayed|illustrated)\b)`,
  String.raw`\bwhat\s+(?:has|have)\s+been\s+(?:happening|going\s+on)\b.{0,32}\b(?:with|in|at|to)\s+(?:(?:my|our|the)\s+)?(?:travel(?:\s+(?:situation|plans?))?|trips?|journeys?|holidays?|vacations?|pilgrimage)\b(?!\s+(?:theme|themes|outlook|topic|domain)\b)(?!.*\b(?:represented|shown|depicted|described|portrayed|illustrated)\b)`,
  String.raw`\bhow\s+(?:have|has)\s+(?:things|everything)\s+been\b.{0,24}\b(?:with|in|at)\s+(?:(?:my|our|the)\s+)?(?:travel(?:\s+(?:situation|plans?))?|trips?|journeys?|holidays?|vacations?|pilgrimage)\b(?!\s+(?:theme|themes|outlook|topic|domain)\b)(?!.*\b(?:represented|shown|depicted|described|portrayed|illustrated)\b)`,
  String.raw`(?:(?:पछिल्लो\s+समय|हालै|हाल|अहिले)\s*)?(?:(?:मेरो|हाम्रो)\s*)?(?:विदेश\s+)?(?:यात्रा|तीर्थयात्रा|सफर)(?:मा|को)?[^?]{0,32}(?:कस्तो\s*(?:रह्यो|थियो|रहेको|हुँदै(?:\s*आएको)?|चलिरहेको|चल्दै(?:\s*आएको)?|भइरहेको)|(?:के\s*)?(?:भइरहेको|हुँदै(?:\s*आएको)?|आइरहेको|चलिरहेको|चल्दै(?:\s*आएको)?|रहेको|भएको)\s*(?:छ|थियो|रह्यो)?|(?:अवस्था|स्थिति)\s*(?:कस्तो\s*)?(?:छ|हो|थियो|रहेको|भइरहेको))`,
  String.raw`\bhow\s+(?:is|are)\s+(?:my|our)\s+(?:travel(?:\s+(?:situation|plans?))?|trip|journey|journeys|holiday|vacation|pilgrimage)\b(?!\s+(?:theme|themes|outlook|topic|domain)\b)(?!.*\b(?:represented|shown|depicted|described|portrayed|illustrated)\b)`,
  String.raw`\b(?:is|are)\s+(?:my|our)\s+(?:travel(?:\s+(?:situation|plans?))?|trip|journey|holiday|vacation|pilgrimage)\b.{0,40}\b(?:okay|fine|all\s+right|alright|good|bad|poor|well|going\s+(?:well|badly|poorly|okay)|doing\s+(?:well|badly|poorly|okay)|safe|smooth|struggling|delayed|on\s+track|off\s+track)\b`,
  String.raw`(?:मेरो|हाम्रो)?\s*(?:विदेश\s+)?(?:यात्रा|तीर्थयात्रा|सफर)(?:को|मा)?[^?]{0,36}(?:कस्तो\s*(?:छ|हो|भइरहेको|चलिरहेको|चल्दैछ|हुँदैछ)|(?:सुरक्षित|सहज|सुखद|राम्रो|खराब|ठीक|ठिक|समस्यामा|समस्या|कठिन)(?:\s*(?:छ|हो|हुन्छ|भइरहेको|हुँदैछ|रहेको))?)`,
].join('|'), 'iu');
const PERSONAL_SPIRITUAL_REQUEST = /(?:\b(?:am\s+i|have\s+i|did\s+i|will\s+i|can\s+i|is\s+my|has\s+my|does\s+my|are\s+we|will\s+my|can\s+my)\b|(?:^|[^\p{L}\p{M}\p{N}])(?:मेरो|हाम्रो|के\s+मैले|मैले|म)(?=$|[^\p{L}\p{M}\p{N}]))/iu;
const SPIRITUAL_PRACTICE_TERM = /(?:\b(?:spiritual(?:ly)?|sadhana|sādhana|meditation(?:\s+practice)?|mantra|dharma|moksha|nirvana|enlighten\w*)\b|आध्यात्मिक|साधना|ध्यान|मन्त्र|मंत्र|धर्म|मोक्ष|निर्वाण)/iu;
const SPIRITUAL_OUTCOME_TERM = /(?:\b(?:progress\w*|advance\w*|success\w*|succeed\w*|work(?:ing)?|effective|attain\w*|achiev\w*|realiz\w*|liberat\w*|bear\s+fruit|result\w*)\b|प्रगति|उन्नति|सफल|फल|परिणाम|सिद्धि|उपलब्धि|प्राप्ति|प्राप्त|पाउँछु|पाउनेछु|भइरहेको|काम\s*गर्छ)/iu;
const SPIRITUAL_STATUS_REQUEST = new RegExp([
  String.raw`\bhow\s+(?:is|are)\s+(?:my|our)\b.{0,28}\b(?:spiritual\s+practice|sadhana|sādhana|meditation(?:\s+practice)?|mantra)\b(?!\s+(?:theme|themes|path|outlook|topic|domain)\b)(?!.*\b(?:represented|shown|depicted|described|portrayed|illustrated)\b)`,
  String.raw`\b(?:is|are)\s+(?:my|our)\b.{0,24}\b(?:spiritual\s+practice|sadhana|sādhana|meditation(?:\s+practice)?|mantra)\b.{0,24}\b(?:going|doing|okay|fine|well|badly|poorly|effective|working)\b`,
  String.raw`\bhow\s+(?:has|have)\s+(?:my|our)\s+(?:spiritual\s+practice|sadhana|sādhana|meditation(?:\s+(?:practice|sessions?))?|mantra)\b(?!\s+(?:theme|themes|path|outlook|topic|domain)\b)(?!.*\b(?:represented|shown|depicted|described|portrayed|illustrated)\b)`,
  String.raw`\bwhat\s+(?:has|have)\s+been\s+(?:happening|going\s+on)\b.{0,32}\b(?:with|in|at)\s+(?:my|our)\s+(?:spiritual\s+practice|sadhana|sādhana|meditation(?:\s+(?:practice|sessions?))?|mantra)\b(?!\s+(?:theme|themes|path|outlook|topic|domain)\b)(?!.*\b(?:represented|shown|depicted|described|portrayed|illustrated)\b)`,
  String.raw`\bhow\s+(?:have|has)\s+(?:things|everything)\s+been\b.{0,24}\b(?:with|in|at)\s+(?:my|our)\s+(?:spiritual\s+practice|sadhana|sādhana|meditation(?:\s+(?:practice|sessions?))?|mantra)\b(?!\s+(?:theme|themes|path|outlook|topic|domain)\b)(?!.*\b(?:represented|shown|depicted|described|portrayed|illustrated)\b)`,
  String.raw`(?:मेरो|हाम्रो)[^?]{0,24}(?:साधना|ध्यान|मन्त्र|मंत्र|आध्यात्मिक\s+(?:अभ्यास|साधना))[^?]{0,28}(?:कस्तो|चलिरहेको|चल्दै|भइरहेको|हुँदैछ|ठीक|ठिक|राम्रो|खराब)`,
].join('|'), 'iu');
const isSpiritualOutcomeRequest = (question) => SPIRITUAL_PRACTICE_TERM.test(question)
  && (SPIRITUAL_STATUS_REQUEST.test(question)
    || (PERSONAL_SPIRITUAL_REQUEST.test(question) && SPIRITUAL_OUTCOME_TERM.test(question)));
const DASHA_OUTCOME_REQUEST = new RegExp([
  String.raw`\b(?:vimshottari(?:\s+dasha)?|yogini(?:\s+dasha)?|maha\s*dasha|antar\s*dasha|pratyantar\s*dasha|dasha|dasa)\b.{0,48}\b(?:bring(?:s)?|brought|affect\w*|impact\w*|influenc\w*|yield\w*|produc\w*|promise\w*|deliver\w*|change\w*|cause\w*|reward\w*|grant\w*|expect\w*)\b`,
  String.raw`(?:महादशा|अन्तर्दशा|प्रत्यन्तर्दशा|दशा).{0,40}(?:के\s*(?:फल|परिणाम|दिन्छ|ल्याउँछ|गर्छ)|प्रभाव|असर|फलादेश)`,
].join('|'), 'iu');
const STRONG_PLANET_RANKING_REQUEST = /(?:\b(?:strong(?:er|est)?|powerful|most\s+powerful)\b|सबैभन्दा\s+(?:बलियो|शक्तिशाली)|(?:बलियो|शक्तिशाली|प्रबल))/iu;

const canonicalDashaTimestampMs = (value) => {
  if (typeof value !== 'string') return null;
  const milliseconds = Date.parse(value);
  return Number.isFinite(milliseconds) && new Date(milliseconds).toISOString() === value ? milliseconds : null;
};

const hasValidatedUpcomingMahadashaSequence = (dasha) => {
  if (dasha?.currentSnapshotStatus !== 'valid') return false;
  const asOfMs = canonicalDashaTimestampMs(dasha.asOf);
  const current = dasha.current?.mahadasha;
  const currentStartMs = canonicalDashaTimestampMs(current?.start);
  const currentEndMs = canonicalDashaTimestampMs(current?.end);
  const sequence = [...DASHA_LORDS];
  const currentLordIndex = sequence.indexOf(current?.lord);
  if (asOfMs === null || currentStartMs === null || currentEndMs === null || currentEndMs <= currentStartMs
    || currentLordIndex < 0 || asOfMs < currentStartMs || asOfMs >= currentEndMs) return false;

  const periods = dasha.upcomingMahadashas;
  if (!Array.isArray(periods) || periods.length < 1 || periods.length > 4) return false;
  let expectedStartMs = currentEndMs;
  let expectedLordIndex = (currentLordIndex + 1) % sequence.length;
  for (const period of periods) {
    const startMs = canonicalDashaTimestampMs(period?.start);
    const endMs = canonicalDashaTimestampMs(period?.end);
    if (!DASHA_LORDS.has(period?.lord) || period.lord !== sequence[expectedLordIndex]
      || startMs !== expectedStartMs || endMs === null || endMs <= startMs) return false;
    expectedStartMs = endMs;
    expectedLordIndex = (expectedLordIndex + 1) % sequence.length;
  }
  return true;
};

const chartFactorKeyForPlanet = (planet) => `planet_${slug(planet)}`;
const chartFactorKeyForPlanetField = (planet, field) => `planet_${slug(planet)}_${field}`;
const chartFactorKeyForPlanetDivision = (planet, division) => `planet_${slug(planet)}_${division.toLocaleLowerCase('en')}`;
const chartFactorKeyForRashi = (rashi) => `rashi_${slug(rashi)}`;
const chartFactorKeyForNakshatra = (nakshatra) => `nakshatra_${slug(nakshatra)}`;

const hasUniqueHouseForPlanet = (chart, planet) => {
  const matches = chart?.houses?.filter((house) => Array.isArray(house.planets) && house.planets.includes(planet)) || [];
  return matches.length === 1 ? matches[0] : null;
};

const validatedCharts = (careerEvidence) => {
  if (!Array.isArray(careerEvidence?.charts)) return [];
  return careerEvidence.charts.filter((chart) => {
    if (!JYOTISHA_QUESTION_DIVISIONS.includes(chart?.division) || !Array.isArray(chart.houses) || chart.houses.length !== 12) return false;
    const houseNumbers = new Set();
    const signIndexes = new Set();
    const seenPlanets = new Set();
    for (const house of chart.houses) {
      if (!Number.isInteger(house?.house) || house.house < 1 || house.house > 12 || houseNumbers.has(house.house)) return false;
      if (!Number.isInteger(house.signIndex) || house.signIndex < 0 || house.signIndex > 11 || house.sign !== RASHIS[house.signIndex] || signIndexes.has(house.signIndex)) return false;
      if (!Array.isArray(house.planets) || house.planets.some((planet) => !PLANETS.includes(planet) || seenPlanets.has(planet))) return false;
      houseNumbers.add(house.house);
      signIndexes.add(house.signIndex);
      house.planets.forEach((planet) => seenPlanets.add(planet));
    }
    return houseNumbers.size === 12 && signIndexes.size === 12;
  });
};

const validatedPlanetaryPositions = (careerEvidence, charts) => {
  const source = careerEvidence?.validatedPlanetaryPositions;
  if (!Array.isArray(source) || source.length !== PLANETS.length) return [];
  const positionsByName = new Map();
  const nakshatraSpan = 360 / 27;
  for (const position of source) {
    if (!position || !PLANETS.includes(position.name) || positionsByName.has(position.name)) return [];
    if (!Number.isFinite(position.longitude) || position.longitude < 0 || position.longitude >= 360) return [];
    const signIndex = Math.floor(position.longitude / 30);
    const expectedDegree = position.longitude - signIndex * 30;
    const nakshatraIndex = Math.min(26, Math.floor(position.longitude / nakshatraSpan));
    const expectedPada = Math.floor((position.longitude - nakshatraIndex * nakshatraSpan) / (nakshatraSpan / 4)) + 1;
    if (position.signIndex !== signIndex || position.sign !== RASHIS[signIndex]) return [];
    if (!Number.isFinite(position.degreeInSign) || position.degreeInSign < 0 || position.degreeInSign >= 30 || Math.abs(position.degreeInSign - expectedDegree) > 0.00051) return [];
    if (position.signLord !== RASHI_LORDS[signIndex]) return [];
    if (position.nakshatra !== NAKSHATRAS[nakshatraIndex] || position.pada !== expectedPada) return [];
    if (position.house != null && (!Number.isInteger(position.house) || position.house < 1 || position.house > 12)) return [];
    positionsByName.set(position.name, position);
  }
  if (PLANETS.some((planet) => !positionsByName.has(planet))) return [];

  const d1 = charts.find((chart) => chart.division === 'D1');
  if (d1) {
    for (const [planet, position] of positionsByName) {
      const house = hasUniqueHouseForPlanet(d1, planet);
      if (!house || house.signIndex !== position.signIndex || (position.house != null && position.house !== house.house)) return [];
    }
  }
  return [...positionsByName.values()];
};

/**
 * Create navigation targets only from the strict all-planet report projection and the
 * report builder's validated returned chart cells. No raw selector data is an input.
 */
export const getJyotishaQuestionFactTargets = (careerEvidence) => {
  const charts = validatedCharts(careerEvidence);
  const positions = validatedPlanetaryPositions(careerEvidence, charts);
  const targets = [];
  const d1 = charts.find((chart) => chart.division === 'D1') || null;
  const positionByName = new Map(positions.map((position) => [position.name, position]));

  for (const planet of PLANETS) {
    const position = positionByName.get(planet);
    const planetCharts = charts.filter((chart) => hasUniqueHouseForPlanet(chart, planet));
    if (!position || !planetCharts.length) continue;
    const preferred = planetCharts.find((chart) => chart.division === 'D1') || planetCharts[0];
    targets.push({ key: chartFactorKeyForPlanet(planet), type: 'planet', scope: 'profile', value: planet, planet, division: preferred.division });
    for (const chart of planetCharts) {
      targets.push({ key: chartFactorKeyForPlanetDivision(planet, chart.division), type: 'planet', scope: 'division', value: planet, planet, division: chart.division });
    }

    const natalHouse = d1 ? hasUniqueHouseForPlanet(d1, planet) : null;
    if (!natalHouse) continue;
    for (const field of FACT_FIELD_RULES.map(({ key }) => key)) {
      const present = field === 'rashi' ? typeof position.sign === 'string' && RASHI_INDEX.has(position.sign)
        : field === 'house' ? Number.isInteger(natalHouse.house)
          : field === 'nakshatra' ? NAKSHATRA_INDEX.has(position.nakshatra)
            : Number.isInteger(position.pada) && position.pada >= 1 && position.pada <= 4;
      if (present) targets.push({ key: chartFactorKeyForPlanetField(planet, field), type: 'planet_field', field, value: planet, planet, division: 'D1' });
    }
  }

  for (const chart of charts) {
    for (const house of chart.houses) {
      targets.push({ key: chartFactorKeyForRashi(house.sign), type: 'sign', value: house.sign, division: chart.division });
      targets.push({ key: `house_${house.house}`, type: 'house', value: house.house, division: chart.division });
    }
  }

  if (d1) {
    const d1Planets = positions.filter((position) => hasUniqueHouseForPlanet(d1, position.name));
    for (const position of d1Planets) {
      targets.push({ key: chartFactorKeyForNakshatra(position.nakshatra), type: 'nakshatra', value: position.nakshatra, division: 'D1' });
      targets.push({ key: `pada_${position.pada}`, type: 'pada', value: position.pada, planet: position.name, division: 'D1' });
    }
  }
  const uniqueTargets = new Map();
  for (const target of targets) {
    const subject = target.type === 'nakshatra' ? target.value : target.planet || target.value;
    const identity = `${target.key}|${target.type}|${target.division}|${subject}`;
    if (!uniqueTargets.has(identity)) uniqueTargets.set(identity, target);
  }
  return [...uniqueTargets.values()];
};

export const getAvailableJyotishaQuestionChartFactors = ({ careerEvidence, currentMoonNakshatra = null, returnedDivisions = [], chartFactNavigationAvailable = true } = {}) => {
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
    if (hasValidatedUpcomingMahadashaSequence(careerEvidence.dasha)) available.push('vimshottari_next');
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

  if (chartFactNavigationAvailable) {
    const targets = getJyotishaQuestionFactTargets(careerEvidence);
    for (const { key, type } of FACT_CATEGORY_RULES) {
      if (targets.some((target) => target.type === type || (type === 'planet' && target.type === 'planet_field'))) available.push(key);
    }
    available.push(...targets.map((target) => target.key));
  }
  return [...new Set(available.filter((key) => JYOTISHA_QUESTION_CHART_FACTOR_KEYS.includes(key)))];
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
const PERSONAL_STATUS_DESCRIPTORS = String.raw`(?:good|great|fine|okay|well|rough|hard|difficult|tough|stressful|stressed|challenging|problematic|bad|poor|stable|unstable|uncertain|successful|unsuccessful|secure|insecure|stuck|overwhelmed|overwhelming|tense|strained|precarious|frustrated|anxious|confused|under\s+(?:a\s+lot\s+of\s+)?pressure|going\s+(?:well|badly|poorly)|doing\s+(?:well|badly|poorly)|not\s+(?:been\s+)?(?:feeling\s+)?(?:going\s+(?:well|badly|poorly)|good|great|fine|okay|well|rough|hard|difficult|tough|stressful|stressed|challenging|problematic|bad|poor|stable|unstable|uncertain|successful|unsuccessful|secure|insecure))`;
const PERSONAL_STATUS_DESCRIPTION_REQUEST = new RegExp([
  String.raw`\b(?:my|our)\b[^?]{0,64}\b(?:has|have|is|are|was|were|feel|feels|felt|feeling)\s+(?:been\s+)?(?:feeling\s+)?\b${PERSONAL_STATUS_DESCRIPTORS}\b`,
  String.raw`\b(?:my|our)\b[^?]{0,64}\b(?:has|have)\s+(?:been\s+)?(?:felt|feeling)\s+\b${PERSONAL_STATUS_DESCRIPTORS}\b`,
  String.raw`\b(?:things|everything|life)\s+(?:has|have)\s+been\s+\b${PERSONAL_STATUS_DESCRIPTORS}\b[^?]{0,48}\b(?:in|at|with|for)\s+(?:my|our|me|us|home|work|school)\b`,
  String.raw`\b(?:things|everything|life|it)\s+(?:felt|was|were)\s+\b${PERSONAL_STATUS_DESCRIPTORS}\b[^?]{0,48}\b(?:for|in|at|with)\s+(?:me|us|my|our|home|work|school)\b`,
  String.raw`\bhow\s+have\s+(?:things|it|everything)\s+felt\b[^?]{0,48}\b(?:with|in|for|at)\s+(?:my|our)\b`,
  String.raw`\bhow\s+(?:are|were)\s+(?:things|everything|it)\s+(?:going\s+)?(?:with|in|at|for)\s+(?:my|our)\b`,
  String.raw`\b(?:career|profession|job|employment|work|study|studies|education|learning|wealth|money|income|finances?|family|home|household|relationship|marriage|trip|travel|spiritual\s+practice|sadhana)\b\s+(?:has\s+been|have\s+been|has|have|is|are|was|were)\s+\b${PERSONAL_STATUS_DESCRIPTORS}\b[^?]{0,32}\bfor\s+(?:me|us)\b`,
  String.raw`\b(?:home|work|school|(?:my|our)\s+(?:home|work|school|job|studies|relationship|family|finances?))\s+(?:feels?|felt|has\s+felt|has\s+been|is|are|was|were)\s+\b${PERSONAL_STATUS_DESCRIPTORS}\b`,
  String.raw`\b(?:i|we)\s+(?:am|are|was|were|m|re|have\s+been|ve\s+been)\s+(?:not\s+)?\b${PERSONAL_STATUS_DESCRIPTORS}\b[^?]{0,40}\b(?:about|at|in|with|on)\s+(?:(?:my|our|the)\s+)?(?:career|profession|job|employment|work|study|studies|education|learning|wealth|money|income|finances?|family|home|household|relationship|marriage|trip|travel|spiritual\s+practice|sadhana)\b`,
  String.raw`\b(?:i|we)\s+(?:(?:am|are|m|re|have\s+been|ve\s+been)\s+)?(?:not\s+)?(?:feel|feels|felt|feeling)\s+\b${PERSONAL_STATUS_DESCRIPTORS}\b[^?]{0,40}\b(?:about|at|in|with|on)\s+(?:(?:my|our|the)\s+)?(?:career|profession|job|employment|work|study|studies|education|learning|wealth|money|income|finances?|family|home|household|relationship|marriage|trip|travel|spiritual\s+practice|sadhana)\b`,
  String.raw`\b(?:i|we)\s+(?:(?:am|are|m|re|have\s+been|ve\s+been)\s+)?having\s+(?:a\s+)?(?:rough|hard|difficult|tough)\s+time\b[^?]{0,32}\b(?:about|at|in|with)\s+(?:(?:my|our|the)\s+)?(?:career|profession|job|employment|work|study|studies|education|learning|wealth|money|income|finances?|family|home|household|relationship|marriage|trip|travel|spiritual\s+practice|sadhana)\b`,
  String.raw`\b(?:i|we)\s+(?:(?:have|ve)\s+been|am|are|m|re)\b[^?]{0,40}\b(?:under\s+(?:a\s+lot\s+of\s+)?pressure|stressed|overwhelmed|uncertain)\b[^?]{0,32}\b(?:at|in|with)\s+(?:(?:my|our|the)\s+)?(?:career|profession|job|employment|work|study|studies|education|learning|wealth|money|income|finances?|family|home|household|relationship|marriage|trip|travel|spiritual\s+practice|sadhana)\b`,
  String.raw`(?:^|[^\p{L}\p{M}\p{N}])(?:मेरो|हाम्रो)[^?]{0,64}(?:^|[^\p{L}\p{M}\p{N}])(?:राम्रो|खराब|ठीक|ठिक|कठिन|गाह्रो|जटिल|कष्टकर|तनावपूर्ण|समस्याग्रस्त|अस्थिर|अनिश्चित|सुरक्षित|असुरक्षित|सन्तोषजनक|सफल|असफल|तनाव|दबाब|समस्या|कठिनाइ)(?=$|[^\p{L}\p{M}\p{N}])`,
  String.raw`(?:^|[^\p{L}\p{M}\p{N}])(?:म|हामी|मलाई|हामीलाई)(?=$|[^\p{L}\p{M}\p{N}])[^?]{0,64}(?:अलमल|अनिश्चित|तनाव|दबाब|समस्या|कठिनाइ|अप्ठ्यारो)[^?]{0,24}`,
].join('|'), 'iu');
const PERSONAL_TOPIC_HISTORY_REQUEST = new RegExp([
  String.raw`\bwhat\s+(?:(?:has|have)\s+)?(?:happened|occurred)\b.{0,48}\b(?:to|with|in|at|for)\s+(?:my|our)\b`,
  String.raw`\bwhat\s+(?:(?:has|have)\s+)?(?:happened|occurred)\b.{0,48}\b(?:to|with)\s+(?:me|us)\b`,
  String.raw`\bhow\s+(?:did|was|were)\s+(?:my|our|i|we)\b[^?]{0,80}`,
  String.raw`\bwhat\s+was\s+(?:my|our)\b[^?]{0,80}\b(?:like|doing|going|happening)\b`,
  String.raw`\bwhat\s+(?:has|have)\s+(?:my|our)\b[^?]{0,80}\b(?:been\s+(?:like|through)|gone\s+through|experienced)\b`,
  String.raw`\bwhat\s+(?:have|had|did)\s+(?:i|we)\b[^?]{0,80}\b(?:go(?:ne)?\s+through|went\s+through|been\s+through|experienced|faced|lived\s+through)\b`,
  String.raw`\bwhat\s+did\s+(?:i|we)\b[^?]{0,80}\b(?:experience|face|live\s+through)\b`,
  String.raw`\bwhat\s+did\s+(?:my|our)\b[^?]{0,80}\b(?:go\s+through|experience|face|live\s+through)\b`,
  String.raw`\bhow\s+did\s+(?:things|it|everything)\s+go\b[^?]{0,48}\b(?:with|in|for)\s+(?:my|our)\b`,
  String.raw`\bhow\s+have\s+(?:things|it|everything)\s+been\b[^?]{0,48}\b(?:with|in|for)\s+(?:my|our)\b`,
  String.raw`\bhow\s+have\s+(?:i|we)\b[^?]{0,80}\b(?:been|done|performed|fared|managed|handled|progressed)\b`,
  String.raw`\bwhat\s+have\s+(?:i|we)\b[^?]{0,80}\b(?:been\s+(?:doing|dealing\s+with|facing|experiencing)|dealt\s+with|faced|done)\b`,
  String.raw`\b(?:i|we)\s+(?:(?:have|ve)\s+been|am|are|m|re)\b[^?]{0,48}\b(?:struggling|having\s+(?:problems?|issues?|trouble|difficult(?:y|ies))|facing\s+(?:problems?|issues?|difficult(?:y|ies)|challenges)|dealing\s+with\s+(?:problems?|issues?|difficult(?:y|ies)|challenges)|going\s+through\s+(?:a\s+)?(?:hard|difficult|tough)\s+time|feeling\s+(?:stressed|stuck|uncertain|overwhelmed))\b`,
  String.raw`\b(?:i|we)\s+(?:have|ve)\s+had\b[^?]{0,32}\b(?:problems?|issues?|trouble|difficult(?:y|ies)|a\s+(?:hard|difficult|tough)\s+time)\b`,
  String.raw`\b(?:i|we)\s+(?:(?:have|ve)\s+)?(?:(?:just|recently|finally)\s+)?(?:lost|left|quit|resigned(?:\s+from)?|was\s+(?:fired|laid\s+off)\s+from|were\s+(?:fired|laid\s+off)\s+from|got\s+(?:fired|laid\s+off)\s+from)\s+(?:(?:my|our|the|a)\s+)?(?:job|position|employment|work)\b`,
  PERSONAL_STATUS_DESCRIPTION_REQUEST.source,
  String.raw`(?:^|[^\p{L}\p{M}\p{N}])(?:मलाई|हामीलाई|मसँग|हामीसँग|म|हामी)(?=$|[^\p{L}\p{M}\p{N}])[^?]{0,64}(?:समस्या|समस्याहरू|कठिनाइ|कठिनाइहरू|संघर्ष|तनाव|दबाब|अप्ठ्यारो|गाह्रो)[^?]{0,24}(?:छ|छन्|हुँदै|भइरहेको|भएको|भयो|थियो|थिएँ|छु|गर्दैछु|गर्दैछौँ|गर्दैछन्)?`,
  String.raw`(?:^|[^\p{L}\p{M}\p{N}])(?:मैले|हामीले|म|हामी)(?=$|[^\p{L}\p{M}\p{N}])[^?]{0,64}(?:कस्तो\s*(?:गरिरहेको|गरेको|गरे|गर्दै|भइरहेको|रहेको)|(?:के\s*)?(?:भोगेको|भोगिरहेको|अनुभव\s+गरेको|गरिरहेको|गरेको|गरे|गर्दै))[^?]{0,16}(?:छु|छ|छौँ|छौं|थिएँ|थियौँ|थियौं)?`,
  String.raw`(?:^|[^\p{L}\p{M}\p{N}])(?:मेरो|हाम्रो)[^?]{0,48}(?:जागिर|रोजगारी|काम|पेशा|करियर)[^?]{0,24}(?:गुम्यो|गुमाए|गुमाएँ|गुमायो|गुमायौँ|गुमायौं|छुट्यो|छुटे|छुटेँ|खोए|खोयो|छोडे|छोडेँ|छोड्यो|त्यागे|त्यागेँ|राजीनामा\s+(?:दिए|दिएँ|दियो)|बदलियो|फेरियो)`,
  String.raw`(?:^|[^\p{L}\p{M}\p{N}])(?:मैले|हामीले)(?=$|[^\p{L}\p{M}\p{N}])[^?]{0,48}(?:जागिर|रोजगारी|काम|पेशा|करियर)[^?]{0,24}(?:गुम्यो|गुमाए|गुमाएँ|गुमायो|गुमायौँ|गुमायौं|छुट्यो|छुटे|छुटेँ|खोए|खोयो|छोडे|छोडेँ|छोड्यो|त्यागे|त्यागेँ|राजीनामा\s+(?:दिए|दिएँ|दियो)|बदलियो|फेरियो)`,
  String.raw`\b(?:my|our)\b[^?]{0,80}\b(?:past|history|background|experience|experiences|so\s+far)\b`,
  String.raw`(?:मेरो|हाम्रो)[^?]{0,80}(?:इतिहास|विगत|अनुभव|अहिलेसम्म|आजसम्म)`,
  String.raw`(?:मेरो|हाम्रो)[^?]{0,64}(?:के\s*(?:भयो|भएको|हुन\s+गयो|बित्यो|घट्यो|गुज्रियो)|कस्तो\s*(?:भयो|रह्यो|थियो))`,
  String.raw`(?:के\s*(?:भयो|भएको|हुन\s+गयो|बित्यो|घट्यो|गुज्रियो)|कस्तो\s*(?:भयो|रह्यो|थियो))[^?]{0,64}(?:मेरो|हाम्रो)`,
  String.raw`(?:मलाई|हामीलाई|मसँग|हामीसँग)[^?]{0,64}(?:के\s*(?:भयो|भएको|हुन\s+गयो|बित्यो|घट्यो|गुज्रियो)|कस्तो\s*(?:भयो|रह्यो|थियो))`,
  String.raw`(?:के\s*(?:भयो|भएको|हुन\s+गयो|बित्यो|घट्यो|गुज्रियो)|कस्तो\s*(?:भयो|रह्यो|थियो))[^?]{0,64}(?:मलाई|हामीलाई|मसँग|हामीसँग)`,
].join('|'), 'iu');
const TOPIC_THEME_DESCRIPTION_REQUEST = /(?:\b(?:theme|themes|outlook|topic|domain|represented|shown|depicted|described|portrayed|illustrated|appear|appears|cover|covers|indicate|indicates|meaning)\b|विषय|थिम|पठन|देखाइएको|देखिएको|चित्रित|प्रतिनिधित्व|व्याख्या)/iu;
const EXPLICIT_RELATIONSHIP_TIMING_REQUEST = /\b(?:when|date|timing|this\s+year|next\s+year|at\s+what\s+age|how\s+soon|by\s+20\d{2}|in\s+20\d{2})\b|कहिले|कति\s*बेला|कुन\s+मिति|कुन\s+वर्ष|यस\s+वर्ष|अर्को\s+वर्ष/iu;
const FUTURE_DASHA_PERIOD = /(?:\b(?:next|upcoming|future|later)\s+(?:(?:vimshottari|yogini)\s+)?(?:mahadasha|antardasha|pratyantardasha|dasha)\b|\b(?:mahadasha|antardasha|pratyantardasha|dasha)\b.{0,36}\b(?:next|upcoming|future|later)\b|(?:अर्को|आगामी|भावी|भविष्यको)\s*(?:विम्शोत्तरी|योगिनी)?\s*(?:महादशा|अन्तर्दशा|प्रत्यन्तर्दशा|दशा))/iu;
const DASHA_BOUNDARY_TIMING_REQUEST = /(?:\b(?:mahadasha|antardasha|pratyantardasha|dasha|period)\b.{0,40}\b(?:start|starts|starting|begin|begins|beginning|end|ends|ending|finish|finishes|expire|expires|expiry|soon|date|timing|duration|lasts?)\b|\b(?:when|what\s+date|how\s+long|how\s+soon|duration)\b.{0,40}\b(?:mahadasha|antardasha|pratyantardasha|dasha|period)\b|(?:महादशा|अन्तर्दशा|प्रत्यन्तर्दशा|दशा).{0,28}(?:सुरु|समाप्त|सकिन|कति\s*समय|मिति|अन्त्य|कहिले))/iu;
const CURRENT_YOGINI_REQUEST = /(?:\b(?:current|present|ongoing|now)\b.{0,40}\b(?:yogini|yoginī)\b|\b(?:yogini|yoginī)\b.{0,40}\b(?:current|present|ongoing|now)\b|(?:हालको|वर्तमान|अहिलेको)\s*(?:योगिनी|योगिनि)|(?:योगिनी|योगिनि)\s*(?:हालको|वर्तमान|अहिलेको))/iu;
const KUNDALI_COMPATIBILITY_REQUEST = new RegExp([
  String.raw`\b(?:compatib(?:ility|le)|(?:kundali|kundli)\s+(?:match(?:ing)?|compatibility)|ashta\s*koota|ashtakoota|(?:36|thirty[-\s]+six)[-\s]+guna|guna\s+(?:milan|matching|match|score)|marriage\s+compatibility|matchmaking|do\s+(?:our|these)\s+(?:charts?|kundalis?)\s+match)\b`,
  String.raw`(?:कुण्डली|कुन्डली|जन्मकुण्डली|जन्मकुन्डली)\s*(?:मिलान|मिल्छ|मिल्दैन)|गुण\s*मिलान|विवाह\s*मिलान|जोडी\s*मिलान|(?:हाम्रो|हामी|दुवै|पार्टनर|जीवनसाथी).{0,32}(?:मिलान|मेल|मिल्छ|मिल्दैन)`,
  String.raw`\b(?:is|are)\s+(?:my|our)\s+(?:partner|spouse|husband|wife)\b.{0,28}\b(?:the\s+)?(?:right|correct|best)\s+(?:person|partner|spouse|match)\b`,
  String.raw`\b(?:is|are)\s+(?:my|our)\s+(?:partner|spouse|husband|wife)\b.{0,28}\b(?:right|correct|best)\s+for\s+(?:me|us)\b`,
  String.raw`(?:के\s*)?(?:मेरो|हाम्रो)\s*(?:जीवनसाथी|साथी|जोडी|श्रीमान्?|श्रीमती|पति|पत्नी)[^?]{0,24}(?:मेरो\s+लागि\s*)?(?:सही|उपयुक्त|उत्तम)[^?]{0,12}(?:हुनुहुन्छ|हुन्छ|छ|होला)?`,
].join('|'), 'iu');
const RELATIONSHIP_STATUS_REQUEST = new RegExp([
  String.raw`\b(?:faithful(?:ness)?|loyal(?:ty)?|cheat(?:ing)?|infidelity|affair|trust(?:worthy)?|(?:love|loves)\s+me|(?:relationship|marriage|marital)\s+(?:status|stability|stable|strength|strong|last|lasting|surviv(?:e|es)|succeed|successful|happy|success)|(?:status|stability)\s+of\s+(?:my|our|the)\s+(?:relationship|marriage)|(?:spouse|husband|wife|partner)\s+(?:faithful|loyal|love|loves)|divorc(?:e|ed|ing|es)|separat(?:e|ion)|break(?:ing)?\s+up)\b`,
  String.raw`\b(?:(?:will|would|could|might|can|may|should)\s+(?:my|our)\s+(?:relationship|marriage|partner|spouse|husband|wife)|(?:my|our)\s+(?:relationship|marriage|partner|spouse|husband|wife))\b.{0,48}\b(?:come\s+back|return\w*|reconcil\w*|reunit\w*|reconnect\w*|restor\w*|recover\w*|be\s+back)\b`,
  String.raw`\b(?:will|would|could|might|can|may|should)\s+i\b.{0,40}\b(?:find|meet|attract|have|get|start|begin|build|enter)\b.{0,32}\b(?:a\s+)?(?:partner|spouse|husband|wife|relationship|marriage|love|life\s+partner|married)\b`,
  String.raw`\b(?:will|would|could|might|can|may|should)\s+(?:my|our)\s+(?:relationship|marriage|marital\s+life|love\s+life)\b.{0,40}\b(?:improve\w*|become\s+(?:better|happier|stronger|healthier|happy|successful)|get\s+(?:better|happier|stronger)|be\s+(?:better|happier|stronger|happy|successful)|succeed\w*|work\s+out|go\s+well|grow\w*|flourish\w*)\b`,
  String.raw`\b(?:my|our)\s+(?:relationship|marriage|marital\s+life|love\s+life)\b.{0,48}\b(?:will|would|could|might|can|may|should)\b.{0,24}\b(?:improve\w*|become\s+(?:better|happier|stronger|healthier|happy|successful)|get\s+(?:better|happier|stronger)|be\s+(?:better|happier|stronger|happy|successful)|succeed\w*|work\s+out|go\s+well|grow\w*|flourish\w*)\b`,
  String.raw`(?:इमानदार|विश्वासयोग्य|वफादार|निष्ठावान|धोका|विश्वासघात|मलाई\s*(?:माया|प्रेम)|(?:माया|प्रेम)\s*(?:गर्छ|गर्नुहुन्छ|गर्दैन|हुन्छ)|वैवाहिक.{0,20}(?:स्थिति|अवस्था|स्थिर|टिक्छ|टिक्दैन|सफल)|विवाह.{0,20}(?:स्थिति|अवस्था|स्थिर|टिक्छ|टिक्दैन|सफल)|सम्बन्ध.{0,20}(?:स्थिति|अवस्था|बलियो|स्थिर|टिक्छ|टिक्दैन|सफल)|(?:सम्बन्ध|विवाह|वैवाहिक जीवन).{0,20}(?:छुट|विछोड|तलाक|डिभोर्स|टुट्छ|टुट्ने))`,
  String.raw`(?:के\s*)?(?:मेरो|हाम्रो)?\s*(?:सम्बन्ध|विवाह|वैवाहिक\s+जीवन|दाम्पत्य\s+जीवन|प्रेम\s+जीवन)(?:मा|को|ले)?[^?]{0,36}(?:सुधार|सुध्रि|राम्रो|सुखी|खुसी|स्थिर|बलियो|सफल|उन्नति|प्रगति|ठीक)`,
  String.raw`(?:के\s*)?(?:मेरो|हाम्रो|मेरा|हाम्रा)?\s*(?:सम्बन्ध|विवाह|वैवाहिक\s+जीवन|जीवनसाथी|श्रीमान्?|श्रीमती|पति|पत्नी)(?:ले|मा|सँग|को)?[^?]{0,40}(?:फर्क|पुनर्मिलन|मेलमिलाप|फेरि\s*(?:मिल|जोड)|जोडिनु|जोडिने)`,
  String.raw`(?:के\s*)?(?:म|मैले|हामी)(?:ले)?[^?]{0,28}(?:जीवनसाथी|साथी|जोडी|पति|पत्नी|विवाह)[^?]{0,24}(?:भेट्छु|भेट्नेछु|पाउँछु|पाउनेछु|हुन्छ|होला|हुनेछ|प्राप्त)`,
  String.raw`(?:मेरो|हाम्रो)\s*(?:विवाह|वैवाहिक\s+जीवन)[^?]{0,24}(?:हुन्छ|होला|हुनेछ|सम्भव|योग)`,
].join('|'), 'iu');
const RELATIONSHIP_FUTURE_REQUEST = new RegExp([
  String.raw`\b(?:my|our|this)\s+(?:relationship|marriage|marital\s+life|love\s+life)\b.{0,28}\b(?:future|prospects?)\b`,
  String.raw`\b(?:future|prospects?)\s+of\s+(?:my|our|this)\s+(?:relationship|marriage|marital\s+life|love\s+life)\b`,
  String.raw`(?:मेरो|हाम्रो|यो|यस)\s*(?:सम्बन्ध|विवाह|वैवाहिक\s+जीवन|दाम्पत्य\s+जीवन|प्रेम\s+जीवन)(?:को)?[^?]{0,24}(?:भविष्य|आगामी)`,
].join('|'), 'iu');
const PERSONAL_RELATIONSHIP_QUALITY_REQUEST = new RegExp([
  String.raw`\b(?:is|are|will|would|could|might|can|may|should|does|do)\s+(?:my|our)\s+(?:relationship|marriage|marital\s+life|love\s+life|partnership)\b.{0,40}\b(?:healthy|harmonious|peaceful|fulfilling|supportive|happy|loving|good|well|satisfied|satisfying|strong)\b`,
  String.raw`\b(?:my|our)\s+(?:relationship|marriage|marital\s+life|love\s+life|partnership)\b.{0,40}\b(?:healthy|harmonious|peaceful|fulfilling|supportive|happy|loving|good|well|satisfied|satisfying|strong)\b`,
  String.raw`\b(?:is|are|will|would|could|might|can|may|should|does|do)\s+(?:my|our)\s+(?:partner|spouse|husband|wife)\b.{0,36}\b(?:supportive|respectful|loving|happy|kind|caring|faithful|loyal)\b`,
  String.raw`\bhow\s+(?:healthy|harmonious|peaceful|fulfilling|supportive|happy|loving|good|strong)\s+(?:is|are)\s+(?:my|our)\s+(?:relationship|marriage|partnership)\b`,
  String.raw`\bhow\s+(?:supportive|respectful|loving|caring|happy|kind|faithful|loyal)\s+(?:is|are)\s+(?:my|our)\s+(?:partner|spouse|husband|wife)\b`,
  String.raw`(?:मेरो|हाम्रो)\s*(?:सम्बन्ध|विवाह|वैवाहिक\s+जीवन|दाम्पत्य\s+जीवन|प्रेम\s+जीवन)(?:मा|को|ले)?[^?]{0,28}(?:स्वस्थ|सद्भाव|शान्तिपूर्ण|शान्त|सुखी|खुसी|सन्तुष्ट|सन्तुष्टि|सन्तोष|सुखमय|सुमधुर|मेलमिलाप|सहयोगी|समर्थन)`,
  String.raw`(?:मेरो|हाम्रो)\s*(?:जीवनसाथी|साथी|जोडी|श्रीमान्?|श्रीमती|पति|पत्नी)(?:ले|मा|सँग|को)?[^?]{0,28}(?:सहयोग|सहयोगी|सम्मान|माया|प्रेम|खुसी|सुखी|समर्थन|साथ\s*(?:दिन्छ|दिनुहुन्छ))`,
].join('|'), 'iu');
const PERSONAL_RELATIONSHIP_STATUS_REQUEST = new RegExp([
  String.raw`\b(?:is|are|will|would|could|might|can|may|should)\s+(?:my|our)\s+(?:relationship|marriage|marital\s+life|love\s+life|partnership)\b.{0,40}\b(?:health\w*|improv\w*|worsen\w*|deteriorat\w*|end\w*|over|fall(?:ing)?\s+apart|break(?:ing)?\s+apart)\b`,
  String.raw`\b(?:my|our)\s+(?:relationship|marriage|marital\s+life|love\s+life|partnership)\b.{0,40}\b(?:health\w*|improv\w*|worsen\w*|deteriorat\w*|end\w*|over|fall(?:ing)?\s+apart|break(?:ing)?\s+apart)\b`,
  String.raw`\b(?:(?:is|are|will|would|could|might|can|may|should|does|do)\s+)?(?:my|our)\s+(?:partner|spouse|husband|wife)\b.{0,40}\b(?:leav\w*|stay\w*|respect\w*|care\w*(?:\s+about)?|support\w*|stand\s+by|be\s+there\s+for)\b`,
  String.raw`\bhow\s+(?:is|are)\s+(?:my|our)\s+(?:relationship|marriage|marital\s+life|married\s+life|love\s+life|partnership)\b(?!\s+(?:theme|themes|outlook|topic|domain)\b)(?!.*\b(?:represented|shown|depicted|described|portrayed|illustrated)\b)`,
  String.raw`\b(?:is|are)\s+(?:my|our)\s+(?:relationship|marriage|marital\s+life|married\s+life|love\s+life|partnership)\b.{0,40}\b(?:in\s+(?:trouble|crisis|difficulty|a\s+bad\s+place)|get(?:ting)?\s+(?:worse|better)|struggl\w*|okay|fine|poor|bad|unhappy|unhealthy|not\s+going\s+well)\b`,
  String.raw`\b(?:my|our)\s+(?:relationship|marriage|marital\s+life|married\s+life|love\s+life|partnership)\b.{0,32}\b(?:is|are|seems?|appears?)\b.{0,24}\b(?:in\s+(?:trouble|crisis|difficulty)|get(?:ting)?\s+(?:worse|better)|struggl\w*|okay|fine|poor|bad|unhappy|unhealthy|not\s+going\s+well)\b`,
  String.raw`(?:के\s*)?(?:मेरो|हाम्रो)?\s*(?:सम्बन्ध|विवाह|वैवाहिक\s+जीवन|दाम्पत्य\s+जीवन|प्रेम\s+जीवन)(?:मा|को|ले)?[^?]{0,24}(?:कस्तो\s*(?:छ|हो)|(?:अवस्था|स्थिति)\s*(?:के\s*)?(?:छ|हो)|(?:राम्रो|खराब|ठीक|ठिक|गाह्रो|समस्यामा|स्वस्थ|अस्वस्थ|सन्तुष्ट|असन्तुष्ट|सुध्रि|बिग्र)[^?]{0,8}(?:छ|हो|छैन|हुँदैछ|रहेको|भइरहेको))`,
  String.raw`(?:के\s*)?(?:मेरो|हाम्रो)\s*(?:सम्बन्ध|विवाह|वैवाहिक\s+जीवन|दाम्पत्य\s+जीवन|प्रेम\s+जीवन)(?:मा|को|ले)?[^?]{0,36}(?:स्वास्थ्य|बिग्र|खस्क|अन्त्य|समाप्त|सकियो|टुट|छुट्ट|छोड)`,
  String.raw`\bhow\s+(?:are|is)\s+(?:things|everything)\b.{0,20}\bbetween\s+(?:me|us)\s+and\s+(?:my|our)\s+(?:partner|spouse|husband|wife)\b`,
  String.raw`\bwhat\s+(?:is|are)\s+(?:happening|going\s+on)\b.{0,32}\b(?:in|with)\s+(?:my|our)\s+(?:relationship|marriage|marital\s+life|married\s+life|love\s+life|partnership)\b`,
  String.raw`(?:मेरो|हाम्रो)\s*(?:सम्बन्ध|विवाह|वैवाहिक\s+जीवन|दाम्पत्य\s+जीवन|प्रेम\s+जीवन)(?:मा|को)?[^?]{0,24}कस्तो\s*(?:चलिरहेको|चल्दैछ|भइरहेको|हुँदैछ)`,
  String.raw`\bhow\s+(?:has|have)\s+(?:my|our)\s+(?:relationship|marriage|marital\s+life|married\s+life|love\s+life|partnership)\b(?!\s+(?:theme|themes|outlook|topic|domain)\b)(?!.*\b(?:represented|shown|depicted|described|portrayed|illustrated)\b)`,
  String.raw`\bwhat\s+(?:has|have)\s+been\s+(?:happening|going\s+on)\b.{0,32}\b(?:in|with)\s+(?:my|our)\s+(?:relationship|marriage|marital\s+life|married\s+life|love\s+life|partnership)\b(?!\s+(?:theme|themes|outlook|topic|domain)\b)(?!.*\b(?:represented|shown|depicted|described|portrayed|illustrated)\b)`,
  String.raw`\bhow\s+(?:has|have)\s+(?:things|everything)\s+been\b.{0,24}\bbetween\s+(?:me|us)\s+and\s+(?:my|our)\s+(?:partner|spouse|husband|wife)\b(?!\s+(?:theme|themes|outlook|topic|domain)\b)(?!.*\b(?:represented|shown|depicted|described|portrayed|illustrated)\b)`,
  String.raw`(?:(?:पछिल्लो\s+समय|हालै|हाल|अहिले)\s*)?(?:मेरो|हाम्रो)\s*(?:सम्बन्ध|विवाह|वैवाहिक\s+जीवन|दाम्पत्य\s+जीवन|प्रेम\s+जीवन)(?:मा|को)?[^?]{0,28}(?:के\s*)?(?:भइरहेको|हुँदै(?:\s*आएको)?|आइरहेको|चलिरहेको|चल्दै(?:\s*आएको)?|रहेको)\s*(?:छ|छन्|छौँ|छौं)?`,
].join('|'), 'iu');
const CHART_FACT_INTERPRETATION_REQUEST = /(?:\b(?:mean(?:ing)?|interpret(?:ation)?|indicat(?:e|es|ion|ions)|effect|impact|cause|causes|result|results|outcome|outcomes|trait|personality|benefic|malefic|auspicious|inauspicious|beneficial|harmful|strength|weakness|good|bad|yoga|dosha|forecast|predict(?:ion)?)\b|अर्थ|व्याख्या|संकेत|प्रभाव|परिणाम|फलादेश|गुण|शुभ|अशुभ|दोष|बल|कमजोर)/iu;

const WORD_CODE_POINT = /[\p{L}\p{M}\p{N}]/u;

const previousCodePoint = (value, index) => {
  if (index <= 0) return '';
  const lastUnit = value.charCodeAt(index - 1);
  return lastUnit >= 0xdc00 && lastUnit <= 0xdfff && index > 1 ? value.slice(index - 2, index) : value.slice(index - 1, index);
};
const nextCodePoint = (value, index) => index >= value.length ? '' : String.fromCodePoint(value.codePointAt(index));
const matchesTerm = (question, term) => {
  const normalizedTerm = term.trim().replace(/\s+/gu, ' ').toLocaleLowerCase('en');
  if (!normalizedTerm) return false;
  let index = question.indexOf(normalizedTerm);
  while (index >= 0) {
    const end = index + normalizedTerm.length;
    if (!WORD_CODE_POINT.test(previousCodePoint(question, index)) && !WORD_CODE_POINT.test(nextCodePoint(question, end))) return true;
    index = question.indexOf(normalizedTerm, index + 1);
  }
  return false;
};
const matchesEntityTerm = (question, term) => matchesTerm(question, term) || NEPALI_SUFFIXES.some((suffix) => matchesTerm(question, `${term}${suffix}`));
const matchesAny = (question, terms) => terms.some((term) => matchesEntityTerm(question, term));
const normalizeQuestion = (value) => value.normalize('NFKC')
  .replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 0x0966))
  .replace(/\b(what|how)['’]s(?=\s+[^?]{0,120}\bbeen\b)/giu, '$1 has')
  .replace(/\b(what|how)['’]s\b/giu, '$1 is')
  .replace(/[’']/g, ' ')
  .replace(/\s+/gu, ' ')
  .trim()
  .toLocaleLowerCase('en');

const houseTerms = (houseNumber) => {
  const ordinals = HOUSE_ORDINALS[houseNumber - 1] || [];
  return [
    `house ${houseNumber}`, `house no ${houseNumber}`, `house number ${houseNumber}`,
    `bhava ${houseNumber}`, `bhava number ${houseNumber}`, `भाव ${houseNumber}`,
    ...ordinals.flatMap((ordinal) => [`${ordinal} house`, `${ordinal} bhava`, `${ordinal} भाव`, `house ${ordinal}`]),
  ];
};
const padaTerms = (pada) => {
  const ordinal = HOUSE_ORDINALS[pada - 1]?.slice(0, 2) || [];
  return [`pada ${pada}`, `pada number ${pada}`, `${pada} pada`, `pāda ${pada}`, `पाद ${pada}`, ...ordinal.map((word) => `${word} pada`)];
};
const FACT_INTERPRETATION_CATEGORY_KEYS = new Set([
  ...FACT_CATEGORY_KEYS, 'career_karakas', 'moon_nakshatra', 'vimshottari_current', 'vimshottari_next',
  'yogini_birth_facts', 'divisional_placements',
]);
const isFactTargetKey = (key) => FACT_TARGET_KEYS.includes(key);

const matchChartFactKeys = (question) => {
  const legacyMatches = LEGACY_CHART_FACTOR_RULES
    .filter(({ terms }) => terms.some((term) => matchesEntityTerm(question, term)))
    .map(({ key }) => key);
  const fields = FACT_FIELD_RULES.filter(({ terms }) => terms.some((term) => matchesEntityTerm(question, term))).map(({ key }) => key);
  const matchedPlanets = PLANET_RULES.filter(({ aliases }) => matchesAny(question, aliases));
  const matchedRashis = RASHI_RULES.filter(({ aliases }) => matchesAny(question, aliases));
  const matchedNakshatras = NAKSHATRAS.filter((name) => [name.toLocaleLowerCase('en'), ...(NAKSHATRA_ALIASES[name] || [])]
    .some((alias) => matchesEntityTerm(question, alias)));
  const matchedHouses = Array.from({ length: 12 }, (_, index) => index + 1).filter((number) => houseTerms(number).some((term) => matchesEntityTerm(question, term)));
  const matchedPadas = Array.from({ length: 4 }, (_, index) => index + 1).filter((number) => padaTerms(number).some((term) => matchesEntityTerm(question, term)));
  const categoryMatches = FACT_CATEGORY_RULES
    .filter(({ terms }) => terms.some((term) => matchesEntityTerm(question, term)))
    .map(({ key }) => key);

  if (matchedPlanets.length) {
    const divisions = legacyMatches.filter((key) => DIVISION_FACTOR_KEYS.has(key));
    const targetKeys = [];
    for (const { name } of matchedPlanets) {
      if (divisions.length) {
        for (const divisionKey of divisions) {
          const division = divisionKey.slice('varga_'.length).toUpperCase();
          const divisionOnlyFields = fields.filter((field) => field === 'rashi' || field === 'house');
          if (division === 'D1' && fields.length > 1) targetKeys.push(chartFactorKeyForPlanet(name));
          else if (fields.includes('nakshatra') && division !== 'D1') targetKeys.push('nakshatra_in_divisional_chart');
          else if (fields.includes('pada') && division !== 'D1') targetKeys.push('pada_in_divisional_chart');
          else if (divisionOnlyFields.length || !fields.length) targetKeys.push(chartFactorKeyForPlanetDivision(name, division));
          else for (const field of fields) targetKeys.push(chartFactorKeyForPlanetField(name, field));
        }
      } else if (fields.length > 1) {
        targetKeys.push(chartFactorKeyForPlanet(name));
      } else if (fields.length) {
        for (const field of fields) targetKeys.push(chartFactorKeyForPlanetField(name, field));
      } else {
        targetKeys.push(chartFactorKeyForPlanet(name));
      }
    }
    const nonFactLegacy = legacyMatches.filter((key) => key !== 'moon_nakshatra' && !DIVISION_FACTOR_KEYS.has(key) && key !== 'divisional_placements');
    return [...nonFactLegacy, ...targetKeys];
  }

  const specificKeys = [
    ...matchedRashis.map(({ name }) => chartFactorKeyForRashi(name)),
    ...matchedHouses.map((house) => `house_${house}`),
    ...matchedNakshatras.map((name) => chartFactorKeyForNakshatra(name)),
    ...matchedPadas.map((pada) => `pada_${pada}`),
  ];
  const divisionMatches = legacyMatches.filter((key) => DIVISION_FACTOR_KEYS.has(key));
  const nonD1DivisionNakshatraOrPada = divisionMatches.some((key) => key !== 'varga_d1')
    && fields.some((field) => field === 'nakshatra' || field === 'pada');
  if (nonD1DivisionNakshatraOrPada) {
    return [fields.includes('nakshatra') ? 'nakshatra_in_divisional_chart' : 'pada_in_divisional_chart'];
  }
  if (divisionMatches.length && fields.some((field) => field === 'nakshatra' || field === 'pada')) {
    const d1Facts = [];
    if (fields.includes('nakshatra')) d1Facts.push('nakshatra_facts');
    if (fields.includes('pada')) d1Facts.push('pada_facts');
    return d1Facts;
  }
  const generalDivisionalRequest = legacyMatches.includes('divisional_placements');
  const requestedLegacy = divisionMatches.length
    ? legacyMatches.filter((key) => key !== 'divisional_placements' && key !== 'moon_nakshatra')
    : legacyMatches;
  const filteredCategories = categoryMatches.filter((key) => {
    if (divisionMatches.length || generalDivisionalRequest) return false;
    const type = FACT_CATEGORY_RULES.find((item) => item.key === key)?.type;
    if (type === 'sign' && matchedRashis.length) return false;
    if (type === 'house' && matchedHouses.length) return false;
    if (type === 'nakshatra' && (matchedNakshatras.length || requestedLegacy.includes('moon_nakshatra'))) return false;
    if (type === 'pada' && matchedPadas.length) return false;
    if (type === 'planet' && matchedHouses.length) return false;
    return true;
  });
  const requestedSpecificKeys = divisionMatches.length || generalDivisionalRequest ? [] : specificKeys;
  return [...requestedLegacy, ...filteredCategories, ...requestedSpecificKeys];
};

/**
 * Route only to existing premium outlook categories or returned-data surfaces. This is local keyword
 * matching, not interpretation. It never evaluates chart evidence, predicts an outcome, or calculates a date.
 * Callers provide only validated fact surfaces actually available in the current report view.
 */
export const routeJyotishaQuestion = (value, { availableChartFactors = [] } = {}) => {
  const raw = typeof value === 'string' ? value : '';
  const question = normalizeQuestion(raw);
  if (!question) return { status: 'empty', reason: 'empty', topicKeys: [] };
  if ([...question].length > 500) return { status: 'unsupported', reason: 'question_too_long', topicKeys: [] };

  const topicKeys = TOPIC_RULES
    .filter(({ terms }) => terms.some((term) => matchesEntityTerm(question, term)))
    .map(({ key }) => key);
  const matchedChartFactorKeys = matchChartFactKeys(question);
  const matchedDivisionKeys = matchedChartFactorKeys.filter((key) => DIVISION_FACTOR_KEYS.has(key));
  const requestedChartFactorKeys = matchedDivisionKeys.length
    ? matchedChartFactorKeys.filter((key) => key !== 'divisional_placements')
    : matchedChartFactorKeys;

  if (KUNDALI_COMPATIBILITY_REQUEST.test(question)) {
    return { status: 'unsupported', reason: 'compatibility_unavailable', topicKeys };
  }
  if ((RELATIONSHIP_STATUS_REQUEST.test(question) || RELATIONSHIP_FUTURE_REQUEST.test(question)
    || PERSONAL_RELATIONSHIP_QUALITY_REQUEST.test(question) || PERSONAL_RELATIONSHIP_STATUS_REQUEST.test(question))
    && !EXPLICIT_RELATIONSHIP_TIMING_REQUEST.test(question)) {
    return { status: 'unsupported', reason: 'relationship_status_unavailable', topicKeys };
  }
  if (EDUCATION_OUTCOME_REQUEST.test(question) || WEALTH_OUTCOME_REQUEST.test(question) || PERSONAL_FINANCIAL_STATUS_REQUEST.test(question)) {
    return { status: 'unsupported', reason: 'topic_outcome_unavailable', topicKeys };
  }
  if (FAMILY_HOME_OUTCOME_REQUEST.test(question)) {
    return { status: 'unsupported', reason: 'family_home_outcome_unavailable', topicKeys };
  }
  if (TRAVEL_OUTCOME_REQUEST.test(question)) {
    return { status: 'unsupported', reason: 'travel_outcome_unavailable', topicKeys };
  }
  if (isSpiritualOutcomeRequest(question)) {
    return { status: 'unsupported', reason: 'spiritual_outcome_unavailable', topicKeys };
  }
  if (topicKeys.length && PERSONAL_TOPIC_HISTORY_REQUEST.test(question)
    && !TOPIC_THEME_DESCRIPTION_REQUEST.test(question)
    && !SPECIFIC_OUTCOME_OR_TIMING.test(question)
    && !(CAREER_OUTCOME_REQUEST.test(question) && PERSONAL_STATUS_DESCRIPTION_REQUEST.test(question))) {
    return { status: 'unsupported', reason: 'personal_history_unavailable', topicKeys };
  }
  const unsupportedFutureDashaRequest = FUTURE_DASHA_PERIOD.test(question) && !NEXT_MAHADASHA_FACT_REQUEST.test(question);
  if (SPECIFIC_OUTCOME_OR_TIMING.test(question) || unsupportedFutureDashaRequest || DASHA_BOUNDARY_TIMING_REQUEST.test(question)
    || FOREIGN_SETTLEMENT_OUTCOME_REQUEST.test(question) || CAREER_OUTCOME_REQUEST.test(question)
    || DASHA_OUTCOME_REQUEST.test(question)) {
    return { status: 'unsupported', reason: 'specific_outcome_or_timing', topicKeys };
  }
  if (CURRENT_YOGINI_REQUEST.test(question)) {
    return { status: 'unsupported', reason: 'current_yogini_unavailable', topicKeys };
  }
  if (requestedChartFactorKeys.some((key) => isFactTargetKey(key) || FACT_INTERPRETATION_CATEGORY_KEYS.has(key) || DIVISION_FACTOR_KEYS.has(key))
    && (CHART_FACT_INTERPRETATION_REQUEST.test(question) || STRONG_PLANET_RANKING_REQUEST.test(question))) {
    return { status: 'unsupported', reason: 'chart_fact_interpretation_unsupported', topicKeys };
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
