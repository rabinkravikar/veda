import { buildJyotishaReportPreview } from './jyotisha-report-preview.js';
import { buildCurrentPratyantardashaContext } from './jyotisha-pratyantardasha-context.js';

const PLANETS = Object.freeze(['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu']);
const DASHA_LORDS = new Set(PLANETS);
// Keep aligned with backend/src/services/jyotisha.service.js:RASHI_LORDS.
const RASHI_LORDS = Object.freeze(['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter']);

const SHARED_SOURCES = Object.freeze([
  { label: { en: 'BPHS Chapter 47, verses 2–3 · Dasha results depend on placement and strength', ne: 'BPHS अध्याय ४७, श्लोक २–३ · दशाफल स्थिति र बलमा निर्भर' }, url: 'https://enjoylearningsanskrit.com/scriptures/parashara/chapter-47/' },
  { label: { en: 'BPHS Chapter 48, verses 1 and 8 · house-lord relations and placement conditions', ne: 'BPHS अध्याय ४८, श्लोक १ र ८ · भाव-स्वामी सम्बन्ध र स्थिति अवस्था' }, url: 'https://enjoylearningsanskrit.com/scriptures/parashara/chapter-48/' },
  { label: { en: 'BPHS Chapter 51 · Antardasha framework', ne: 'BPHS अध्याय ५१ · अन्तर्दशा ढाँचा' }, url: 'https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-51' },
]);

const RELATIONSHIP_SOURCES = Object.freeze([
  { label: { en: 'BPHS Chapter 7, verses 3 and 37 · Navamsha and spouse-related house', ne: 'BPHS अध्याय ७, श्लोक ३ र ३७ · नवांश र जीवनसाथीसम्बन्धी भाव' }, url: 'https://enjoylearningsanskrit.com/scriptures/parashara/chapter-7/' },
  { label: { en: 'BPHS Chapter 7, verse 42 · seventh from Venus', ne: 'BPHS अध्याय ७, श्लोक ४२ · शुक्रबाट सातौँ' }, url: 'https://enjoylearningsanskrit.com/scriptures/parashara/chapter-7/verse-42/' },
  { label: { en: 'BPHS Chapter 7, verse 43 · assess a house and its lord', ne: 'BPHS अध्याय ७, श्लोक ४३ · भाव र त्यसका स्वामीको मूल्याङ्कन' }, url: 'https://enjoylearningsanskrit.com/scriptures/parashara/chapter-7/verse-43/' },
  ...SHARED_SOURCES.slice(0, 2),
]);

