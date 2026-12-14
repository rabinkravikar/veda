import PDFDocument from 'pdfkit';
import { fileURLToPath } from 'node:url';
import { SOUTH_INDIAN_RASHI_POSITIONS } from '../../../shared/kundali-chart-layout.js';
import {
  createJyotishaReportCapabilitySnapshot,
  normalizeJyotishaReportCapabilitySnapshot,
} from '../../../shared/jyotisha-report-capabilities.js';
import { buildValidatedCurrentTransitSnapshot } from '../../../shared/jyotisha-transit-snapshot.js';
import { buildTransitNatalSameSignComparison, buildWholeSignTransitHouseProjection } from '../../../shared/jyotisha-transit-projection.js';
import { buildParashariDignityFacts, classifyParashariSignDignity, PARASHARI_DIGNITY_CATEGORY_LABELS, validateParashariDignityFacts } from '../../../shared/jyotisha-planetary-dignity.js';
import { buildParashariCombustionFacts, validateParashariCombustionFacts } from '../../../shared/jyotisha-combustion.js';
import { buildCurrentSaturnMoonTransitClassification, formatSaturnMoonTransitClassification } from '../../../shared/jyotisha-saturn-moon-transit.js';
import { validateYoginiDashaFacts } from '../../../shared/yogini-dasha.js';
import { validateAshtottariDashaFacts } from '../../../shared/ashtottari-dasha.js';
import { buildAshtottariPratyantardashaBreakdown } from '../../../shared/ashtottari-pratyantardasha.js';
import { buildCharaKarakas, validateCharaKarakas } from '../../../shared/jyotisha-chara-karaka.js';
import { attachParashariDignityToCharaKarakas } from '../../../shared/jyotisha-chara-dignity.js';
import { validateParashariCharaDashaSignOrder } from '../../../shared/jyotisha-chara-dasha.js';
import { getKundaliGenderLabel, isKundaliGenderValue } from '../../../shared/jyotisha-gender.js';
import { inspectVimshottariDashaSnapshot } from '../../../shared/jyotisha-dasha-snapshot.js';
import { JYOTISHA_PLANETARY_METHOD_ACCURACY, JYOTISHA_VIMSHOTTARI_TIMING_ACCURACY } from '../../../shared/jyotisha-disclosures.js';

const FONT_PATH = fileURLToPath(new URL('../../assets/fonts/NotoSansDevanagari-Regular.ttf', import.meta.url));
const LATIN_FONT_PATH = fileURLToPath(new URL('../../assets/fonts/NotoSans-Regular.ttf', import.meta.url));
export const JYOTISHA_PDF_TEMPLATE_VERSION = 'kundali-facts-v7';

const FIELD_LABELS = Object.freeze({
  birthName: ['Name', 'नाम'],
  birthGender: ['Gender (user-provided metadata)', 'लिङ्ग (प्रयोगकर्ताले दिएको मेटाडेटा)'],
  birthDateAd: ['Birth date · Gregorian / AD', 'जन्म मिति · ग्रेगोरियन / ई.सं.'],
  birthDateBs: ['Birth date · Bikram Sambat / BS', 'जन्म मिति · विक्रम संवत्'],
  birthTime: ['Local birth time', 'स्थानीय जन्म समय'],
  birthCountry: ['Country', 'देश'],
  birthPlace: ['Birthplace', 'जन्मस्थान'],
  latitude: ['Latitude', 'अक्षांश'],
  longitude: ['Longitude', 'देशान्तर'],
  timezone: ['IANA timezone', 'IANA समय क्षेत्र'],
  calculationMethod: ['Calculation method', 'गणना विधि'],
  ayanamsha: ['Ayanamsha', 'अयनांश'],
  reportDate: ['Report date', 'प्रतिवेदन मिति'],
  reportId: ['Saved report ID', 'सुरक्षित प्रतिवेदन ID'],
  lagna: ['Lagna', 'लग्न'],
  moonSign: ['Moon sign', 'चन्द्र राशि'],
  moonNakshatra: ['Moon Nakshatra / Pada', 'चन्द्र नक्षत्र / पाद'],
  planetaryLongitude: ['Sidereal longitude', 'निरयन देशान्तर'],
  planetarySign: ['Rashi / sign', 'राशि'],
  planetaryDegree: ['Degree in sign', 'राशिभित्रको अंश'],
  planetaryHouse: ['Whole-sign house', 'समराशि भाव'],
  planetaryNakshatra: ['Nakshatra', 'नक्षत्र'],
  planetaryPada: ['Pada', 'पाद'],
  planetaryMotionDirection: ['Motion estimate', 'गतिको अनुमान'],
  planetaryDailyMotion: ['Daily motion estimate (°/day)', 'दैनिक गति अनुमान (°/दिन)'],
  planetaryDignity: ['Limited BPHS sign / degree category', 'सीमित BPHS राशि / अंश वर्गीकरण'],
  planetaryCombustion: ['Combustion status · BPHS Chapter 92, verse 2', 'अस्त स्थिति · BPHS अध्याय ९२, श्लोक २'],
  charaKarakas: ['Jaimini Chara Karakas · numeric role ranking', 'जैमिनी चर कारक · संख्यात्मक भूमिका क्रम'],
  charaDashaSequence: ['BPHS Chara Dasha · sign order only', 'BPHS चर दशा · राशि क्रम मात्र'],
  transitHouseFromLagna: ['Transit house from Lagna', 'लग्नबाट गोचर भाव'],
  transitHouseFromMoon: ['Transit house from Moon', 'चन्द्रबाट गोचर भाव'],
  transitReferenceLagna: ['D1 Lagna sign', 'D1 लग्न राशि'],
  transitReferenceMoon: ['D1 Moon sign', 'D1 चन्द्र राशि'],
  transitNatalSameSign: ['Natal planets in the same sign', 'गोचरकै राशिमा रहेका जन्मकालीन ग्रह'],
});