const TOPICS = Object.freeze({
  education: Object.freeze({
    title: { en: 'Education and learning', ne: 'शिक्षा र अध्ययन' },
    divisions: ['D24'],
    d1Houses: [5],
    links: [
      ...SHARED_SOURCES,
      { label: { en: 'BPHS Chapter 7, verse 5 · D24 and learning', ne: 'BPHS अध्याय ७, श्लोक ५ · D24 र अध्ययन' }, url: 'https://enjoylearningsanskrit.com/scriptures/parashara/chapter-7/verse-5/' },
      { label: { en: 'Phaladeepika Chapter 8 · planetary learning indications', ne: 'फलदीपिका अध्याय ८ · ग्रह र अध्ययन संकेत' }, url: 'https://www.wisdomlib.org/hinduism/book/phaladeepika-by-mantreswara-text-and-translation/d/doc1621580.html' },
    ],
    subjectEn: 'learning or study',
    subjectNe: 'अध्ययन वा सिकाइ',
    noLinkEn: 'The returned D1 links do not connect either current period lord with the fifth-house learning factor used here, so no education-specific emphasis is stated.',
    noLinkNe: 'प्राप्त D1 सम्बन्धले कुनै पनि हालको अवधि स्वामीलाई यहाँ प्रयोग गरिएको पाँचौँ-भाव अध्ययन कारकसँग जोड्दैन; त्यसैले शिक्षा-विशेष जोड बताइएको छैन।',
    linkIntroEn: 'The returned D1 links touch the fifth-house learning factor',
    linkIntroNe: 'प्राप्त D1 सम्बन्धले पाँचौँ-भाव अध्ययन कारकलाई छुन्छन्',
    dashaContextEn: 'D1 fifth-house lordship and placement are the only topic links used for this conditional learning theme.',
    dashaContextNe: 'यो सशर्त अध्ययन विषयका लागि D1 को पाँचौँ-भाव स्वामित्व र स्थिति मात्र विषयगत सम्बन्धका रूपमा प्रयोग गरिएको छ।',
    limitationEn: 'D24 is a learning-related divisional chart in BPHS Chapter 7, verse 5; its returned placements are context only and never activate this Dasha theme on their own.',
    limitationNe: 'BPHS अध्याय ७ श्लोक ५ मा D24 लाई अध्ययनसँग सम्बन्धित वर्ग कुण्डली भनिएको छ; यसको प्राप्त स्थिति सन्दर्भ मात्र हुन् र आफैँले दशा विषय सक्रिय गर्दैनन्।',
  }),
  wealth: Object.freeze({
    title: { en: 'Wealth and resources', ne: 'धन र स्रोत' },
    divisions: ['D2'],
    d1Houses: [2, 11],
    links: [
      ...SHARED_SOURCES,
      { label: { en: 'BPHS Chapter 7, verse 1 · D2 Hora and resources', ne: 'BPHS अध्याय ७, श्लोक १ · D2 होरा र स्रोत' }, url: 'https://enjoylearningsanskrit.com/scriptures/parashara/chapter-7/' },
      { label: { en: 'BPHS Chapter 7, verse 37 · house meanings', ne: 'BPHS अध्याय ७, श्लोक ३७ · भावका अर्थ' }, url: 'https://enjoylearningsanskrit.com/scriptures/parashara/chapter-7/' },
      { label: { en: 'Saravali Chapter 33, verse 82 · wealth factors and Hora', ne: 'सारावली अध्याय ३३, श्लोक ८२ · धनका कारक र होरा' }, url: 'https://vedicpupil.in/library/books/saravali/chapter-33' },
    ],
    subjectEn: 'resources and gains',
    subjectNe: 'स्रोत र लाभ',
    noLinkEn: 'The returned D1 links do not connect either current period lord with the second-house resource or eleventh-house gains factors used here, so no wealth-specific emphasis is stated.',
    noLinkNe: 'प्राप्त D1 सम्बन्धले कुनै पनि हालको अवधि स्वामीलाई यहाँ प्रयोग गरिएका दोस्रो-भाव स्रोत वा एघारौँ-भाव लाभ कारकसँग जोड्दैन; त्यसैले धन-विशेष जोड बताइएको छैन।',
    linkIntroEn: 'The returned D1 links touch resource or gains factors in Houses 2 and 11',
    linkIntroNe: 'प्राप्त D1 सम्बन्धले दोस्रो र एघारौँ भावका स्रोत वा लाभ कारकलाई छुन्छन्',
    dashaContextEn: 'D1 second-house resources and eleventh-house gains are the only topic links used for this conditional theme.',
    dashaContextNe: 'यो सशर्त विषयका लागि D1 को दोस्रो-भाव स्रोत र एघारौँ-भाव लाभ मात्र विषयगत सम्बन्धका रूपमा प्रयोग गरिएको छ।',
    limitationEn: 'D2 Hora is associated with wealth in BPHS Chapter 7, verse 1; its returned placements are context only and never activate this Dasha theme on their own. Classical wealth judgment also considers additional factors, including strength, which this view does not assess.',
    limitationNe: 'BPHS अध्याय ७ श्लोक १ मा D2 होरालाई धनसँग जोडिएको छ; यसको प्राप्त स्थिति सन्दर्भ मात्र हुन् र आफैँले दशा विषय सक्रिय गर्दैनन्। शास्त्रीय धन मूल्याङ्कनले बलसहित थप कारकहरू पनि विचार गर्छ, जसको यो दृश्यले मूल्याङ्कन गर्दैन।',
  }),
  family: Object.freeze({
    title: { en: 'Family and home', ne: 'परिवार र घर' },
    divisions: [],
    d1Houses: [2, 4],
    links: [
      ...SHARED_SOURCES.slice(0, 2),
      { label: { en: 'BPHS Chapter 7, verse 37 · second-house family and fourth-house relatives', ne: 'BPHS अध्याय ७, श्लोक ३७ · दोस्रो भावको परिवार र चौथो भावका आफन्त' }, url: 'https://enjoylearningsanskrit.com/scriptures/parashara/chapter-7/verse-37/' },
      { label: { en: 'BPHS Chapter 15, verses 1–5 · fourth-house happiness and relatives', ne: 'BPHS अध्याय १५, श्लोक १–५ · चौथो भावको सुख र आफन्त' }, url: 'https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-15' },
    ],
    subjectEn: 'family, relatives, and home themes',
    subjectNe: 'परिवार, आफन्त र घरका विषय',
    noLinkEn: 'Neither current period lord occupies or rules D1 House 2 or House 4, so no family/home-specific emphasis is stated.',
    noLinkNe: 'कुनै पनि हालको अवधि स्वामीले D1 भाव २ वा भाव ४ मा स्थिति वा स्वामित्व राख्दैन; त्यसैले परिवार/घर-विशेष जोड बताइएको छैन।',
    linkIntroEn: 'the returned D1 links touch the second-house family or fourth-house relatives/home factors',
    linkIntroNe: 'प्राप्त D1 सम्बन्धले दोस्रो-भाव परिवार वा चौथो-भाव आफन्त/घरका कारकलाई छुन्छन्',
    dashaContextEn: 'Only current-period-lord occupation or sign-based ownership of D1 Houses 2 and 4 can activate this conditional family/home theme.',
    dashaContextNe: 'हालका अवधि स्वामीको D1 भाव २ र ४ मा स्थिति वा राशि-आधारित स्वामित्वले मात्र यो सशर्त परिवार/घर विषय सक्रिय गर्न सक्छ।',
    limitationEn: 'House associations are used only as topic factors. This does not determine family status, parent health, a property transaction, an event, or an outcome. No D9 or other divisional-chart placement is used.',
    limitationNe: 'भावका सम्बन्ध विषयगत कारकका रूपमा मात्र प्रयोग गरिएका छन्। यसले परिवारको अवस्था, अभिभावकको स्वास्थ्य, सम्पत्ति कारोबार, घटना वा परिणाम निर्धारण गर्दैन। D9 वा अन्य वर्ग कुण्डलीको स्थिति प्रयोग गरिएको छैन।',
  }),
  travel: Object.freeze({
    title: { en: 'Travel and distant residence', ne: 'यात्रा र टाढाको बसोबास' },
    divisions: [],
    d1Houses: [3, 7, 9, 10],
    links: [
      ...SHARED_SOURCES.slice(0, 2),
      { label: { en: 'BPHS Chapter 11, verse 4 · third-house journeys', ne: 'BPHS अध्याय ११, श्लोक ४ · तेस्रो भावका यात्रा' }, url: 'https://enjoylearningsanskrit.com/scriptures/parashara/chapter-11/verse-4/' },
      { label: { en: 'BPHS Chapter 11, verse 8 · seventh-house journeys and travel', ne: 'BPHS अध्याय ११, श्लोक ८ · सातौँ भावका यात्रा' }, url: 'https://enjoylearningsanskrit.com/scriptures/parashara/chapter-11/verse-8/' },
      { label: { en: 'BPHS Chapter 11, verse 10 · ninth-house pilgrimage', ne: 'BPHS अध्याय ११, श्लोक १० · नवौँ भावको तीर्थयात्रा' }, url: 'https://enjoylearningsanskrit.com/scriptures/parashara/chapter-11/verse-10/' },
      { label: { en: 'BPHS Chapter 11, verse 11 · tenth-house foreign residence', ne: 'BPHS अध्याय ११, श्लोक ११ · दशौँ भावको विदेश-बसोबास' }, url: 'https://enjoylearningsanskrit.com/scriptures/parashara/chapter-11/verse-11/' },
    ],
    subjectEn: 'journey, pilgrimage, and foreign-residence themes',
    subjectNe: 'यात्रा, तीर्थयात्रा र विदेशमा बसोबासका विषय',
    noLinkEn: 'Neither current period lord occupies or rules D1 Houses 3, 7, 9, or 10, so no travel-specific emphasis is stated.',
    noLinkNe: 'कुनै पनि हालको अवधि स्वामीले D1 भाव ३, ७, ९ वा १० मा स्थिति वा स्वामित्व राख्दैन; त्यसैले यात्रा-विशेष जोड बताइएको छैन।',
    linkIntroEn: 'The returned D1 links touch journey, travel, pilgrimage, or foreign-residence factors in Houses 3, 7, 9, and 10',
    linkIntroNe: 'प्राप्त D1 सम्बन्धले भाव ३, ७, ९ र १० का यात्रा, तीर्थयात्रा वा विदेश-बसोबासका कारकलाई छुन्छन्',
    dashaContextEn: 'Only current-period-lord occupation or sign-based ownership of D1 House 3 (journeys), House 7 (journeys/travel), House 9 (pilgrimage), or House 10 (foreign residence) can activate this conditional theme.',
    dashaContextNe: 'D1 भाव ३ (यात्रा), भाव ७ (यात्रा), भाव ९ (तीर्थयात्रा) वा भाव १० (विदेशमा बसोबास) मा हालका अवधि स्वामीको स्थिति वा राशि-आधारित स्वामित्वले मात्र यो सशर्त विषय सक्रिय गर्न सक्छ।',
    limitationEn: 'BPHS Chapter 11 lists these house-topic associations. They do not establish that a journey or move will occur; no date, destination, visa, migration, or specific outcome is inferred. No divisional chart or standalone 12th-house travel trigger is used.',
    limitationNe: 'BPHS अध्याय ११ ले यी भाव-विषय सम्बन्धहरू दिएको छ। तिनले यात्रा वा बसाइँसराइ हुनेछ भन्ने स्थापित गर्दैनन्; मिति, गन्तव्य, भिसा, बसाइँसराइ वा विशेष परिणाम अनुमान गरिँदैन। कुनै वर्ग कुण्डली वा स्वतन्त्र बाह्रौँ-भाव यात्रा सक्रियकर्ता प्रयोग हुँदैन।',
  }),
  spirituality: Object.freeze({
    title: { en: 'Dharma and spiritual practice', ne: 'धर्म र आध्यात्मिक अभ्यास' },
    divisions: [],
    d1Houses: [5, 9],
    links: [
      ...SHARED_SOURCES.slice(0, 2),
      { label: { en: 'BPHS Chapter 11, verse 6 · fifth-house yantra/mantra', ne: 'BPHS अध्याय ११, श्लोक ६ · पाँचौँ भावका यन्त्र/मन्त्र' }, url: 'https://enjoylearningsanskrit.com/scriptures/parashara/chapter-11/verse-6/' },
      { label: { en: 'BPHS Chapter 11, verse 10 · ninth-house dharma and pilgrimage', ne: 'BPHS अध्याय ११, श्लोक १० · नवौँ भावको धर्म र तीर्थयात्रा' }, url: 'https://enjoylearningsanskrit.com/scriptures/parashara/chapter-11/verse-10/' },
    ],
    subjectEn: 'mantra, dharma, and pilgrimage themes',
    subjectNe: 'मन्त्र, धर्म र तीर्थयात्राका विषय',
    noLinkEn: 'Neither current period lord occupies or rules D1 House 5 (mantra-related factors) or House 9 (dharma and pilgrimage), so no dharma/mantra-specific emphasis is stated.',
    noLinkNe: 'कुनै पनि हालको अवधि स्वामीले D1 भाव ५ (मन्त्रसम्बन्धी कारक) वा भाव ९ (धर्म र तीर्थयात्रा) मा स्थिति वा स्वामित्व राख्दैन; त्यसैले धर्म/मन्त्र-विशेष जोड बताइएको छैन।',
    linkIntroEn: 'The returned D1 links touch fifth-house yantra/mantra or ninth-house dharma and pilgrimage factors',
    linkIntroNe: 'प्राप्त D1 सम्बन्धले पाँचौँ-भाव यन्त्र/मन्त्र वा नवौँ-भाव धर्म/तीर्थयात्राका कारकलाई छुन्छन्',
    dashaContextEn: 'Only current-period-lord occupation or sign-based ownership of D1 House 5 (yantra/mantra) or House 9 (dharma/pilgrimage) can activate this conditional theme.',
    dashaContextNe: 'D1 भाव ५ (यन्त्र/मन्त्र) वा भाव ९ (धर्म/तीर्थयात्रा) मा हालका अवधि स्वामीको स्थिति वा राशि-आधारित स्वामित्वले मात्र यो सशर्त विषय सक्रिय गर्न सक्छ।',
    limitationEn: 'BPHS Chapter 11 associates House 5 with yantra/mantra and House 9 with dharma and pilgrimage. These are house-topic associations only; no belief, initiation, spiritual attainment, specific practice, event, or outcome is inferred. No divisional chart or House 12-only trigger is used.',
    limitationNe: 'BPHS अध्याय ११ ले भाव ५ लाई यन्त्र/मन्त्र र भाव ९ लाई धर्म/तीर्थयात्रासँग जोड्छ। यी भाव-विषय सम्बन्ध मात्र हुन्; आस्था, दीक्षा, आध्यात्मिक उपलब्धि, विशेष अभ्यास, घटना वा परिणाम अनुमान गरिँदैन। कुनै वर्ग कुण्डली वा भाव १२-मात्रको सक्रियकर्ता प्रयोग हुँदैन।',
  }),
  relationship: Object.freeze({
    title: { en: 'Relationships and partnership', ne: 'सम्बन्ध र साझेदारी' },
    links: RELATIONSHIP_SOURCES,
    subjectEn: 'relationships and partnership',
    subjectNe: 'सम्बन्ध र साझेदारी',
    linkIntroEn: 'the returned D1 links touch the seventh-house or seventh-from-Venus factors',
    linkIntroNe: 'प्राप्त D1 सम्बन्धले सातौँ भाव वा शुक्रबाट सातौँ भावका कारकलाई छुन्छन्',
    noLinkEn: 'Neither current period lord occupies or rules the D1 seventh house or the D1 seventh-from-Venus house used here, so no relationship-specific emphasis is stated.',
    noLinkNe: 'कुनै पनि हालको अवधि स्वामीले यहाँ प्रयोग गरिएको D1 सातौँ भाव वा शुक्रबाट सातौँ D1 भावमा स्थिति वा स्वामित्व राख्दैन; त्यसैले सम्बन्ध-विशेष जोड बताइएको छैन।',
    dashaContextEn: 'Only current-period-lord occupation or sign-based lordship of D1 House 7 and the whole-sign seventh house from returned D1 Venus can activate this conditional theme.',
    dashaContextNe: 'हालका अवधि स्वामीको D1 भाव ७ र प्राप्त D1 शुक्रबाट समराशि गणनाको सातौँ भावमा स्थिति वा राशि-आधारित स्वामित्वले मात्र यो सशर्त विषय सक्रिय गर्न सक्छ।',
    limitationEn: 'BPHS Chapter 7 identifies Navamsha for spouse matters and the seventh from Venus as a factor; the returned D9 placements are context only and never activate this Dasha theme. This view does not determine relationship status, marriage timing, or any event or outcome.',
    limitationNe: 'BPHS अध्याय ७ ले जीवनसाथीका विषयमा नवांश र शुक्रबाट सातौँ भावलाई कारक मान्छ; प्राप्त D9 स्थिति सन्दर्भ मात्र हुन् र आफैँले यो दशा विषय सक्रिय गर्दैनन्। यो दृश्यले सम्बन्धको अवस्था, विवाहको समय वा कुनै घटना/परिणाम निर्धारण गर्दैन।',
  }),
});