const SECTION_LABELS = Object.freeze({
  title: ['Vedic Jyotisha chart report', 'वैदिक ज्योतिष कुण्डली प्रतिवेदन'],
  birth: ['Birth information and calculation', 'जन्म विवरण र गणना'],
  charts: ['Returned divisional chart placements', 'प्राप्त वर्ग कुण्डलीका ग्रह स्थिति'],
  northIndianLayout: ['North Indian house-first layout', 'उत्तर भारतीय भाव-आधारित ढाँचा'],
  southIndianLayout: ['South Indian fixed-sign layout', 'दक्षिण भारतीय स्थिर-राशि ढाँचा'],
  planets: ['Returned natal planetary data', 'प्राप्त जन्मकालीन ग्रह विवरण'],
  charaKarakas: ['Seven Chara Karakas · numeric ranking and optional category', 'सात चर कारक · संख्यात्मक क्रम र वैकल्पिक वर्गीकरण'],
  charaUnavailable: ['The selected Chara Karaka field could not be calculated because seven consistent returned classical-graha positions were unavailable.', 'सुसंगत सात शास्त्रीय ग्रह स्थिति प्राप्त नभएकाले चयन गरिएको चर कारक क्षेत्र गणना गर्न सकिएन।'],
  charaDisclosure: ['Roles rank Sun through Saturn by descending within-sign sidereal degree; Rahu and Ketu are excluded. Positions inherit the local astronomical approximation. When the separate dignity field is selected, its limited BPHS sign/degree category is shown; it is not an overall strength or interpretation. No prediction is included.', 'राशिभित्रको घट्दो सायन अंशअनुसार सूर्यदेखि शनिसम्म क्रमबद्ध गरिन्छ; राहु र केतु समावेश छैनन्। स्थिति स्थानीय खगोलीय अनुमानमा आधारित छन्। छुट्टै गरिमा क्षेत्र चयन हुँदा मात्र यसको सीमित BPHS राशि/अंश वर्गीकरण देखाइन्छ; यो समग्र ग्रहबल वा व्याख्या होइन। भविष्यवाणी समावेश छैन।'],
  charaDashaSequence: ['BPHS Chara Dasha · sign order only', 'BPHS चर दशा · राशि क्रम मात्र'],
  charaDashaUnavailable: ['The selected Chara Dasha sequence could not be validated against the returned Lagna.', 'चयन गरिएको चर दशा क्रम प्राप्त लग्नसँग प्रमाणीकरण गर्न सकिएन।'],
  charaDashaDirection: ['9th-house sign', '९औँ भावको राशि'],
  charaDashaPadaGroup: ['pada group', 'पाद समूह'],
  charaDashaOdd: ['odd', 'बिजोड'],
  charaDashaEven: ['even', 'जोड'],
  charaDashaForward: ['forward', 'अगाडि'],
  charaDashaReverse: ['reverse', 'उल्टो'],
  charaDashaDisclosure: ['BPHS Chapter 46 verses 155–156 and 167: twelve-sign order only, starting at Lagna; direction follows the odd/even three-sign pada group of the 9th-house sign. No period years, dates, results, or predictions are included.', 'BPHS अध्याय ४६ श्लोक १५५–१५६ र १६७: लग्नबाट सुरु हुने १२-राशि क्रम मात्र; दिशा ९औँ भावको राशिको बिजोड/जोड तीन-राशि पाद समूहअनुसार हुन्छ। अवधि-वर्ष, मिति, फल वा भविष्यवाणी समावेश छैन।'],
  planetaryDignityDisclosure: [
    'Limited sign/degree classification of the seven classical grahas from BPHS Chapter 3, verses 49–54, applied to returned local positions. Positions are approximate; this is not an overall strength or affliction assessment. Rahu and Ketu are not classified by this table.',
    'BPHS अध्याय ३, श्लोक ४९–५४ को सात शास्त्रीय ग्रहको सीमित राशि/अंश वर्गीकरण प्राप्त स्थानीय ग्रहस्थितिमा लागू गरिएको हो। स्थिति अनुमानित छन्; यो समग्र ग्रहबल वा पीडा मूल्याङ्कन होइन। यस तालिकाले राहु र केतुलाई वर्गीकृत गर्दैन।',
  ],
  planetaryDignityUnavailable: [
    'The selected dignity field could not be classified because valid returned sign/degree positions were unavailable.',
    'मान्य प्राप्त राशि/अंश उपलब्ध नभएकाले चयन गरिएको गरिमा क्षेत्र वर्गीकृत गर्न सकिएन।',
  ],
  planetaryCombustionDisclosure: [
    'BPHS Chapter 92, verse 2 single-orb convention; combust only when shortest circular Sun separation is strictly less than the listed orb. The same orb is used regardless of motion direction. Returned positions are approximate; this is not a strength, affliction, or prediction assessment.',
    'BPHS अध्याय ९२, श्लोक २ को एकल-सीमा परम्परा; सूर्यसँगको सबैभन्दा छोटो वृत्तीय दूरी दिइएको सीमाभन्दा कडाइका साथ कम हुँदा मात्र अस्त हुन्छ। गति दिशाले सीमा बदलिँदैन। प्राप्त स्थिति अनुमानित हुन्; यो ग्रहबल, पीडा वा भविष्यवाणीको मूल्याङ्कन होइन।',
  ],
  planetaryCombustionUnavailable: [
    'The selected combustion field could not be classified because a complete, valid set of returned planetary longitudes was unavailable.',
    'पूर्ण र मान्य प्राप्त ग्रह देशान्तर उपलब्ध नभएकाले चयन गरिएको अस्त क्षेत्र वर्गीकृत गर्न सकिएन।',
  ],
  combust: ['Combust', 'अस्त'],
  notCombust: ['Not combust', 'अस्त नभएको'],
  planetaryMethodAccuracy: [JYOTISHA_PLANETARY_METHOD_ACCURACY.en, JYOTISHA_PLANETARY_METHOD_ACCURACY.ne],
  dashaTimingAccuracy: [JYOTISHA_VIMSHOTTARI_TIMING_ACCURACY.en, JYOTISHA_VIMSHOTTARI_TIMING_ACCURACY.ne],
  dasha: ['Returned Vimshottari and numeric Yogini Dasha facts', 'प्राप्त विम्शोत्तरी र संख्यात्मक योगिनी दशा तथ्य'],
  dashaAsOf: ['Dasha calculation timestamp (UTC)', 'दशा गणना समय (UTC)'],
  dashaTimestampDisclosure: ['This timestamp records when the local calculation selected the period stack; it is not ephemeris validation or prediction eligibility.', 'यो समयले स्थानीय गणनाले अवधि क्रम छानेको क्षण अभिलेख गर्छ; यसले इफेमेरिस प्रमाणीकरण वा भविष्यवाणी योग्यता स्थापित गर्दैन।'],
  dashaSnapshotStale: ['Current-period values omitted because the returned boundaries no longer contain this report-generation time.', 'प्राप्त अवधि सीमाभित्र प्रतिवेदन सिर्जना समय नपरेकाले हालको अवधि मान हटाइएको छ।'],
  dashaSnapshotUnverifiable: ['Current-period values omitted because timestamp or period-boundary checks are missing, invalid, or inconsistent.', 'समय वा अवधि-सीमा जाँच नभएको, अमान्य वा असंगत भएकाले हालको अवधि मान हटाइएको छ।'],
  dashaTimeline: ['Age-indexed Vimshottari timeline', 'उमेरअनुसार विम्शोत्तरी समयरेखा'],
  yogini: ['Yogini Dasha · numeric sequence and birth balance only', 'योगिनी दशा · संख्यात्मक क्रम र जन्ममा बाँकी अवधि मात्र'],
  yoginiDisclosure: [
    'Manasagari 1–8-year periods and /36 Antardasha rule; dates and period-result interpretations are not included. Moon positions inherit the local approximation.',
    'मानसागरीका १–८ वर्षका अवधि र /३६ अन्तर्दशा नियम; मिति र अवधिफल व्याख्या समावेश छैन। चन्द्र स्थिति स्थानीय अनुमानमा आधारित छ।',
  ],
  yoginiNakshatra: ['Birth Moon Nakshatra', 'जन्म चन्द्र नक्षत्र'],
  yoginiBirthLord: ['Birth Mahadasha', 'जन्म महादशा'],
  yoginiElapsed: ['Elapsed at birth (years)', 'जन्मसम्म बितेको अवधि (वर्ष)'],
  yoginiBalance: ['Birth balance (years)', 'जन्ममा बाँकी अवधि (वर्ष)'],
  yoginiSequence: ['Mahadasha sequence (years)', 'महादशा क्रम (वर्ष)'],
  yoginiAntardashas: ['Birth-Mahadasha Antardasha durations (years)', 'जन्म महादशाका अन्तर्दशा अवधि (वर्ष)'],
  yoginiFormula: ['Antardasha duration = major-period years × subperiod-lord years ÷ 36.', 'अन्तर्दशा अवधि = महादशाका वर्ष × अन्तर्दशा स्वामीका वर्ष ÷ ३६।'],
  ashtottari: ['Ashtottari Dasha · numeric facts only', 'अष्टोत्तरी दशा · संख्यात्मक तथ्य मात्र'],
  ashtottariDisclosure: ['BPHS Chapter 46 numeric sequence and birth balance plus Chapter 51 verses 1–2 numeric Antardasha and nested Pratyantardasha durations. The local Moon longitude uses a longitude-fraction model for the special Uttara Ashadha/Abhijit/Shravana spans. Verse 23 day/night-paksha and chart-conditional Moon/Mercury classifications are not evaluated. No exact dates, period results, or predictions are included.', 'BPHS अध्याय ४६ को संख्यात्मक क्रम र जन्ममा बाँकी अवधि तथा अध्याय ५१ श्लोक १–२ का संख्यात्मक अन्तर्दशा र तहगत प्रत्यन्तर्दशा अवधि मात्र। स्थानीय चन्द्र देशान्तरले उत्तराषाढा/अभिजित/श्रवणका विशेष खण्डका लागि देशान्तर-अंश मोडेल प्रयोग गर्छ। श्लोक २३ को पक्ष/दिन-रात र कुण्डलीअनुसार बदलिने चन्द्र/बुध वर्गीकरण मूल्याङ्कन गरिएको छैन। ठ्याक्कै मिति, अवधिफल वा भविष्यवाणी समावेश छैन।'],
  ashtottariLegacyBalanceDisclosure: ['Legacy v1 snapshot: elapsed and balance values cover only the share of the birth Nakshatra, not the full birth Mahadasha. The saved values are preserved as recorded.', 'पुरानो v1 स्न्यापसट: बितेको र बाँकी मान जन्म नक्षत्रको हिस्सामा मात्र लागू हुन्छन्, पूर्ण जन्म महादशामा होइन। सुरक्षित मानहरू अभिलेखअनुसार जस्ताको तस्तै राखिएका छन्।'],
  ashtottariEligibilityUnavailable: ['Not applicable: the BPHS Chapter 46 verse 17 Rahu condition is not met.', 'लागू हुँदैन: BPHS अध्याय ४६ श्लोक १७ को राहु सर्त पूरा भएको छैन।'],
  ashtottariNakshatra: ['Birth Moon Nakshatra', 'जन्म चन्द्र नक्षत्र'],
  ashtottariBirthLord: ['Birth Mahadasha', 'जन्म महादशा'],
  ashtottariElapsed: ['Elapsed at birth (years)', 'जन्मसम्म बितेको अवधि (वर्ष)'],
  ashtottariBalance: ['Birth balance (years)', 'जन्ममा बाँकी अवधि (वर्ष)'],
  ashtottariSequence: ['108-year Mahadasha order (years)', '१०८-वर्षीय महादशा क्रम (वर्ष)'],
  ashtottariAntardashas: ['Birth-Mahadasha Antardasha durations (years)', 'जन्म महादशाका अन्तर्दशा अवधि (वर्ष)'],
  ashtottariFormula: ['Antardasha duration = major-period years × subperiod-lord years ÷ 108; the sequence starts with the Mahadasha lord.', 'अन्तर्दशा अवधि = महादशाका वर्ष × अन्तर्दशा स्वामीका वर्ष ÷ १०८; क्रम महादशा स्वामीबाट सुरु हुन्छ।'],
  ashtottariPratyantardashas: ['Birth-Mahadasha Pratyantardasha durations (years)', 'जन्म महादशाका प्रत्यन्तर्दशा अवधि (वर्ष)'],
  ashtottariPratyantardashaFormula: ['Pratyantardasha duration = Antardasha years × subperiod-lord years ÷ 108; each sequence starts with its parent Antardasha lord (BPHS Chapter 51.1–2).', 'प्रत्यन्तर्दशा अवधि = अन्तर्दशाका वर्ष × प्रत्यन्तर्दशा स्वामीका वर्ष ÷ १०८; प्रत्येक क्रम आफ्नै अन्तर्दशा स्वामीबाट सुरु हुन्छ (BPHS अध्याय ५१.१–२)।'],
  ashtakavarga: ['Numeric Ashtakavarga · no interpretation', 'अष्टकवर्गका संख्यात्मक मान · व्याख्या होइन'],
  transits: ['Returned transit snapshot', 'प्राप्त गोचर विवरण'],
  transitUnavailable: ['Returned transit data did not pass validation and was omitted.', 'प्राप्त गोचर विवरण प्रमाणीकरणमा सफल नभएकाले हटाइएको छ।'],
  transitMotionDisclosure: [
    'Daily-motion values are centered 24-hour differences of locally calculated sidereal longitudes. Rahu/Ketu use mean-node motion; estimates can blur near stations and are not ephemeris-certified. No station or event dates are inferred.',
    'दैनिक गति मान स्थानीय रूपमा गणना गरिएका निरयन देशान्तरको केन्द्रित २४-घण्टे अन्तर हुन्। राहु/केतुमा औसत नोड गति प्रयोग हुन्छ; ग्रह स्थिर हुने समयनजिक अनुमान अस्पष्ट हुन सक्छन् र प्रमाणित इफेमेरिस होइनन्। स्थिर हुने वा घटनाका मिति निकालिँदैनन्।',
  ],
  transitHouseDisclosure: ['Whole-sign houses are numeric sign counts from validated D1 Lagna/Moon signs to validated transit signs; no outcomes are inferred.', 'समराशि भाव मान्य D1 लग्न/चन्द्र राशि र मान्य गोचर राशिबीचको संख्यात्मक राशि गणना मात्र हुन्; कुनै परिणामको निष्कर्ष निकालिएको छैन।'],
  transitHouseUnavailable: ['D1-derived houses are unavailable because D1 is not enabled for this PDF or validated D1 references are unavailable.', 'यस PDF मा D1 सक्षम नभएकाले वा मान्य D1 सन्दर्भ उपलब्ध नभएकाले D1-आधारित भाव उपलब्ध छैनन्।'],
  transitSameSignUnavailable: ['The natal same-sign comparison is unavailable because D1 is not enabled for this PDF or the validated D1 snapshot is unavailable.', 'यस PDF मा D1 सक्षम नभएकाले वा मान्य D1 विवरण उपलब्ध नभएकाले जन्मकालीन समान-राशि तुलना उपलब्ध छैन।'],
  transitSameSignDisclosure: ['Same-sign matches compare validated signs only; they do not assert conjunction, aspect, timing or outcomes.', 'समान-राशि मिलान मान्य राशिको तुलना मात्र हो; यसले युति, दृष्टि, समय वा परिणाम जनाउँदैन।'],
  transitSaturnMoonTitle: ['Saturn / natal Moon sign-count at this transit snapshot', 'यस गोचर स्न्यापसटमा शनि / जन्म चन्द्र राशि-गणना स्थिति'],
  transitSaturnMoonUnavailable: ['Unavailable because D1 is not enabled for this PDF or validated natal Moon and Saturn transit signs are unavailable.', 'यस PDF मा D1 सक्षम नभएकाले वा मान्य जन्म चन्द्र र गोचर शनि राशि उपलब्ध नभएकाले उपलब्ध छैन।'],
  transitSaturnMoonDisclosure: ['Common sign-count convention only: Sade Sati uses Saturn in the 12th, 1st, or 2nd sign from natal Moon; Dhaiya uses the 4th or 8th. No dates, durations, or outcomes are inferred.', 'सामान्य राशि-गणना परम्परा मात्र: साढेसातीमा जन्म चन्द्रबाट शनि १२औँ, १औँ वा २औँ राशिमा; ढैय्यामा ४औँ वा ८औँ राशिमा हुन्छ। मिति, अवधि वा परिणाम निकालिँदैन।'],
  noSameSignPlanets: ['None', 'कुनै छैन'],
  chartFacts: ['Calculated chart facts · non-AI', 'गणना गरिएका कुण्डली तथ्य · AI-विहीन'],
  noData: ['No selected, access-enabled report fields are available.', 'हालको पहुँचअनुसार प्रतिवेदनका चयनित विवरण उपलब्ध छैनन्।'],
  reportCapabilities: ['Requested report section capabilities', 'अनुरोधित प्रतिवेदन खण्डका क्षमताहरू'],
  sectionPrefix: ['Section', 'खण्ड'],
  partialCapability: ['Partial, facts-only scope', 'आंशिक, तथ्य मात्रको दायरा'],
  unconfiguredCapability: ['Not configured', 'सेटअप गरिएको छैन'],
  limitation: [
    'This server-generated file contains only values returned by the local chart engine and allowed by Master Admin settings. D1-derived whole-sign transit houses, same-sign natal/transit matches and the snapshot-only Sade Sati/Dhaiya sign-count appear only when their PDF fields and validated inputs are enabled. It adds no predictions, remedies, life events, or astronomical positions. The complete 11-section predictive report is not configured.',
    'यो सर्भरबाट बनेको फाइलमा स्थानीय कुण्डली इञ्जिनले दिएका र Master Admin सेटिङले अनुमति दिएका विवरण मात्र छन्। D1-आधारित समराशि गोचर भाव, जन्मकालीन/गोचर समान-राशि मिलान र स्न्यापसट-मात्र साढेसाती/ढैय्या राशि-गणना सम्बन्धित PDF विकल्प तथा मान्य इनपुट सक्षम हुँदा मात्र देखिन्छन्। यसले भविष्यवाणी, उपाय, जीवन घटना वा खगोलीय स्थिति थप्दैन। पूर्ण ११-खण्डीय भविष्यवाणी प्रतिवेदन हाल कन्फिगर गरिएको छैन।',
  ],
  localEngine: ['Local calculation method', 'स्थानीय गणना विधि'],
  house: ['House', 'भाव'],
  sign: ['Sign', 'राशि'],
  planets: ['Returned planets / varga degree', 'प्राप्त ग्रह / वर्ग अंश'],
  graha: ['Graha', 'ग्रह'],
  period: ['Period', 'अवधि'],
  ageRange: ['Age range', 'उमेरको अवधि'],
  localDates: ['Returned dates', 'प्राप्त मिति'],
  dashaDatesUnverified: [
    'Exact Dasha dates are omitted because this calculation is not marked as professional-ephemeris certified.',
    'पेशेवर एफेमेरिसबाट प्रमाणित नभएकाले दशाका ठ्याक्कै मितिहरू देखाइएको छैन।',
  ],
  value: ['Value', 'मान'],
});

const localized = (pair, language) => {
  if (language === 'ne') return pair[1];
  if (language === 'en_ne') return `${pair[0]} / ${pair[1]}`;
  return pair[0];
};

const DEVANAGARI_CHARACTERS = /[\u0900-\u097f\u1cd0-\u1cff\ua8e0-\ua8ff]/u;
const DEVANAGARI_RUNS = /[\u0900-\u097f\u1cd0-\u1cff\ua8e0-\ua8ff]+|[^\u0900-\u097f\u1cd0-\u1cff\ua8e0-\ua8ff]+/gu;
const writeMixedText = (doc, value, options = {}) => {
  const runs = String(value ?? '').match(DEVANAGARI_RUNS) || [''];
  runs.forEach((run, index) => {
    doc.font(DEVANAGARI_CHARACTERS.test(run) ? 'VedaDevanagari' : 'VedaLatin')
      .text(run, { ...options, continued: index < runs.length - 1 });
  });
};

const writeMixedTextAt = (doc, value, { x, y, ...options }) => {
  const runs = String(value ?? '').match(DEVANAGARI_RUNS) || [''];
  runs.forEach((run, index) => {
    const font = DEVANAGARI_CHARACTERS.test(run) ? 'VedaDevanagari' : 'VedaLatin';
    const runOptions = { ...options, continued: index < runs.length - 1 };
    if (index === 0) doc.font(font).text(run, x, y, runOptions);
    else doc.font(font).text(run, runOptions);
  });
};