export const JYOTISHA_TOPIC_OUTLOOK_KEYS = Object.freeze(Object.keys(TOPICS));

const uniqueHouseForPlanet = (chart, planet) => {
  const matches = chart?.houses?.filter((house) => Array.isArray(house.planets) && house.planets.includes(planet)) || [];
  return matches.length === 1 ? matches[0] : null;
};

const unavailable = (status, reason) => ({ status, reason });

const resolveDashaEvidence = (report, { requirePada = false } = {}) => {
  const d1 = report.divisionalCharts.find((chart) => chart.division === 'D1');
  if (!d1) return { error: unavailable('insufficient_data', {
    en: 'A validated D1 chart was not returned in this report view; no topic theme is inferred.',
    ne: 'यस प्रतिवेदन दृश्यमा मान्य D1 कुण्डली प्राप्त भएन; कुनै विषय अनुमान गरिँदैन।',
  }) };

  const current = report.vimshottariDasha?.current;
  if (!current || report.planetaryPositions.length !== PLANETS.length) return { error: unavailable('insufficient_data', {
    en: 'A validated current Vimshottari stack and all returned planetary-position rows are required for these conditional themes.',
    ne: 'यी सशर्त विषयका लागि मान्य हालको विम्शोत्तरी क्रम र प्राप्त सबै ग्रहस्थिति पङ्क्ति आवश्यक छन्।',
  }) };

  const positionsByPlanet = new Map(report.planetaryPositions.map((position) => [position.name, position]));
  const periodEvidence = [];
  for (const period of [current.mahadasha, current.antardasha]) {
    if (!period || !DASHA_LORDS.has(period.lord)) return { error: unavailable('insufficient_data', {
      en: 'A valid current Vimshottari Mahadasha and Antardasha were not returned.',
      ne: 'मान्य हालको विम्शोत्तरी महादशा र अन्तर्दशा प्राप्त भएन।',
    }) };
    const position = positionsByPlanet.get(period.lord);
    const placement = uniqueHouseForPlanet(d1, period.lord);
    if (!position?.sign || !position?.nakshatra || (requirePada && (!Number.isInteger(position.pada) || position.pada < 1 || position.pada > 4)) || !placement) return { error: unavailable('insufficient_data', {
      en: `A returned Rashi, Nakshatra${requirePada ? ', Pada,' : ''} or unique D1 placement is missing for ${period.lord}; no topic link is inferred.`,
      ne: `${period.lord} का लागि प्राप्त राशि, नक्षत्र${requirePada ? ', पाद,' : ''} वा अद्वितीय D1 स्थिति उपलब्ध छैन; विषयगत सम्बन्ध अनुमान गरिँदैन।`,
    }) };
    if (position.sign !== placement.sign || (position.house != null && position.house !== placement.house)) return { error: unavailable('contradictory_data', {
      en: `The returned D1 placement and planetary position disagree for ${period.lord}; no topic reading is shown.`,
      ne: `${period.lord} का लागि प्राप्त D1 स्थिति र ग्रहस्थितिबीच मेल छैन; विषयगत पठन देखाइँदैन।`,
    }) };

    const ownedHouses = d1.houses
      .filter((house) => RASHI_LORDS[house.signIndex] === period.lord)
      .map((house) => house.house);
    periodEvidence.push({ period, position, placement, ownedHouses });
  }
  return { d1, current, periodEvidence };
};