const scalar = (value, maxLength = 2000) => {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? '' : value.toISOString();
  if (typeof value === 'object') {
    if (typeof value.toHexString === 'function') return value.toHexString().slice(0, maxLength);
    return '';
  }
  if (typeof value === 'number' && !Number.isFinite(value)) return '';
  return String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ').trim().slice(0, maxLength);
};

const isEnabled = (options, key) => options?.[key] !== false;
const hasText = (value) => scalar(value) !== '';
const ordinalDivision = (division) => {
  const match = /^D(1|2|3|4|7|9|10|12|16|20|24|27|30|40|45|60)$/.exec(String(division || ''));
  return match ? Number(match[1]) : null;
};
const normalizePlanetList = (value) => Array.isArray(value)
  ? value.map((planet) => scalar(planet, 80)).filter(Boolean).slice(0, 12)
  : [];

const renderPdf = (doc) => new Promise((resolve, reject) => {
  const chunks = [];
  doc.on('data', (chunk) => chunks.push(chunk));
  doc.once('error', reject);
  doc.once('end', () => resolve(Buffer.concat(chunks)));
});

const addSection = (doc, title) => {
  doc.moveDown(0.55);
  doc.fontSize(13).fillColor('#652d2b');
  writeMixedText(doc, title, { width: 500 });
  doc.moveDown(0.12);
  const y = doc.y;
  doc.moveTo(48, y).lineTo(547, y).lineWidth(0.65).strokeColor('#c9aa63').stroke();
  doc.moveDown(0.25);
};

const addLine = (doc, text, { indent = 0, size = 9, color = '#2d2824' } = {}) => {
  const clean = scalar(text, 6000);
  if (!clean) return;
  doc.fontSize(size).fillColor(color);
  writeMixedText(doc, clean, { width: 499 - indent, indent, lineGap: 1 });
  doc.moveDown(0.08);
};

const addField = (doc, key, value, language, includedFields, displayValue = value) => {
  if (!isEnabled(doc._pdfContent, key) || !hasText(value)) return false;
  const label = localized(FIELD_LABELS[key] || [key, key], language);
  addLine(doc, `${label}: ${scalar(displayValue)}`);
  includedFields.add(key);
  return true;
};

const formatDate = (value, timezone, language) => {
  const timestamp = Date.parse(String(value || ''));
  if (!Number.isFinite(timestamp)) return '';
  let selectedTimezone = timezone || 'UTC';
  try {
    return new Intl.DateTimeFormat(language === 'ne' ? 'ne-NP-u-nu-latn' : 'en-GB', {
      timeZone: selectedTimezone, year: 'numeric', month: 'short', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true,
    }).format(new Date(timestamp));
  } catch {
    selectedTimezone = 'UTC';
    try {
      return new Intl.DateTimeFormat(language === 'ne' ? 'ne-NP-u-nu-latn' : 'en-GB', {
        timeZone: selectedTimezone, year: 'numeric', month: 'short', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true,
      }).format(new Date(timestamp));
    } catch {
      return new Date(timestamp).toISOString();
    }
  }
};

// A verified birth location or descriptive engine note does not certify astronomical precision.
const hasCertifiedEphemeris = (calculationManifest) =>
  calculationManifest?.validation?.professionalEphemerisCertified === true;

const addBirthSection = (doc, { featureData, engine, pdfContent, generatedAt, reportId, language, includedFields }) => {
  const birth = featureData?.birthSummary || {};
  const ayanamsha = birth.ayanamsha && typeof birth.ayanamsha === 'object'
    ? [scalar(birth.ayanamsha.name), hasText(birth.ayanamsha.degrees) ? `${scalar(birth.ayanamsha.degrees)}°` : ''].filter(Boolean).join(' · ')
    : '';
  const lagna = birth.lagna && typeof birth.lagna === 'object'
    ? [scalar(birth.lagna.sign), hasText(birth.lagna.degreeInSign) ? `${scalar(birth.lagna.degreeInSign)}°` : '', scalar(birth.lagna.nakshatra), hasText(birth.lagna.pada) ? `Pada ${scalar(birth.lagna.pada)}` : ''].filter(Boolean).join(' · ')
    : '';
  const moonNakshatra = birth.moonNakshatra && typeof birth.moonNakshatra === 'object'
    ? [scalar(birth.moonNakshatra.name), hasText(birth.moonNakshatra.pada) ? `Pada ${scalar(birth.moonNakshatra.pada)}` : ''].filter(Boolean).join(' · ')
    : '';
  const rows = [
    ['birthName', birth.name],
    ['birthGender', isKundaliGenderValue(birth.gender) ? getKundaliGenderLabel(birth.gender, language) : ''],
    ['birthDateAd', birth.birthDateGregorian || birth.birthDate],
    ['birthDateBs', birth.birthDateBikramSambat],
    ['birthTime', birth.localBirthTime],
    ['birthCountry', birth.country],
    ['birthPlace', birth.city],
    ['latitude', birth.coordinates?.latitude],
    ['longitude', birth.coordinates?.longitude],
    ['timezone', birth.timeZone],
    ['calculationMethod', engine?.calculationMethod || birth.calculationMethod],
    ['ayanamsha', ayanamsha],
    ['reportDate', generatedAt],
    ['reportId', reportId],
    ['lagna', lagna],
    ['moonSign', birth.moonRashi],
    ['moonNakshatra', moonNakshatra],
  ].filter(([, value]) => hasText(value));
  const eligible = rows.filter(([key]) => key === 'birthGender'
    ? pdfContent?.birthGender === true
    : isEnabled(pdfContent, key));
  if (!eligible.length) return;
  addSection(doc, localized(SECTION_LABELS.birth, language));
  for (const [key, value] of eligible) addField(doc, key, value, language, includedFields);
};

const getCharts = (featureData) => {
  const charts = [featureData?.d1Chart, featureData?.d9Chart, featureData?.d10Chart,
    ...(Array.isArray(featureData?.extendedDivisionalCharts) ? featureData.extendedDivisionalCharts : [])];
  const seen = new Set();
  return charts.filter((chart) => {
    const divisionNumber = ordinalDivision(chart?.division);
    if (!divisionNumber || seen.has(divisionNumber) || !Array.isArray(chart?.houses)) return false;
    seen.add(divisionNumber);
    return true;
  }).sort((left, right) => ordinalDivision(left.division) - ordinalDivision(right.division));
};

const PDF_CHART_SIZE = 240;
const NORTH_INDIAN_HOUSE_CELLS = [
  { house: 1, points: [[200, 0], [300, 100], [200, 200], [100, 100]], center: [200, 78] },
  { house: 2, points: [[0, 0], [200, 0], [100, 100]], center: [100, 34] },
  { house: 3, points: [[0, 0], [100, 100], [0, 200]], center: [34, 100] },
  { house: 4, points: [[0, 200], [100, 100], [200, 200], [100, 300]], center: [78, 200] },
  { house: 5, points: [[0, 200], [100, 300], [0, 400]], center: [34, 300] },
  { house: 6, points: [[0, 400], [100, 300], [200, 400]], center: [100, 366] },
  { house: 7, points: [[200, 400], [100, 300], [200, 200], [300, 300]], center: [200, 322] },
  { house: 8, points: [[200, 400], [300, 300], [400, 400]], center: [300, 366] },
  { house: 9, points: [[400, 400], [300, 300], [400, 200]], center: [366, 300] },
  { house: 10, points: [[400, 200], [300, 300], [200, 200], [300, 100]], center: [322, 200] },
  { house: 11, points: [[400, 0], [400, 200], [300, 100]], center: [366, 100] },
  { house: 12, points: [[200, 0], [400, 0], [300, 100]], center: [300, 34] },
];

const drawNorthIndianChart = (doc, houses) => {
  const top = doc.y + 2;
  const scale = PDF_CHART_SIZE / 400;
  const x = (doc.page.width - PDF_CHART_SIZE) / 2;
  const housesByNumber = new Map(houses.map((house) => [Number(house.house), house]));

  doc.save();
  doc.lineWidth(0.8).strokeColor('#6f2c27');
  for (const cell of NORTH_INDIAN_HOUSE_CELLS) {
    cell.points.forEach(([pointX, pointY], index) => {
      const operation = index === 0 ? 'moveTo' : 'lineTo';
      doc[operation](x + pointX * scale, top + pointY * scale);
    });
    doc.closePath().stroke();
  }

  for (const cell of NORTH_INDIAN_HOUSE_CELLS) {
    const house = housesByNumber.get(cell.house);
    if (!house) continue;
    const [centerX, centerY] = cell.center;
    const label = [
      `H${cell.house}${house.isLagna === true ? ' · Lagna' : ''}`,
      scalar(house.sign, 80),
      normalizePlanetList(house.planets).slice(0, 5).join(', '),
    ].filter(Boolean).join('\n');
    if (!label) continue;
    doc.fontSize(7).fillColor('#54221e');
    writeMixedTextAt(doc, label, {
      x: x + centerX * scale - 34,
      y: top + centerY * scale - 12,
      width: 68,
      align: 'center',
      lineGap: 0,
    });
  }
  doc.restore();
  doc.x = doc.page.margins.left;
  doc.y = top + PDF_CHART_SIZE + 8;
};

const drawSouthIndianChart = (doc, houses) => {
  const top = doc.y + 2;
  const cellSize = PDF_CHART_SIZE / 4;
  const x = (doc.page.width - PDF_CHART_SIZE) / 2;
  const housesByRashi = new Map();
  for (const house of houses) {
    const signIndex = Number(house?.signIndex);
    if (!Number.isInteger(signIndex) || signIndex < 0 || signIndex > 11 || housesByRashi.has(signIndex)) continue;
    housesByRashi.set(signIndex, house);
  }

  doc.save();
  doc.lineWidth(0.8).strokeColor('#6f2c27');
  for (let row = 0; row < 4; row += 1) {
    for (let column = 0; column < 4; column += 1) {
      if (row > 0 && row < 3 && column > 0 && column < 3) continue;
      doc.rect(x + column * cellSize, top + row * cellSize, cellSize, cellSize).stroke();
    }
  }

  SOUTH_INDIAN_RASHI_POSITIONS.forEach((position, signIndex) => {
    const house = housesByRashi.get(signIndex);
    const houseNumber = Number(house?.house);
    if (!house || !Number.isInteger(houseNumber) || houseNumber < 1 || houseNumber > 12) return;
    const planets = normalizePlanetList(house.planets);
    const displayedPlanets = [...planets.slice(0, 3), ...(planets.length > 3 ? [`+${planets.length - 3}`] : [])];
    const label = [
      `H${houseNumber}${house.isLagna === true ? ' · Lagna' : ''}`,
      scalar(house.sign, 80),
      displayedPlanets.join(', '),
    ].filter(Boolean).join('\n');
    doc.fontSize(6).fillColor('#54221e');
    writeMixedTextAt(doc, label, {
      x: x + (position.column - 1) * cellSize + 3,
      y: top + (position.row - 1) * cellSize + 5,
      width: cellSize - 6,
      align: 'center',
      lineGap: 0,
    });
  });
  doc.restore();
  doc.x = doc.page.margins.left;
  doc.y = top + PDF_CHART_SIZE + 8;
};

const addChartSections = (doc, { featureData, pdfContent, language, includedFields, chartLayout }) => {
  const charts = getCharts(featureData).filter((chart) => isEnabled(pdfContent, `chartD${ordinalDivision(chart.division)}`));
  for (const chart of charts) {
    const divisionNumber = ordinalDivision(chart.division);
    const houses = chart.houses.filter((house) => Number.isInteger(Number(house?.house))
      && Number(house.house) >= 1 && Number(house.house) <= 12 && hasText(house?.sign));
    if (!houses.length) continue;
    includedFields.add(`chartD${divisionNumber}`);
    if (doc.y + PDF_CHART_SIZE + 55 > doc.page.height - doc.page.margins.bottom) doc.addPage();
    const layoutLabel = chartLayout === 'south_indian' ? SECTION_LABELS.southIndianLayout : SECTION_LABELS.northIndianLayout;
    addSection(doc, `${chart.division} · ${localized(SECTION_LABELS.charts, language)} · ${localized(layoutLabel, language)}`);
    if (chartLayout === 'south_indian') drawSouthIndianChart(doc, houses);
    else drawNorthIndianChart(doc, houses);
    doc.moveDown(0.2);
    const placements = new Map((Array.isArray(chart.placements) ? chart.placements : [])
      .filter((item) => hasText(item?.planet))
      .map((item) => [scalar(item.planet, 80), item]));
    for (const house of houses) {
      const planets = normalizePlanetList(house.planets).map((planet) => {
        const placement = placements.get(planet);
        return placement && hasText(placement.degreeInVarga)
          ? `${planet} · ${scalar(placement.degreeInVarga)}°`
          : planet;
      }).join(', ');
      const lagnaLabel = house.isLagna === true ? ' · Lagna' : '';
      const rowLabel = localized(SECTION_LABELS.house, language);
      const rowSign = localized(SECTION_LABELS.sign, language);
      const rowPlanets = localized(SECTION_LABELS.planets, language);
      addLine(doc, `${rowLabel} ${Number(house.house)}${lagnaLabel} · ${rowSign}: ${scalar(house.sign)} · ${rowPlanets}: ${planets || '—'}`, { indent: 6 });
    }
  }
};

const addPlanetSection = (doc, { featureData, pdfContent, language, includedFields }) => {
  const positions = Array.isArray(featureData?.planetaryPositions) ? featureData.planetaryPositions : [];
  const dignityRequested = pdfContent?.planetaryDignity === true;
  const combustionRequested = pdfContent?.planetaryCombustion === true;
  const combustionFacts = combustionRequested
    ? validateParashariCombustionFacts(featureData?.planetaryCombustion, positions.length ? positions : null)
      || buildParashariCombustionFacts(positions)
    : null;
  const combustionByPlanet = new Map((combustionFacts?.facts || []).map((fact) => [fact.name, fact]));
  const printablePositions = positions.length ? positions : (combustionFacts?.facts || []).map(({ name }) => ({ name }));
  const dignityByPlanet = new Map();
  if (dignityRequested) {
    for (const planet of positions) {
      const name = scalar(planet?.name, 80);
      const category = classifyParashariSignDignity({
        name,
        sign: scalar(planet?.sign, 80),
        degreeInSign: planet?.degreeInSign,
        longitude: planet?.longitude,
      });
      if (name && category && category !== 'not_in_seven_graha_scheme') dignityByPlanet.set(name, category);
    }
  }
  const columns = [
    ['planetaryLongitude', 'longitude'], ['planetarySign', 'sign'], ['planetaryDegree', 'degreeInSign'],
    ['planetaryHouse', 'house'], ['planetaryNakshatra', 'nakshatra'], ['planetaryPada', 'pada'],
    ['planetaryMotionDirection', 'motionDirection'], ['planetaryDailyMotion', 'dailyMotionDegPerDay'],
  ].filter(([key]) => isEnabled(pdfContent, key));
  if (dignityRequested) columns.push(['planetaryDignity', 'dignity']);
  if (combustionRequested) columns.push(['planetaryCombustion', 'combustion']);
  if (!printablePositions.length) {
    if (dignityRequested || combustionRequested) {
      addSection(doc, localized(SECTION_LABELS.planets, language));
      if (dignityRequested) addLine(doc, localized(SECTION_LABELS.planetaryDignityUnavailable, language), { size: 8, color: '#62564e' });
      if (combustionRequested) addLine(doc, localized(SECTION_LABELS.planetaryCombustionUnavailable, language), { size: 8, color: '#62564e' });
    }
    return;
  }
  const availableColumns = columns.filter(([key, property]) => key === 'planetaryDignity'
    ? dignityByPlanet.size > 0
    : key === 'planetaryCombustion'
      ? combustionByPlanet.size > 0
      : positions.some((planet) => hasText(planet?.[property])));
  if (!availableColumns.length) {
    if (dignityRequested || combustionRequested) {
      addSection(doc, localized(SECTION_LABELS.planets, language));
      if (dignityRequested) addLine(doc, localized(SECTION_LABELS.planetaryDignityUnavailable, language), { size: 8, color: '#62564e' });
      if (combustionRequested) addLine(doc, localized(SECTION_LABELS.planetaryCombustionUnavailable, language), { size: 8, color: '#62564e' });
    }
    return;
  }
  addSection(doc, localized(SECTION_LABELS.planets, language));
  addLine(doc, localized(SECTION_LABELS.planetaryMethodAccuracy, language), { size: 8, color: '#62564e' });
  for (const [key] of availableColumns) includedFields.add(key);
  const grahaLabel = localized(SECTION_LABELS.graha, language);
  for (const planet of positions) {
    const name = scalar(planet?.name, 80);
    if (!name) continue;
    const values = availableColumns.map(([key, property]) => {
      if (key === 'planetaryDignity') {
        const category = dignityByPlanet.get(name);
        return category ? `${localized(FIELD_LABELS[key], language)}: ${localized(PARASHARI_DIGNITY_CATEGORY_LABELS[category], language)}` : '';
      }
      if (key === 'planetaryCombustion') {
        const fact = combustionByPlanet.get(name);
        if (!fact) return '';
        const status = localized(fact.status === 'combust' ? SECTION_LABELS.combust : SECTION_LABELS.notCombust, language);
        const separation = Number(fact.separationDegrees.toFixed(5));
        return `${localized(FIELD_LABELS[key], language)}: ${status} · ${separation}° / ${fact.orbDegrees}°`;
      }
      const raw = scalar(planet?.[property], 160);
      if (!raw) return '';
      if (key === 'planetaryDailyMotion') return `${localized(FIELD_LABELS[key], language)}: ${raw}°/day`;
      const columnLabel = localized(FIELD_LABELS[key], language);
      return `${columnLabel}: ${raw}`;
    }).filter(Boolean);
    if (values.length) addLine(doc, `${grahaLabel} ${name} · ${values.join(' · ')}`, { indent: 4 });
  }
  if (dignityRequested) {
    addLine(doc, localized(dignityByPlanet.size
      ? SECTION_LABELS.planetaryDignityDisclosure
      : SECTION_LABELS.planetaryDignityUnavailable, language), { size: 8, color: '#62564e' });
  }
  if (combustionRequested) {
    addLine(doc, localized(combustionByPlanet.size
      ? SECTION_LABELS.planetaryCombustionDisclosure
      : SECTION_LABELS.planetaryCombustionUnavailable, language), { size: 8, color: '#62564e' });
  }
};