const periodLordFact = ({ period, position, placement, ownedHouses }) => {
  const ownershipEn = ownedHouses.length ? `rules D1 House${ownedHouses.length === 1 ? '' : 's'} ${ownedHouses.join(', ')}` : 'has no D1 sign-based house ownership assigned in this model';
  const ownershipNe = ownedHouses.length ? `D1 भाव ${ownedHouses.join(', ')} को स्वामी हो` : 'यो मोडेलमा D1 राशिमा आधारित भाव स्वामित्व दिइएको छैन';
  return {
    en: `${period.lord} is in ${position.sign} / ${position.nakshatra}${Number.isInteger(position.pada) ? ` Pada ${position.pada}` : ''}, D1 House ${placement.house}, and ${ownershipEn}`,
    ne: `${period.lord} ${position.sign} राशि / ${position.nakshatra} नक्षत्र${Number.isInteger(position.pada) ? ` पाद ${position.pada}` : ''} मा, D1 भाव ${placement.house} मा छ र ${ownershipNe}`,
  };
};

const buildPeriodFactorCheck = (periodEvidence, linksForPeriod, subjectEn, subjectNe) => {
  const rows = periodEvidence.map((item, index) => {
    const roleEn = index === 0 ? 'Mahadasha' : 'Antardasha';
    const roleNe = index === 0 ? 'महादशा' : 'अन्तर्दशा';
    const links = linksForPeriod(item);
    return {
      hasLink: links.length > 0,
      en: links.length
        ? `${roleEn} lord ${item.period.lord}: direct D1 topic link(s): ${links.join('; ')}.`
        : `${roleEn} lord ${item.period.lord}: no direct D1 link to the ${subjectEn} factors used here.`,
      ne: links.length
        ? `${roleNe} स्वामी ${item.period.lord}: प्रत्यक्ष D1 विषयगत सम्बन्ध: ${links.join('; ')}।`
        : `${roleNe} स्वामी ${item.period.lord}: यहाँ प्रयोग गरिएका ${subjectNe} कारकसँग प्रत्यक्ष D1 सम्बन्ध छैन।`,
    };
  });
  const linkedCount = rows.filter((row) => row.hasLink).length;
  const qualification = linkedCount === 2
    ? {
      en: 'Both lords have links within this limited factor set; this supports only a conditional topic emphasis, not a favorable or adverse outcome.',
      ne: 'यस सीमित कारक समूहमा दुवै स्वामीका सम्बन्ध छन्; यसले सशर्त विषयगत जोड मात्र जनाउँछ, अनुकूल वा प्रतिकूल परिणाम होइन।',
    }
    : linkedCount === 1
      ? {
        en: 'Only one lord has a direct topic link, so the topic evidence is partial. The other lord’s missing link is not evidence of an opposite or adverse result.',
        ne: 'एउटा स्वामीसँग मात्र प्रत्यक्ष विषयगत सम्बन्ध छ, त्यसैले विषयगत प्रमाण आंशिक छ। अर्को स्वामीको सम्बन्ध नदेखिनु विपरीत वा प्रतिकूल परिणामको प्रमाण होइन।',
      }
      : {
        en: 'Neither lord has a direct topic link in this factor set; no topic-specific emphasis is stated. This is not an adverse or opposite-outcome finding.',
        ne: 'यस कारक समूहमा कुनै पनि स्वामीको प्रत्यक्ष विषयगत सम्बन्ध छैन; विषय-विशेष जोड बताइएको छैन। यो प्रतिकूल वा विपरीत परिणामको निष्कर्ष होइन।',
      };
  return {
    en: `${rows.map((row) => row.en).join(' ')} ${qualification.en}`,
    ne: `${rows.map((row) => row.ne).join(' ')} ${qualification.ne}`,
  };
};