const addCharaKarakasSection = (doc, { featureData, pdfContent, language, includedFields }) => {
  if (pdfContent?.charaKarakas !== true) return;
  const baseRanking = validateCharaKarakas(featureData?.charaKarakas)
    || buildCharaKarakas(featureData?.planetaryPositions, featureData?.d1Chart);
  const dignityFacts = pdfContent?.planetaryDignity === true
    ? (validateParashariDignityFacts(featureData?.planetaryDignity)
      || buildParashariDignityFacts(featureData?.planetaryPositions))
    : null;
  const rankingWithDignity = baseRanking && dignityFacts
    ? attachParashariDignityToCharaKarakas(baseRanking, dignityFacts)
    : null;
  const ranking = rankingWithDignity || baseRanking;
  addSection(doc, localized(SECTION_LABELS.charaKarakas, language));
  if (!ranking) {
    addLine(doc, localized(SECTION_LABELS.charaUnavailable, language), { size: 8, color: '#62564e' });
    return;
  }
  includedFields.add('charaKarakas');
  if (rankingWithDignity) includedFields.add('planetaryDignity');
  for (const row of ranking) {
    const role = localized([row.role.en, row.role.ne], language);
    const degree = Number(row.degreeInSign).toFixed(5).replace(/0+$/, '').replace(/\.$/, '');
    const house = localized(FIELD_LABELS.planetaryHouse, language);
    const dignityCategory = row.dignityCategory
      ? `${localized(FIELD_LABELS.planetaryDignity, language)}: ${localized(PARASHARI_DIGNITY_CATEGORY_LABELS[row.dignityCategory], language)}`
      : '';
    addLine(doc, `${role}: ${row.planet} · ${row.sign} · ${degree}° · ${house} ${row.house ?? '—'}${dignityCategory ? ` · ${dignityCategory}` : ''}`, { indent: 4 });
  }
  addLine(doc, localized(SECTION_LABELS.charaDisclosure, language), { size: 8, color: '#62564e' });
};

const CHARA_DASHA_SIGN_NAMES = Object.freeze([
  ['Aries', 'मेष'], ['Taurus', 'वृषभ'], ['Gemini', 'मिथुन'], ['Cancer', 'कर्कट'],
  ['Leo', 'सिंह'], ['Virgo', 'कन्या'], ['Libra', 'तुला'], ['Scorpio', 'वृश्चिक'],
  ['Sagittarius', 'धनु'], ['Capricorn', 'मकर'], ['Aquarius', 'कुम्भ'], ['Pisces', 'मीन'],
]);

const addCharaDashaSequenceSection = (doc, { featureData, pdfContent, language, includedFields }) => {
  if (pdfContent?.charaDashaSequence !== true || !featureData?.vimshottariDasha) return;
  const facts = validateParashariCharaDashaSignOrder(
    featureData?.charaDashaSequence,
    featureData?.birthSummary?.lagna?.signIndex ?? null,
  );
  addSection(doc, localized(SECTION_LABELS.charaDashaSequence, language));
  if (!facts) {
    addLine(doc, localized(SECTION_LABELS.charaDashaUnavailable, language), { size: 8, color: '#62564e' });
    return;
  }
  includedFields.add('charaDashaSequence');
  const padaParity = localized(facts.ninthHousePadaNumber % 2 === 1 ? SECTION_LABELS.charaDashaOdd : SECTION_LABELS.charaDashaEven, language);
  const direction = localized(facts.direction === 'forward' ? SECTION_LABELS.charaDashaForward : SECTION_LABELS.charaDashaReverse, language);
  const padaGroup = localized(SECTION_LABELS.charaDashaPadaGroup, language);
  const ninthHouseSign = localized(CHARA_DASHA_SIGN_NAMES[facts.ninthHouseSignIndex], language);
  const order = facts.signIndexes.map((signIndex, index) => `${index + 1}. ${localized(CHARA_DASHA_SIGN_NAMES[signIndex], language)}`);
  addLine(doc, `${localized(SECTION_LABELS.charaDashaDirection, language)}: ${ninthHouseSign} · ${padaGroup} ${facts.ninthHousePadaNumber} (${padaParity}) · ${direction}`, { indent: 4 });
  addLine(doc, order.join(' → '), { indent: 4 });
  addLine(doc, localized(SECTION_LABELS.charaDashaDisclosure, language), { indent: 4, size: 8, color: '#62564e' });
};

const addDashaSection = (doc, { featureData, pdfContent, language, includedFields, calculationManifest }) => {
  const dasha = featureData?.vimshottariDasha;
  const yogini = validateYoginiDashaFacts(featureData?.yoginiDasha);
  if (!isEnabled(pdfContent, 'vimshottariDasha') || ((!dasha || typeof dasha !== 'object') && !yogini)) return;
  const birthSummary = featureData?.birthSummary || {};
  const timezone = scalar(birthSummary.timeZone, 100) || 'UTC';
  const datesAreVerified = hasCertifiedEphemeris(calculationManifest);
  const currentSnapshot = inspectVimshottariDashaSnapshot(dasha);
  const currentStack = currentSnapshot.status === 'valid' ? dasha?.current : null;
  let omittedUnverifiedDates = false;
  const rows = [];
  if (hasText(dasha?.birthMahadashaLord)) rows.push(['Birth Mahadasha lord', scalar(dasha.birthMahadashaLord)]);
  if (hasText(dasha?.birthMahadashaBalanceYears)) rows.push(['Birth balance (years)', scalar(dasha.birthMahadashaBalanceYears)]);
  for (const [title, stack] of [['Period at birth', dasha?.atBirth], ['Period at calculation time', currentStack]]) {
    if (!stack || typeof stack !== 'object') continue;
    for (const [level, period] of Object.entries(stack)) {
      if (!period || typeof period !== 'object' || !hasText(period.lord)) continue;
      const dates = datesAreVerified ? [scalar(period.start), scalar(period.end)].filter(Boolean).join(' – ') : '';
      if (!datesAreVerified && (hasText(period.start) || hasText(period.end))) omittedUnverifiedDates = true;
      rows.push([`${title} · ${level}`, [scalar(period.lord), dates].filter(Boolean).join(' · ')]);
    }
  }
  const timeline = dasha?.ageIndexedTimeline;
  if (!rows.length && !Array.isArray(timeline?.periods) && !yogini) return;
  includedFields.add('vimshottariDasha');
  addSection(doc, localized(SECTION_LABELS.dasha, language));
  if (dasha) addLine(doc, localized(SECTION_LABELS.dashaTimingAccuracy, language), { size: 8, color: '#62564e' });
  if (currentSnapshot.asOf) {
    addLine(doc, `${localized(SECTION_LABELS.dashaAsOf, language)}: ${currentSnapshot.asOf}`, { indent: 4, size: 8 });
    addLine(doc, localized(SECTION_LABELS.dashaTimestampDisclosure, language), { indent: 4, size: 8, color: '#62564e' });
  }
  if (currentSnapshot.status === 'stale') addLine(doc, localized(SECTION_LABELS.dashaSnapshotStale, language), { size: 8, color: '#62564e' });
  if (currentSnapshot.status === 'unverifiable' && dasha) {
    addLine(doc, localized(SECTION_LABELS.dashaSnapshotUnverifiable, language), { size: 8, color: '#62564e' });
  }
  for (const [label, value] of rows) addLine(doc, `${label}: ${value}`, { indent: 4 });
  if (yogini) {
    const years = (value) => Number(value).toFixed(6).replace(/0+$/, '').replace(/\.$/, '');
    addSection(doc, localized(SECTION_LABELS.yogini, language));
    addLine(doc, `${localized(SECTION_LABELS.yoginiNakshatra, language)}: ${yogini.birthNakshatraName} (#${yogini.birthNakshatraNumber})`, { indent: 4 });
    addLine(doc, `${localized(SECTION_LABELS.yoginiBirthLord, language)}: ${yogini.birthMahadashaLord} · ${yogini.birthMahadashaYears} years`, { indent: 4 });
    addLine(doc, `${localized(SECTION_LABELS.yoginiElapsed, language)}: ${years(yogini.birthMahadashaElapsedYears)} · ${localized(SECTION_LABELS.yoginiBalance, language)}: ${years(yogini.birthMahadashaBalanceYears)}`, { indent: 4 });
    addLine(doc, `${localized(SECTION_LABELS.yoginiSequence, language)}: ${yogini.mahadashaSequence.map(({ lord, years: duration }) => `${lord} ${duration}`).join(' → ')}`, { indent: 4 });
    addLine(doc, `${localized(SECTION_LABELS.yoginiAntardashas, language)}: ${yogini.birthMahadashaAntardashas.map(({ lord, durationYears }) => `${lord} ${years(durationYears)}`).join(' · ')}`, { indent: 4 });
    addLine(doc, localized(SECTION_LABELS.yoginiFormula, language), { indent: 4, size: 8, color: '#62564e' });
    addLine(doc, localized(SECTION_LABELS.yoginiDisclosure, language), { indent: 4, size: 8, color: '#62564e' });
  }
  if (Array.isArray(timeline?.periods)) {
    addSection(doc, localized(SECTION_LABELS.dashaTimeline, language));
    if (hasText(dasha.calculationConvention)) addLine(doc, scalar(dasha.calculationConvention), { size: 8, color: '#62564e' });
    const appendPeriod = (level, period, parents = '') => {
      if (!period || typeof period !== 'object' || !hasText(period.lord)) return;
      const startAge = Number(period.ageStartYears);
      const endAge = Number(period.ageEndYears);
      const age = Number.isFinite(startAge) && Number.isFinite(endAge)
        ? `${startAge.toFixed(2)}–${endAge.toFixed(2)} years${period.startsBeforeBirth === true ? ' · running at birth' : ''}${period.endsAfterHorizon === true ? ' · continues beyond age 120' : ''}`
        : '';
      const hasDates = hasText(period.start) || hasText(period.end);
      if (!datesAreVerified && hasDates) omittedUnverifiedDates = true;
      const dates = datesAreVerified ? [formatDate(period.start, timezone, language), formatDate(period.end, timezone, language)].filter(Boolean).join(' – ') : '';
      const detail = [parents, age, dates].filter(Boolean).join(' · ');
      addLine(doc, `${level}: ${scalar(period.lord)}${detail ? ` · ${detail}` : ''}`, { indent: 4, size: 8 });
    };
    for (const maha of timeline.periods.slice(0, 20)) {
      appendPeriod('Mahadasha', maha);
      for (const antar of (Array.isArray(maha?.antardashas) ? maha.antardashas : []).slice(0, 9)) {
        appendPeriod('Antardasha', antar, scalar(maha?.lord));
        for (const pratyantar of (Array.isArray(antar?.pratyantardashas) ? antar.pratyantardashas : []).slice(0, 9)) {
          appendPeriod('Pratyantardasha', pratyantar, `${scalar(maha?.lord)} / ${scalar(antar?.lord)}`);
        }
      }
    }
  }
  if (!datesAreVerified && omittedUnverifiedDates) {
    addLine(doc, localized(SECTION_LABELS.dashaDatesUnverified, language), { size: 8, color: '#62564e' });
  }
};

const addAshtottariSection = (doc, { featureData, pdfContent, language, includedFields }) => {
  if (pdfContent?.ashtottariDasha !== true) return;
  const facts = validateAshtottariDashaFacts(featureData?.ashtottariDasha);
  if (!facts) return;
  includedFields.add('ashtottariDasha');
  addSection(doc, localized(SECTION_LABELS.ashtottari, language));
  if (facts.status === 'not_applicable') {
    addLine(doc, localized(SECTION_LABELS.ashtottariEligibilityUnavailable, language), { indent: 4 });
    return;
  }
  const years = (value) => Number(value).toFixed(9).replace(/0+$/, '').replace(/\.$/, '');
  addLine(doc, localized(SECTION_LABELS.ashtottariDisclosure, language), { size: 8, color: '#62564e' });
  if (facts.legacyBalanceScope === 'birth_nakshatra_share_only') {
    addLine(doc, localized(SECTION_LABELS.ashtottariLegacyBalanceDisclosure, language), { size: 8, color: '#62564e' });
  }
  addLine(doc, `${localized(SECTION_LABELS.ashtottariNakshatra, language)}: ${facts.birthNakshatraName}`, { indent: 4 });
  addLine(doc, `${localized(SECTION_LABELS.ashtottariBirthLord, language)}: ${facts.birthMahadashaLord} · ${facts.birthMahadashaYears} ${localized(['years', 'वर्ष'], language)}`, { indent: 4 });
  addLine(doc, `${localized(SECTION_LABELS.ashtottariElapsed, language)}: ${years(facts.birthMahadashaElapsedYears)} · ${localized(SECTION_LABELS.ashtottariBalance, language)}: ${years(facts.birthMahadashaBalanceYears)}`, { indent: 4 });
  addLine(doc, `${localized(SECTION_LABELS.ashtottariSequence, language)}: ${facts.mahadashaSequence.map(({ lord, years: duration }) => `${lord} ${duration}`).join(' → ')}`, { indent: 4 });
  addLine(doc, `${localized(SECTION_LABELS.ashtottariAntardashas, language)}: ${facts.birthMahadashaAntardashas.map(({ lord, durationYears }) => `${lord} ${years(durationYears)}`).join(' · ')}`, { indent: 4 });
  addLine(doc, localized(SECTION_LABELS.ashtottariFormula, language), { indent: 4, size: 8, color: '#62564e' });
  addLine(doc, localized(SECTION_LABELS.ashtottariPratyantardashas, language), { indent: 4 });
  addLine(doc, localized(SECTION_LABELS.ashtottariPratyantardashaFormula, language), { indent: 4, size: 8, color: '#62564e' });
  for (const group of buildAshtottariPratyantardashaBreakdown(facts.birthMahadashaLord)) {
    addLine(doc, `${group.antardashaLord}: ${group.pratyantardashas.map(({ lord, durationYears }) => `${lord} ${years(durationYears)}`).join(' · ')}`, { indent: 8, size: 8 });
  }
};

const addAshtakavargaSection = (doc, { featureData, pdfContent, language, includedFields }) => {
  const data = featureData?.ashtakavarga;
  if (!isEnabled(pdfContent, 'ashtakavarga') || !data || typeof data !== 'object') return;
  const order = Array.isArray(data.signOrder) ? data.signOrder.map((item) => scalar(item, 80)).filter(Boolean).slice(0, 12) : [];
  const rows = [];
  if (order.length && data.bhinnaAshtakavarga && typeof data.bhinnaAshtakavarga === 'object') {
    for (const [planet, values] of Object.entries(data.bhinnaAshtakavarga)) {
      if (!Array.isArray(values)) continue;
      const cells = values.slice(0, order.length).map((value) => scalar(value, 20));
      if (cells.some(Boolean)) rows.push([`${scalar(planet, 80)} BAV`, ...cells]);
    }
  }
  if (order.length && Array.isArray(data.sarvashtakavarga)) {
    const cells = data.sarvashtakavarga.slice(0, order.length).map((value) => scalar(value, 20));
    if (cells.some(Boolean)) rows.push(['SAV', ...cells]);
  }
  if (!rows.length) return;
  includedFields.add('ashtakavarga');
  addSection(doc, localized(SECTION_LABELS.ashtakavarga, language));
  for (const [name, ...values] of rows) addLine(doc, `${name} · ${order.map((sign, index) => `${sign}: ${values[index] || '—'}`).join(' · ')}`, { indent: 4, size: 8 });
};