const buildVargaContext = (report, division, periodEvidence) => {
  const chart = report.divisionalCharts.find((item) => item.division === division);
  if (!chart) return division === 'D24' ? {
    en: 'No validated D24 chart was returned; no divisional learning context is inferred.',
    ne: 'मान्य D24 कुण्डली प्राप्त भएन; वर्गीय अध्ययन सन्दर्भ अनुमान गरिँदैन।',
  } : {
    en: 'No validated D2 chart was returned; no divisional resource context is inferred.',
    ne: 'मान्य D2 कुण्डली प्राप्त भएन; वर्गीय स्रोत सन्दर्भ अनुमान गरिँदैन।',
  };

  const facts = periodEvidence.map(({ period }) => {
    const placement = uniqueHouseForPlanet(chart, period.lord);
    return placement ? `${period.lord} · House ${placement.house} · ${placement.sign}` : null;
  });
  if (facts.some((fact) => !fact)) return division === 'D24' ? {
    en: 'A validated D24 chart was returned, but a unique placement for each current period lord is unavailable; no D24 placement is inferred.',
    ne: 'मान्य D24 कुण्डली प्राप्त भए पनि प्रत्येक हालका अवधि स्वामीको अद्वितीय स्थिति उपलब्ध छैन; D24 स्थिति अनुमान गरिँदैन।',
  } : {
    en: 'A validated D2 chart was returned, but a unique placement for each current period lord is unavailable; no D2 placement is inferred.',
    ne: 'मान्य D2 कुण्डली प्राप्त भए पनि प्रत्येक हालका अवधि स्वामीको अद्वितीय स्थिति उपलब्ध छैन; D2 स्थिति अनुमान गरिँदैन।',
  };
  return division === 'D24' ? {
    en: `Returned D24 learning context only: ${facts.join('; ')}. This chart is not an independent Dasha trigger.`,
    ne: `प्राप्त D24 अध्ययन सन्दर्भ मात्र: ${facts.join('; ')}। यो कुण्डली स्वतन्त्र दशा सक्रियकर्ता होइन।`,
  } : {
    en: `Returned D2 resource context only: ${facts.join('; ')}. This chart is not an independent Dasha trigger.`,
    ne: `प्राप्त D2 स्रोत सन्दर्भ मात्र: ${facts.join('; ')}। यो कुण्डली स्वतन्त्र दशा सक्रियकर्ता होइन।`,
  };
};

const buildD9RelationshipContext = (report, periodEvidence) => {
  const chart = report.divisionalCharts.find((item) => item.division === 'D9');
  if (!chart) return {
    en: 'No validated D9 Navamsha chart was returned; no D9 relationship context is shown.',
    ne: 'मान्य D9 नवांश कुण्डली प्राप्त भएन; D9 सम्बन्ध-सन्दर्भ देखाइएको छैन।',
  };
  const facts = periodEvidence.map(({ period }) => {
    const placement = uniqueHouseForPlanet(chart, period.lord);
    return placement ? `${period.lord} · House ${placement.house} · ${placement.sign}` : null;
  });
  if (facts.some((fact) => !fact)) return {
    en: 'A validated D9 Navamsha chart was returned, but a unique placement for each current period lord is unavailable; no D9 placement is inferred.',
    ne: 'मान्य D9 नवांश कुण्डली प्राप्त भए पनि प्रत्येक हालका अवधि स्वामीको अद्वितीय स्थिति उपलब्ध छैन; D9 स्थिति अनुमान गरिँदैन।',
  };
  return {
    en: `Returned D9 Navamsha spouse-chart placements are context only: ${facts.join('; ')}. D9 does not activate this Dasha theme or establish a relationship outcome.`,
    ne: `प्राप्त D9 नवांश जीवनसाथी-कुण्डली स्थिति सन्दर्भ मात्र हुन्: ${facts.join('; ')}। D9 ले यो दशा विषय सक्रिय गर्दैन वा सम्बन्धको परिणाम स्थापित गर्दैन।`,
  };
};