const addTransitSection = (doc, { featureData, pdfContent, language, includedFields }) => {
  if (!isEnabled(pdfContent, 'currentTransits')) return;
  const rawTransit = featureData?.currentTransits;
  const transit = buildValidatedCurrentTransitSnapshot(rawTransit, { includeMotion: true });
  if (!transit) {
    if (rawTransit != null) {
      addSection(doc, localized(SECTION_LABELS.transits, language));
      addLine(doc, localized(SECTION_LABELS.transitUnavailable, language), { size: 9 });
    }
    return;
  }
  const positions = transit.positions;
  const dailyMotionEnabled = isEnabled(pdfContent, 'planetaryDailyMotion');
  const hasDailyMotion = dailyMotionEnabled && positions.some((planet) => Number.isFinite(planet.dailyMotionDegPerDay));
  const d1PdfEnabled = isEnabled(pdfContent, 'chartD1');
  const houseProjection = d1PdfEnabled ? buildWholeSignTransitHouseProjection(featureData?.d1Chart, rawTransit) : null;
  const saturnMoonClassification = d1PdfEnabled ? buildCurrentSaturnMoonTransitClassification(featureData?.d1Chart, rawTransit) : null;
  const saturnMoonLabel = formatSaturnMoonTransitClassification(saturnMoonClassification);
  const sameSignRequested = isEnabled(pdfContent, 'transitNatalSameSign');
  const sameSignComparison = d1PdfEnabled && sameSignRequested
    ? buildTransitNatalSameSignComparison(featureData?.d1Chart, rawTransit)
    : null;
  const houseByPlanet = new Map((houseProjection?.positions || []).map((placement) => [placement.name, placement]));
  const sameSignByPlanet = new Map((sameSignComparison?.positions || []).map((placement) => [placement.name, placement]));
  includedFields.add('currentTransits');
  if (hasDailyMotion) includedFields.add('planetaryDailyMotion');
  if (sameSignComparison) includedFields.add('transitNatalSameSign');
  addSection(doc, localized(SECTION_LABELS.transits, language));
  if (hasText(transit.calculatedAt)) addLine(doc, `${localized(FIELD_LABELS.reportDate, language)}: ${scalar(transit.calculatedAt)}`, { size: 8 });
  if (houseProjection) {
    addLine(doc, `${localized(SECTION_LABELS.transitHouseDisclosure, language)} (${localized(FIELD_LABELS.transitReferenceLagna, language)}: ${houseProjection.referenceSigns.lagna}; ${localized(FIELD_LABELS.transitReferenceMoon, language)}: ${houseProjection.referenceSigns.moon}).`, { size: 8, color: '#62564e' });
  } else {
    addLine(doc, localized(SECTION_LABELS.transitHouseUnavailable, language), { size: 8, color: '#62564e' });
  }
  addLine(doc, localized(SECTION_LABELS.transitSaturnMoonTitle, language), { size: 8, color: '#62564e' });
  addLine(doc, saturnMoonLabel
    ? localized([saturnMoonLabel.en, saturnMoonLabel.ne], language)
    : localized(SECTION_LABELS.transitSaturnMoonUnavailable, language), { size: 8, color: '#62564e' });
  addLine(doc, localized(SECTION_LABELS.transitSaturnMoonDisclosure, language), { size: 8, color: '#62564e' });
  if (sameSignComparison) addLine(doc, localized(SECTION_LABELS.transitSameSignDisclosure, language), { size: 8, color: '#62564e' });
  else if (sameSignRequested) addLine(doc, localized(SECTION_LABELS.transitSameSignUnavailable, language), { size: 8, color: '#62564e' });
  if (hasDailyMotion) addLine(doc, localized(SECTION_LABELS.transitMotionDisclosure, language), { size: 8, color: '#62564e' });
  for (const planet of positions) {
    const name = scalar(planet?.name, 80);
    if (!name) continue;
    const house = houseByPlanet.get(name);
    const sameSign = sameSignByPlanet.get(name);
    const values = [
      ['longitude', planet.longitude], ['sign', planet.sign], ['degree', planet.degreeInSign], ['motion', planet.motionDirection],
      ...(dailyMotionEnabled && Number.isFinite(planet.dailyMotionDegPerDay)
        ? [[localized(FIELD_LABELS.planetaryDailyMotion, language), planet.dailyMotionDegPerDay]]
        : []),
      ...(house ? [
        [localized(FIELD_LABELS.transitHouseFromLagna, language), house.fromLagna],
        [localized(FIELD_LABELS.transitHouseFromMoon, language), house.fromMoon],
      ] : []),
      ...(sameSign ? [[localized(FIELD_LABELS.transitNatalSameSign, language), sameSign.natalPlanetsSameSign.length
        ? sameSign.natalPlanetsSameSign.join(', ')
        : localized(SECTION_LABELS.noSameSignPlanets, language)]] : []),
    ].filter(([, value]) => hasText(value)).map(([key, value]) => `${key}: ${scalar(value, 120)}`);
    addLine(doc, `${localized(SECTION_LABELS.graha, language)} ${name}${values.length ? ` · ${values.join(' · ')}` : ''}`, { indent: 4 });
  }
};

const addReportCapabilitySection = (doc, snapshot, language) => {
  const capabilities = normalizeJyotishaReportCapabilitySnapshot(
    snapshot || createJyotishaReportCapabilitySnapshot(),
  );
  addSection(doc, localized(SECTION_LABELS.reportCapabilities, language));
  for (const section of capabilities.sections) {
    const title = localized([section.title.en, section.title.ne], language);
    const reason = localized([section.reason.en, section.reason.ne], language);
    const capability = localized(
      section.capability === 'partial' ? SECTION_LABELS.partialCapability : SECTION_LABELS.unconfiguredCapability,
      language,
    );
    const prefix = localized(SECTION_LABELS.sectionPrefix, language);
    addLine(doc, `${prefix} ${section.number} · ${title} · ${capability}: ${reason}`, { size: 8 });
  }
};

export const renderJyotishaReportPdf = async ({ report, reportView, pdfContent, language = 'en_ne', template = null, strictFieldsOnly = false }) => {
  if (!['en', 'ne', 'en_ne'].includes(language)) throw new TypeError('A supported report language is required.');
  const visibleReport = reportView || report || {};
  const featureData = visibleReport.featureData || {};
  const engine = visibleReport.engine || {};
  const chartLayout = visibleReport.chartLayout === 'south_indian' ? 'south_indian' : 'north_indian';
  const options = pdfContent || {};
  const documentTitle = scalar(template?.name, 120) || localized(SECTION_LABELS.title, language);
  const includedFields = new Set();
  const doc = new PDFDocument({ size: 'A4', margin: 48, info: { Title: documentTitle, Author: 'Veda Dharma' } });
  doc.registerFont('VedaDevanagari', FONT_PATH);
  doc.registerFont('VedaLatin', LATIN_FONT_PATH);
  doc._pdfContent = options;
  doc.fontSize(18).fillColor('#5b2421');
  writeMixedText(doc, documentTitle, { width: 499 });
  doc.moveDown(0.2);

  addBirthSection(doc, {
    featureData,
    engine,
    pdfContent: options,
    generatedAt: visibleReport.createdAt,
    reportId: options.reportId === false ? '' : visibleReport._id,
    language,
    includedFields,
  });
  addChartSections(doc, { featureData, pdfContent: options, language, includedFields, chartLayout });
  addPlanetSection(doc, { featureData, pdfContent: options, language, includedFields });
  addCharaKarakasSection(doc, { featureData, pdfContent: options, language, includedFields });
  addDashaSection(doc, { featureData, pdfContent: options, language, includedFields, calculationManifest: visibleReport.calculationManifest });
  addAshtottariSection(doc, { featureData, pdfContent: options, language, includedFields });
  addCharaDashaSequenceSection(doc, { featureData, pdfContent: options, language, includedFields });
  addAshtakavargaSection(doc, { featureData, pdfContent: options, language, includedFields });
  addTransitSection(doc, { featureData, pdfContent: options, language, includedFields });
  if (!strictFieldsOnly) addReportCapabilitySection(doc, visibleReport.reportCapabilitySnapshot, language);

  const facts = featureData?.introductoryInterpretation?.text;
  if (isEnabled(options, 'introductoryInterpretation') && hasText(facts)) {
    includedFields.add('introductoryInterpretation');
    addSection(doc, localized(SECTION_LABELS.chartFacts, language));
    addLine(doc, facts, { size: 10 });
  }

  if (includedFields.size === 0) addLine(doc, localized(SECTION_LABELS.noData, language), { size: 10, color: '#725126' });
  doc.moveDown(0.8);
  doc.fontSize(8).fillColor('#62564e');
  writeMixedText(doc, localized(SECTION_LABELS.limitation, language), { width: 499, lineGap: 1 });
  if (!strictFieldsOnly && hasText(engine.validation)) {
    doc.moveDown(0.35);
    addLine(doc, scalar(engine.validation, 3000), { size: 8, color: '#62564e' });
  }
  doc.end();
  const buffer = await renderPdf(doc);
  return { buffer, includedFields: [...includedFields].sort(), templateVersion: JYOTISHA_PDF_TEMPLATE_VERSION };
};