const buildTopicOutlook = (report, topic, evidence) => {
  if (evidence.error) return { ...evidence.error, sources: topic.links };
  const { current, periodEvidence } = evidence;
  const linkedHouses = topic.d1Houses;
  const linksForPeriod = ({ period, placement, ownedHouses }) => [
    ...(linkedHouses.includes(placement.house) ? [`${period.lord} occupies D1 House ${placement.house}`] : []),
    ...ownedHouses.filter((house) => linkedHouses.includes(house)).map((house) => `${period.lord} rules D1 House ${house}`),
  ];
  const d1Links = [...new Set(periodEvidence.flatMap(linksForPeriod))];
  const periodFactors = buildPeriodFactorCheck(periodEvidence, linksForPeriod, topic.subjectEn, topic.subjectNe);
  const factsEn = periodEvidence.map(periodLordFact).map((item) => item.en);
  const factsNe = periodEvidence.map(periodLordFact).map((item) => item.ne);
  const stack = `${current.mahadasha.lord} / ${current.antardasha.lord}`;
  const returnedFacts = {
    en: `At this report’s calculation snapshot, the current Vimshottari Mahadasha / Antardasha is ${stack}. ${factsEn.join('; ')}.`,
    ne: `यस प्रतिवेदनको गणना स्न्यापसटमा हालको विम्शोत्तरी महादशा / अन्तर्दशा ${stack} हो। ${factsNe.join('; ')}।`,
  };
  const interpretation = d1Links.length
    ? {
      en: `${topic.linkIntroEn.charAt(0).toUpperCase()}${topic.linkIntroEn.slice(1)} (${d1Links.join('; ')}), so the period may be read as a conditional emphasis on ${topic.subjectEn}. This does not state a particular result or event.`,
      ne: `${topic.linkIntroNe} (${d1Links.join('; ')}), त्यसैले यस अवधिलाई ${topic.subjectNe} मा सशर्त जोडका रूपमा पढ्न सकिन्छ। यसले कुनै विशेष परिणाम वा घटना बताउँदैन।`,
    }
    : { en: topic.noLinkEn, ne: topic.noLinkNe };
  const summary = {
    en: `${returnedFacts.en} ${interpretation.en}`,
    ne: `${returnedFacts.ne} ${interpretation.ne}`,
  };

  return {
    status: 'available',
    stack,
    summary,
    pratyantardashaContext: buildCurrentPratyantardashaContext(report),
    d1Context: { en: topic.dashaContextEn, ne: topic.dashaContextNe },
    returnedFacts,
    interpretation,
    periodFactors,
    divisionalContext: topic.divisions?.length ? buildVargaContext(report, topic.divisions[0], periodEvidence) : null,
    disclosure: {
      en: `Deterministic, source-linked, non-AI conditional ${topic.title.en.toLowerCase()} theme; not an event, date, academic-result, money-amount, or financial-advice forecast. The classical framework considers additional chart factors, including strength and aspects/associations, which this view does not assess. ${topic.limitationEn} Local positions and Dasha timing are approximate and not ephemeris-certified.`,
      ne: `नियममा आधारित, स्रोत-सन्दर्भित, AI-विहीन सशर्त ${topic.title.ne} विषय हो; घटना, मिति, शैक्षिक नतिजा, धनराशि वा वित्तीय सल्लाहको भविष्यवाणी होइन। शास्त्रीय ढाँचाले ग्रहबल र दृष्टि/सम्बन्धसहित थप कुण्डली कारक विचार गर्छ, जसको यो दृश्यले मूल्याङ्कन गर्दैन। ${topic.limitationNe} स्थानीय ग्रहस्थिति र दशा समय अनुमानित हुन्, इफेमेरिसबाट प्रमाणित छैनन्।`,
    },
    sources: topic.links,
  };
};

const buildRelationshipOutlook = (report, topic, evidence) => {
  if (evidence.error) return { ...evidence.error, sources: topic.links };
  const { d1, current, periodEvidence } = evidence;
  const seventhHouse = d1.houses.find((house) => house.house === 7);
  const venusPlacement = uniqueHouseForPlanet(d1, 'Venus');
  if (!seventhHouse || !venusPlacement) return {
    ...unavailable('insufficient_data', {
      en: 'A validated D1 seventh house and a unique returned Venus placement are required to identify the seventh-from-Venus house; no relationship theme is inferred.',
      ne: 'शुक्रबाट सातौँ भाव पहिचान गर्न मान्य D1 सातौँ भाव र शुक्रको अद्वितीय प्राप्त स्थिति आवश्यक छन्; सम्बन्ध विषय अनुमान गरिँदैन।',
    }),
    sources: topic.links,
  };

  const venusPosition = report.planetaryPositions.find((position) => position.name === 'Venus');
  if (!venusPosition?.sign) return {
    ...unavailable('insufficient_data', {
      en: 'A returned Venus Rashi is required to confirm the D1 seventh-from-Venus reference; no relationship theme is inferred.',
      ne: 'D1 शुक्रबाट सातौँ भावको सन्दर्भ पुष्टि गर्न प्राप्त शुक्र राशि आवश्यक छ; सम्बन्ध विषय अनुमान गरिँदैन।',
    }),
    sources: topic.links,
  };
  if (venusPosition.sign !== venusPlacement.sign || (venusPosition.house != null && venusPosition.house !== venusPlacement.house)) return {
    ...unavailable('contradictory_data', {
      en: 'The returned D1 Venus placement and planetary position disagree; no relationship reading is shown.',
      ne: 'प्राप्त D1 शुक्र स्थिति र ग्रहस्थितिबीच मेल छैन; सम्बन्ध पठन देखाइँदैन।',
    }),
    sources: topic.links,
  };

  const seventhFromVenusNumber = ((venusPlacement.house - 1 + 6) % 12) + 1;
  const seventhFromVenus = d1.houses.find((house) => house.house === seventhFromVenusNumber);
  if (!seventhFromVenus) return {
    ...unavailable('insufficient_data', {
      en: 'The validated D1 chart does not contain the whole-sign house needed for the seventh-from-Venus link; no relationship theme is inferred.',
      ne: 'मान्य D1 कुण्डलीमा शुक्रबाट सातौँ सम्बन्धका लागि चाहिने समराशि भाव छैन; सम्बन्ध विषय अनुमान गरिँदैन।',
    }),
    sources: topic.links,
  };

  const factors = [
    { house: seventhHouse, labelEn: 'seventh house' },
    { house: seventhFromVenus, labelEn: 'seventh from Venus' },
  ];
  const linksForPeriod = ({ period, placement }) => factors.flatMap(({ house, labelEn }) => [
    ...(placement.house === house.house ? [`${period.lord} occupies D1 House ${house.house} (${labelEn})`] : []),
    ...(RASHI_LORDS[house.signIndex] === period.lord ? [`${period.lord} rules D1 House ${house.house} (${labelEn})`] : []),
  ]);
  const d1Links = [...new Set(periodEvidence.flatMap(linksForPeriod))];
  const periodFactors = buildPeriodFactorCheck(periodEvidence, linksForPeriod, 'seventh-house or seventh-from-Venus relationship', 'सातौँ भाव वा शुक्रबाट सातौँ भावसँग सम्बन्धित');
  const factsEn = periodEvidence.map(periodLordFact).map((item) => item.en);
  const factsNe = periodEvidence.map(periodLordFact).map((item) => item.ne);
  const stack = `${current.mahadasha.lord} / ${current.antardasha.lord}`;
  const returnedFacts = {
    en: `At this report’s calculation snapshot, the current Vimshottari Mahadasha / Antardasha is ${stack}. ${factsEn.join('; ')}.`,
    ne: `यस प्रतिवेदनको गणना स्न्यापसटमा हालको विम्शोत्तरी महादशा / अन्तर्दशा ${stack} हो। ${factsNe.join('; ')}।`,
  };
  const interpretation = d1Links.length
    ? {
      en: `${topic.linkIntroEn.charAt(0).toUpperCase()}${topic.linkIntroEn.slice(1)} (${d1Links.join('; ')}), so the period may be read as a conditional emphasis on ${topic.subjectEn}. This does not state relationship status or a particular event or outcome.`,
      ne: `${topic.linkIntroNe} (${d1Links.join('; ')}), त्यसैले यस अवधिलाई ${topic.subjectNe} मा सशर्त जोडका रूपमा पढ्न सकिन्छ। यसले सम्बन्धको अवस्था वा कुनै विशेष घटना/परिणाम बताउँदैन।`,
    }
    : { en: topic.noLinkEn, ne: topic.noLinkNe };
  const summary = {
    en: `${returnedFacts.en} ${interpretation.en}`,
    ne: `${returnedFacts.ne} ${interpretation.ne}`,
  };
  const houseContextEn = `D1 House 7 (${seventhHouse.sign}; lord ${RASHI_LORDS[seventhHouse.signIndex]}) and D1 House ${seventhFromVenus.house} (${seventhFromVenus.sign}; lord ${RASHI_LORDS[seventhFromVenus.signIndex]}), counted as the whole-sign seventh from returned Venus in House ${venusPlacement.house}, are the only D1 topic links used.`;
  const houseContextNe = `D1 भाव ७ (${seventhHouse.sign}; स्वामी ${RASHI_LORDS[seventhHouse.signIndex]}) र D1 भाव ${seventhFromVenus.house} (${seventhFromVenus.sign}; स्वामी ${RASHI_LORDS[seventhFromVenus.signIndex]}), प्राप्त शुक्रको भाव ${venusPlacement.house} बाट समराशि गणनाको सातौँ, मात्र D1 विषयगत सम्बन्ध हुन्।`;

  return {
    status: 'available',
    stack,
    summary,
    pratyantardashaContext: buildCurrentPratyantardashaContext(report),
    d1Context: { en: houseContextEn, ne: houseContextNe },
    returnedFacts,
    interpretation,
    periodFactors,
    divisionalContext: buildD9RelationshipContext(report, periodEvidence),
    disclosure: {
      en: `Deterministic, source-linked, non-AI conditional relationship theme; not a relationship-status, marriage-timing, event, or outcome forecast. Classical judgment considers additional factors, including strength, aspects, and associations, which this view does not assess. ${topic.limitationEn} Local positions and Dasha timing are approximate and not ephemeris-certified.`,
      ne: `नियममा आधारित, स्रोत-सन्दर्भित, AI-विहीन सशर्त सम्बन्ध विषय हो; सम्बन्धको अवस्था, विवाह समय, घटना वा परिणामको भविष्यवाणी होइन। शास्त्रीय मूल्याङ्कनले ग्रहबल, दृष्टि र सम्बन्धसहित थप कारक विचार गर्छ, जसको यो दृश्यले मूल्याङ्कन गर्दैन। ${topic.limitationNe} स्थानीय ग्रहस्थिति र दशा समय अनुमानित हुन्, इफेमेरिसबाट प्रमाणित छैनन्।`,
    },
    sources: topic.links,
  };
};

/**
 * Build bounded education, wealth/resource, family/home, travel, and relationship themes from validated assigned report facts.
 * D1 current-period lord links are the only Dasha topic trigger; D24, D2, and D9 are contextual only where defined.
 */
export const buildJyotishaTopicOutlooks = (featureData) => {
  const report = buildJyotishaReportPreview(featureData, {});
  const evidence = resolveDashaEvidence(report);
  const familyEvidence = resolveDashaEvidence(report, { requirePada: true });
  const travelEvidence = resolveDashaEvidence(report, { requirePada: true });
  const relationshipEvidence = resolveDashaEvidence(report, { requirePada: true });
  return {
    education: buildTopicOutlook(report, TOPICS.education, evidence),
    wealth: buildTopicOutlook(report, TOPICS.wealth, evidence),
    family: buildTopicOutlook(report, TOPICS.family, familyEvidence),
    travel: buildTopicOutlook(report, TOPICS.travel, travelEvidence),
    spirituality: buildTopicOutlook(report, TOPICS.spirituality, resolveDashaEvidence(report, { requirePada: true })),
    relationship: buildRelationshipOutlook(report, TOPICS.relationship, relationshipEvidence),
  };
};
