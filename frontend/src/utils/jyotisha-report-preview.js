import {
  createJyotishaReportCapabilitySnapshot,
  JYOTISHA_REPORT_SECTION_CAPABILITIES,
  normalizeJyotishaReportCapabilitySnapshot,
} from '../../../shared/jyotisha-report-capabilities.js';
import { getAgeIndexedDashaTimeline } from './jyotisha-explorer-data.js';
import { hasProfessionalEphemerisCertification } from './jyotisha-certification.js';
import { buildValidatedCurrentTransitSnapshot, RASHI_NAMES } from './jyotisha-transit-snapshot.js';
import { buildWholeSignTransitHouseProjection, projectReturnedDivisionalChart } from '../../../shared/jyotisha-transit-projection.js';
import { buildCurrentSaturnMoonTransitClassification, formatSaturnMoonTransitClassification } from '../../../shared/jyotisha-saturn-moon-transit.js';
import { validateYoginiDashaFacts } from '../../../shared/yogini-dasha.js';
import { validateAshtottariDashaFacts } from '../../../shared/ashtottari-dasha.js';
import { ASHTOTTARI_PRATYANTARDASHA_RULE_VERSION, buildAshtottariPratyantardashaBreakdown } from '../../../shared/ashtottari-pratyantardasha.js';
import { buildCharaKarakas, validateCharaKarakas } from '../../../shared/jyotisha-chara-karaka.js';
import { validateParashariDignityFacts } from '../../../shared/jyotisha-planetary-dignity.js';
import { validateParashariCombustionFacts } from '../../../shared/jyotisha-combustion.js';
import { attachParashariDignityToCharaKarakas } from '../../../shared/jyotisha-chara-dignity.js';
import { validateParashariCharaDashaSignOrder } from '../../../shared/jyotisha-chara-dasha.js';
import { isKundaliGenderValue } from '../../../shared/jyotisha-gender.js';
import { canonicalDashaTimestampMs, inspectVimshottariDashaSnapshot } from '../../../shared/jyotisha-dasha-snapshot.js';
import { VIMSHOTTARI_NAKSHATRA_NAMES } from '../../../shared/vimshottari-dasha.js';
import { JYOTISHA_PLANETARY_METHOD_ACCURACY, JYOTISHA_VIMSHOTTARI_TIMING_ACCURACY } from '../../../shared/jyotisha-disclosures.js';

export const JYOTISHA_REPORT_LANGUAGES = Object.freeze([
  { value: 'en_ne', label: 'English + नेपाली' },
  { value: 'en', label: 'English only' },
  { value: 'ne', label: 'नेपाली मात्र' },
]);

const copy = Object.freeze({
  title: { en: 'Jyotisha report preview', ne: 'ज्योतिष प्रतिवेदन पूर्वावलोकन' },
  partial: { en: 'Partial foundation preview · local approximation', ne: 'आंशिक आधारभूत पूर्वावलोकन · स्थानीय अनुमान' },
  reportLanguage: { en: 'Report language', ne: 'प्रतिवेदनको भाषा' },
  section1: { en: 'Section 1 · Birth details and D1 Kundali', ne: 'खण्ड १ · जन्म विवरण र D1 कुण्डली' },
  section2: { en: 'Section 2 · Divisional chart placements', ne: 'खण्ड २ · वर्ग कुण्डलीका स्थिति' },
  section4: { en: 'Section 4 · Dasha timeline', ne: 'खण्ड ४ · दशा समयरेखा' },
  dashaTitle: { en: 'Vimshottari and Yogini Dasha · local calculated values', ne: 'विम्शोत्तरी र योगिनी दशा · स्थानीय गणना मान' },
  dashaBirthLord: { en: 'Birth Mahadasha lord', ne: 'जन्म महादशा स्वामी' },
  dashaBirthBalance: { en: 'Birth balance (years)', ne: 'जन्ममा बाँकी अवधि (वर्ष)' },
  dashaAtBirth: { en: 'Period at birth', ne: 'जन्मको समयको अवधि' },
  dashaCurrent: { en: 'Period at calculation time', ne: 'गणना समयको अवधि' },
  dashaAsOf: { en: 'Dasha calculation timestamp (UTC)', ne: 'दशा गणना समय (UTC)' },
  dashaTimestampDisclosure: { en: 'This timestamp records when the local calculation selected the period stack. It is not ephemeris validation and does not establish prediction eligibility.', ne: 'यो समयले स्थानीय गणनाले अवधि क्रम छानेको क्षण अभिलेख गर्छ। यसले इफेमेरिस प्रमाणीकरण गर्दैन र भविष्यवाणी योग्य बनाउँदैन।' },
  dashaAccuracyDisclosure: JYOTISHA_VIMSHOTTARI_TIMING_ACCURACY,
  dashaSnapshotStale: { en: 'Current-period values are withheld because their returned boundaries no longer contain this preview time.', ne: 'प्राप्त अवधि सीमाभित्र यो पूर्वावलोकन समय नपरेकाले हालको अवधि मान लुकाइएको छ।' },
  dashaSnapshotUnverifiable: { en: 'Current-period values are withheld because the calculation timestamp or period-boundary checks are missing, invalid, or inconsistent. Birth-anchored facts remain available.', ne: 'गणना समय वा अवधि-सीमा जाँच नभएको, अमान्य वा असंगत भएकाले हालको अवधि मान लुकाइएको छ। जन्ममा आधारित तथ्य उपलब्ध छन्।' },
  dashaSnapshotUnavailable: { en: 'No current-period stack was returned for this snapshot.', ne: 'यस स्न्यापसटमा हालको अवधि क्रम प्राप्त भएन।' },
  dashaUpcoming: { en: 'Returned Mahadasha sequence', ne: 'प्राप्त महादशा क्रम' },
  dashaTimelineLink: { en: 'Open the complete birth-to-age-120 nested timeline', ne: 'जन्मदेखि १२० वर्षसम्मको पूर्ण तहगत समयरेखा खोल्नुहोस्' },
  dashaMaha: { en: 'Mahadasha', ne: 'महादशा' },
  dashaAntar: { en: 'Antardasha', ne: 'अन्तर्दशा' },
  dashaPratyantar: { en: 'Pratyantardasha', ne: 'प्रत्यन्तर्दशा' },
  dashaRange: { en: 'Period boundary', ne: 'अवधि सीमा' },
  dashaDisclosure: { en: "Vimshottari periods are server-returned timing values. The interactive explorer may show separate source-linked conditional career, education/learning, wealth/resource, family/home, travel/distant-residence, or relationship themes only when the server confirms existing premium access and validated D1/current Vimshottari inputs. Family/home requires both current lords’ Rashi/Nakshatra/Pada facts and D1 House 2/4 links; no varga is used. Travel/distant-residence requires those same facts and only D1 Houses 3/7/9/10 links; no varga is used. Relationship themes require those facts plus D1 House 7 or D1 seventh-from-Venus links; D9 is context only. D1 topic links activate career, education/learning, wealth/resource, family/home, and travel themes; D10 is context only for career, D2/D24 are optional context only for wealth/learning, and Yogini remains numeric-only. No family status, parent health, property transaction, specific trip, destination, relocation, relationship status, marriage timing, event, result, or date is forecast. Exact date boundaries are shown only when the calculation manifest records professional-ephemeris certification.", ne: "विम्शोत्तरी अवधि सर्भरबाट प्राप्त समय मान हुन्। सर्भरले विद्यमान प्रिमियम पहुँच पुष्टि गरेपछि र मान्य D1/हालको विम्शोत्तरी इनपुट हुँदा मात्र अन्तरक्रियात्मक एक्सप्लोररमा स्रोत-सन्दर्भित सशर्त करियर, शिक्षा/अध्ययन, धन/स्रोत, परिवार/घर, यात्रा/विदेश-बसोबास वा सम्बन्ध विषय देखिन सक्छन्। परिवार/घरका लागि हालका दुवै स्वामीका राशि/नक्षत्र/पाद तथ्य र D1 भाव २/४ सम्बन्ध आवश्यक छन्; त्यसमा वर्ग कुण्डली प्रयोग हुँदैन। यात्रा/विदेश-बसोबासका लागि उही तथ्य र D1 भाव ३/७/९/१० का सम्बन्ध मात्र आवश्यक छन्; त्यसमा वर्ग कुण्डली प्रयोग हुँदैन। सम्बन्ध विषयका लागि ती तथ्यसँगै D1 भाव ७ वा शुक्रबाट सातौँ भावका सम्बन्ध आवश्यक छन्; D9 सन्दर्भ मात्र हो। D1 विषयगत सम्बन्धले करियर, शिक्षा, धन, परिवार/घर र यात्रा विषय सक्रिय गर्छन्; D10 करियरका लागि, D2/D24 धन/अध्ययनका लागि वैकल्पिक सन्दर्भ मात्र हुन् र योगिनी संख्यात्मक विवरणमै सीमित छ। परिवारको अवस्था, अभिभावकको स्वास्थ्य, सम्पत्ति कारोबार, विशेष यात्रा, गन्तव्य, बसाइँसराइ, सम्बन्धको अवस्था, विवाह समय, घटना, नतिजा वा मिति भविष्यवाणी गरिँदैन। गणना म्यानिफेस्टमा व्यावसायिक इफेमेरिस प्रमाणीकरण अभिलेख भएमा मात्र ठ्याक्कै मिति सीमा देखाइन्छ।" },
  spiritualityDisclosure: { en: 'The premium-only, non-AI dharma/spiritual-practice theme requires both current Dasha lords’ returned Rashi/Nakshatra/Pada facts and only D1 House 5 yantra/mantra or House 9 dharma/pilgrimage links. No varga, belief, initiation, spiritual attainment, specific practice, event, or outcome is inferred.', ne: 'प्रिमियम-मात्र, AI-विहीन धर्म/आध्यात्मिक अभ्यास विषयका लागि दुवै हालका दशा स्वामीका प्राप्त राशि/नक्षत्र/पाद तथ्य र D1 भाव ५ को यन्त्र/मन्त्र वा भाव ९ को धर्म/तीर्थयात्रा सम्बन्ध मात्र आवश्यक छन्। कुनै वर्ग कुण्डली, आस्था, दीक्षा, आध्यात्मिक उपलब्धि, विशेष अभ्यास, घटना वा परिणाम अनुमान गरिँदैन।' },
  yoginiTitle: { en: 'Yogini Dasha · numeric facts only', ne: 'योगिनी दशा · संख्यात्मक तथ्य मात्र' },
  yoginiNakshatra: { en: 'Birth Moon Nakshatra', ne: 'जन्म चन्द्र नक्षत्र' },
  yoginiBirthLord: { en: 'Birth Mahadasha', ne: 'जन्म महादशा' },
  yoginiElapsed: { en: 'Elapsed at birth (years)', ne: 'जन्मसम्म बितेको अवधि (वर्ष)' },
  yoginiBalance: { en: 'Birth balance (years)', ne: 'जन्ममा बाँकी अवधि (वर्ष)' },
  yoginiYears: { en: 'years', ne: 'वर्ष' },
  yoginiSequence: { en: 'Mahadasha order and years', ne: 'महादशा क्रम र वर्ष' },
  yoginiAntardashas: { en: 'Antardasha durations within the birth Mahadasha (years)', ne: 'जन्म महादशाभित्रका अन्तर्दशा अवधि (वर्ष)' },
  yoginiFormula: { en: 'Manasagari Antardasha rule: major-period years × subperiod-lord years ÷ 36. No exact dates or period-result interpretations are included.', ne: 'मानसागरी अन्तर्दशा नियम: महादशाका वर्ष × अन्तर्दशा स्वामीका वर्ष ÷ ३६। ठ्याक्कै मिति वा अवधिफल व्याख्या समावेश छैन।' },
  yoginiDisclosure: { en: 'The birth Moon position inherits the local astronomical approximation, which is not ephemeris-certified. These are numeric rule calculations only; no date boundaries, period results, or predictions are provided.', ne: 'जन्मकालीन चन्द्र स्थिति स्थानीय खगोलीय अनुमानमा आधारित छ, जुन इफेमेरिसबाट प्रमाणित छैन। यी संख्यात्मक नियम-गणना मात्र हुन्; मिति सीमा, अवधिफल वा भविष्यवाणी दिइँदैन।' },
  ashtottariTitle: { en: 'Ashtottari Dasha · numeric facts only', ne: 'अष्टोत्तरी दशा · संख्यात्मक तथ्य मात्र' },
  ashtottariDisclosure: { en: 'BPHS Chapter 46 numeric sequence and birth balance plus Chapter 51 verses 1–2 numeric Antardasha and nested Pratyantardasha durations. The local Moon longitude uses a longitude-fraction model for the special Uttara Ashadha/Abhijit/Shravana spans. Verse 23 day/night-paksha and chart-conditional Moon/Mercury classifications are not evaluated. No exact dates, period results, or predictions are provided.', ne: 'BPHS अध्याय ४६ को संख्यात्मक क्रम र जन्ममा बाँकी अवधि तथा अध्याय ५१ श्लोक १–२ का संख्यात्मक अन्तर्दशा र तहगत प्रत्यन्तर्दशा अवधि मात्र। स्थानीय चन्द्र देशान्तरले उत्तराषाढा/अभिजित/श्रवणका विशेष खण्डका लागि देशान्तर-अंश मोडेल प्रयोग गर्छ। श्लोक २३ को पक्ष/दिन-रात र कुण्डलीअनुसार बदलिने चन्द्र/बुध वर्गीकरण मूल्याङ्कन गरिएको छैन। ठ्याक्कै मिति, अवधिफल वा भविष्यवाणी दिइँदैन।' },
  ashtottariLegacyBalanceDisclosure: { en: 'Legacy v1 snapshot: elapsed and balance values cover only the share of the birth Nakshatra, not the full birth Mahadasha. The saved values are preserved as recorded.', ne: 'पुरानो v1 स्न्यापसट: बितेको र बाँकी मान जन्म नक्षत्रको हिस्सामा मात्र लागू हुन्छन्, पूर्ण जन्म महादशामा होइन। सुरक्षित मानहरू अभिलेखअनुसार जस्ताको तस्तै राखिएका छन्।' },
  ashtottariEligibilityUnavailable: { en: 'Not applicable: the BPHS Chapter 46 verse 17 Rahu condition is not met.', ne: 'लागू हुँदैन: BPHS अध्याय ४६ श्लोक १७ को राहु सर्त पूरा भएको छैन।' },
  ashtottariNakshatra: { en: 'Birth Moon Nakshatra', ne: 'जन्म चन्द्र नक्षत्र' },
  ashtottariBirthLord: { en: 'Birth Mahadasha', ne: 'जन्म महादशा' },
  ashtottariElapsed: { en: 'Elapsed at birth (years)', ne: 'जन्मसम्म बितेको अवधि (वर्ष)' },
  ashtottariBalance: { en: 'Birth balance (years)', ne: 'जन्ममा बाँकी अवधि (वर्ष)' },
  ashtottariSequence: { en: '108-year Mahadasha order', ne: '१०८-वर्षीय महादशा क्रम' },
  ashtottariAntardashas: { en: 'Birth-Mahadasha Antardasha durations (years)', ne: 'जन्म महादशाका अन्तर्दशा अवधि (वर्ष)' },
  ashtottariFormula: { en: 'Antardasha duration = major-period years × subperiod-lord years ÷ 108; the sequence starts with the Mahadasha lord.', ne: 'अन्तर्दशा अवधि = महादशाका वर्ष × अन्तर्दशा स्वामीका वर्ष ÷ १०८; क्रम महादशा स्वामीबाट सुरु हुन्छ।' },
  ashtottariPratyantardashas: { en: 'Pratyantardasha durations within each birth-Mahadasha Antardasha (years)', ne: 'जन्म महादशाका प्रत्येक अन्तर्दशाभित्रका प्रत्यन्तर्दशा अवधि (वर्ष)' },
  ashtottariPratyantardashaFormula: { en: 'Pratyantardasha duration = Antardasha years × subperiod-lord years ÷ 108; each sequence starts with its parent Antardasha lord (BPHS Chapter 51.1–2). Numeric lengths only; no dates or period results.', ne: 'प्रत्यन्तर्दशा अवधि = अन्तर्दशाका वर्ष × प्रत्यन्तर्दशा स्वामीका वर्ष ÷ १०८; प्रत्येक क्रम आफ्नै अन्तर्दशा स्वामीबाट सुरु हुन्छ (BPHS अध्याय ५१.१–२)। संख्यात्मक अवधि मात्र; मिति वा अवधिफल छैन।' },
  ashtottariYears: { en: 'years', ne: 'वर्ष' },
  dashaDatesWithheld: { en: 'Exact Dasha date boundaries are hidden because this calculation is not independently ephemeris-certified.', ne: 'यो गणना स्वतन्त्र रूपमा इफेमेरिस प्रमाणित नभएकाले दशाका ठ्याक्कै मिति सीमाहरू लुकाइएका छन्।' },
  section7: { en: 'Section 7 · Current sidereal transit snapshot', ne: 'खण्ड ७ · हालको सायन गोचर स्न्यापसट' },
  transitAsOf: { en: 'Server calculation time', ne: 'सर्भर गणना समय' },
  transitDisclosure: { en: 'Whole-sign house numbers are counted from the validated D1 Lagna/Moon signs to each validated transit sign. Transit positions use the local Drik-style astronomical approximation, which is not ephemeris-certified. No transit windows, event timing, or personal outcome predictions are inferred.', ne: 'समराशि भाव संख्या मान्य D1 लग्न/चन्द्र राशिदेखि प्रत्येक मान्य गोचर राशिसम्म राशि गनेर निकालिन्छ। गोचर स्थिति स्थानीय द्रिक-शैली खगोलीय अनुमानमा आधारित छन्, जुन इफेमेरिसबाट प्रमाणित छैन। कुनै गोचर अवधि, घटना समय वा व्यक्तिगत परिणाम भविष्यवाणी गरिएको छैन।' },
  saturnMoonClassificationTitle: { en: 'Current Saturn / natal Moon sign-count classification', ne: 'हालको शनि / जन्म चन्द्र राशि-गणना वर्गीकरण' },
  saturnMoonClassificationUnavailable: { en: 'Unavailable without a validated D1 Moon sign and Saturn position from a valid current-transit snapshot.', ne: 'मान्य D1 चन्द्र राशि र मान्य हालको गोचर स्न्यापसटको शनि स्थिति बिना उपलब्ध छैन।' },
  saturnMoonClassificationDisclosure: { en: 'Common sign-count convention only: Sade Sati uses Saturn in the 12th, 1st, or 2nd sign from natal Moon; Dhaiya uses the 4th or 8th. This uses only the validated D1 and local snapshot; no dates, durations, or outcomes are inferred.', ne: 'सामान्य राशि-गणना परम्परा मात्र: साढेसातीमा जन्म चन्द्रबाट शनि १२औँ, १औँ वा २औँ राशिमा; ढैय्यामा ४औँ वा ८औँ राशिमा हुन्छ। यसले मान्य D1 र स्थानीय स्न्यापसट मात्र प्रयोग गर्छ; मिति, अवधि वा परिणाम निकालिँदैन।' },
  transitHouseFromLagna: { en: 'Whole-sign house from Lagna', ne: 'लग्नबाट समराशि भाव' },
  transitHouseFromMoon: { en: 'Whole-sign house from Moon', ne: 'चन्द्रबाट समराशि भाव' },
  transitHouseUnavailable: { en: 'Whole-sign house numbers are not shown because no validated D1 chart with both Lagna and Moon placements is available.', ne: 'मान्य D1 कुण्डलीमा लग्न र चन्द्र दुवैको स्थिति उपलब्ध नभएकाले समराशि भाव संख्या देखाइएको छैन।' },
  invalidTransitData: { en: 'Returned transit data failed validation', ne: 'प्राप्त गोचर विवरण प्रमाणीकरणमा असफल भयो' },
  section10: { en: 'Section 10 · Jaimini Chara Karakas', ne: 'खण्ड १० · जैमिनी चर कारक' },
  charaKarakasTitle: { en: 'Seven Chara Karakas · numeric ranking and optional category', ne: 'सात चर कारक · संख्यात्मक क्रम र वैकल्पिक वर्गीकरण' },
  charaRole: { en: 'Karaka role', ne: 'कारक भूमिका' },
  charaDignity: { en: 'Limited BPHS category', ne: 'सीमित BPHS वर्गीकरण' },
  charaLimitation: { en: 'Seven-graha convention: Sun through Saturn are ranked by descending sidereal longitude within their signs; Rahu and Ketu are excluded. Positions inherit the local astronomical approximation. The limited BPHS sign/degree category appears per role only when the separate dignity field is also selected; it is not an overall strength assessment. Chara-specific strength and interpretation are not generated.', ne: 'सात-ग्रह परम्परा: सूर्यदेखि शनिसम्मलाई आ-आफ्नो राशिभित्रको घट्दो सायन देशान्तरअनुसार क्रमबद्ध गरिएको छ; राहु र केतु समावेश छैनन्। स्थिति स्थानीय खगोलीय अनुमानमै आधारित छन्। छुट्टै गरिमा क्षेत्र पनि चयन गर्दा मात्र प्रत्येक भूमिकासँग सीमित BPHS राशि/अंश वर्गीकरण देखाइन्छ; यो समग्र ग्रहबल मूल्याङ्कन होइन। चर-विशिष्ट बल र व्याख्या उत्पन्न गरिँदैन।' },
  planetaryDignityTitle: { en: 'Limited BPHS sign / degree categories · numeric facts only', ne: 'सीमित BPHS राशि / अंश वर्गीकरण · संख्यात्मक तथ्य मात्र' },
  planetaryDignityDisclosure: { en: 'These seven-graha categories use returned local positions, which are approximate. They are not an overall strength or affliction assessment; Rahu and Ketu are excluded.', ne: 'यी सात-ग्रह वर्गीकरणले प्राप्त स्थानीय ग्रहस्थिति प्रयोग गर्छन्, जुन अनुमानित छन्। यो समग्र ग्रहबल वा पीडा मूल्याङ्कन होइन; राहु र केतु समावेश छैनन्।' },
  planetaryCombustionTitle: { en: 'Combustion · BPHS Chapter 92, verse 2 · numeric facts only', ne: 'अस्त स्थिति · BPHS अध्याय ९२, श्लोक २ · संख्यात्मक तथ्य मात्र' },
  planetaryCombustionDisclosure: { en: 'Shortest circular separation from the Sun is compared with the single orb listed for each graha in BPHS Chapter 92, verse 2; status is combust only when separation is strictly less than the orb. The same orb is used regardless of motion direction. Returned positions are approximate; this is not a strength, affliction, or prediction assessment.', ne: 'सूर्यदेखि सबैभन्दा छोटो वृत्तीय दूरीलाई BPHS अध्याय ९२, श्लोक २ मा प्रत्येक ग्रहका लागि दिइएको एकल सीमासँग तुलना गरिन्छ; दूरी सीमा भन्दा कडाइका साथ कम हुँदा मात्र अस्त भनिन्छ। गति दिशाले सीमा बदलिँदैन। प्राप्त स्थिति अनुमानित हुन्; यो ग्रहबल, पीडा वा भविष्यवाणीको मूल्याङ्कन होइन।' },
  combust: { en: 'Combust', ne: 'अस्त' },
  notCombust: { en: 'Not combust', ne: 'अस्त नभएको' },
  combustionSeparation: { en: 'Sun separation', ne: 'सूर्य दूरी' },
  combustionOrb: { en: 'BPHS orb', ne: 'BPHS सीमा' },
  selectVarga: { en: 'Select a returned chart', ne: 'प्राप्त कुण्डली छनोट गर्नुहोस्' },
  vargaCount: { en: 'chart layouts returned', ne: 'कुण्डली विन्यास प्राप्त' },
  vargaLimitation: { en: 'These are numeric sign/house layouts only. They inherit the local astronomical approximation; no divisional interpretation, varga-based Karaka or strength analysis, Vargottama strength claim, prediction, or advice is generated. Charts absent from this report were not returned under its current server-side feature access.', ne: 'यी संख्यात्मक राशि/भाव विन्यास मात्र हुन्। यी स्थानीय खगोलीय अनुमानमा आधारित छन्; वर्ग व्याख्या, वर्गमा आधारित कारक वा बल विश्लेषण, वर्गोत्तम बलसम्बन्धी दाबी, भविष्यवाणी वा सल्लाह उत्पन्न गरिएको छैन। यस प्रतिवेदनमा नभएका कुण्डली हालको सर्भर सुविधा-पहुँचअनुसार प्राप्त भएका थिएनन्।' },
  reportDate: { en: 'Preview date', ne: 'पूर्वावलोकन मिति' },
  name: { en: 'Name', ne: 'नाम' },
  gender: { en: 'Gender (user-provided metadata)', ne: 'लिङ्ग (प्रयोगकर्ताले दिएको मेटाडेटा)' },
  selectedBirthDate: { en: 'Selected birth date', ne: 'चयन गरिएको जन्म मिति' },
  adDate: { en: 'Gregorian / AD date', ne: 'ग्रेगोरियन / AD मिति' },
  bsDate: { en: 'Bikram Sambat / BS date', ne: 'विक्रम संवत् / BS मिति' },
  dateConversion: { en: 'Date conversion status / source', ne: 'मिति रूपान्तरण स्थिति / स्रोत' },
  d1Chart: { en: 'D1 chart', ne: 'D1 कुण्डली' },
  birthTime: { en: 'Local birth time', ne: 'स्थानीय जन्म समय' },
  birthplace: { en: 'Birthplace', ne: 'जन्मस्थान' },
  coordinates: { en: 'Coordinates', ne: 'निर्देशाङ्क' },
  timezone: { en: 'IANA timezone', ne: 'IANA समय क्षेत्र' },
  method: { en: 'Calculation method', ne: 'गणना विधि' },
  ayanamsha: { en: 'Ayanamsha', ne: 'अयनांश' },
  lagna: { en: 'Lagna', ne: 'लग्न' },
  moonSign: { en: 'Moon sign', ne: 'चन्द्र राशि' },
  nakshatra: { en: 'Nakshatra and Pada', ne: 'नक्षत्र र पाद' },
  planetaryPositions: { en: 'Planetary positions · local calculated values', ne: 'ग्रह स्थिति · स्थानीय गणना मान' },
  planetaryCalculationDisclosure: JYOTISHA_PLANETARY_METHOD_ACCURACY,
  graha: { en: 'Graha', ne: 'ग्रह' },
  longitude: { en: 'Longitude', ne: 'देशान्तर' },
  rashi: { en: 'Rashi', ne: 'राशि' },
  degree: { en: 'Degree in sign', ne: 'राशिमा अंश' },
  house: { en: 'Whole-sign house', ne: 'पूर्ण राशि भाव' },
  motionDirection: { en: 'Motion direction', ne: 'गतिको दिशा' },
  dailyMotion: { en: '24-hour mean (°/day)', ne: '२४ घण्टाको औसत (°/दिन)' },
  dailyMotionUnit: { en: '°/day', ne: '°/दिन' },
  vargottama: { en: 'Vargottama · same sign in D1 and D9', ne: 'वर्गोत्तम · D1 र D9 मा उही राशि' },
  yes: { en: 'Yes', ne: 'हो' },
  no: { en: 'No', ne: 'होइन' },
  direct: { en: 'Direct', ne: 'मार्गी' },
  retrograde: { en: 'Retrograde', ne: 'वक्री' },
  ashtakavarga: { en: 'Ashtakavarga · numeric BAV/SAV only', ne: 'अष्टकवर्ग · संख्यात्मक BAV/SAV मात्र' },
  bhinna: { en: 'Bhinna Ashtakavarga (BAV)', ne: 'भिन्नाष्टकवर्ग (BAV)' },
  sarva: { en: 'Sarvashtakavarga (SAV)', ne: 'सर्वाष्टकवर्ग (SAV)' },
  bindus: { en: 'Bindus', ne: 'बिन्दु' },
  total: { en: 'Total', ne: 'जम्मा' },
  unavailableFields: { en: 'Not calculated or independently validated', ne: 'गणना वा स्वतन्त्र प्रमाणीकरण नभएका विवरण' },
  unavailableSections: { en: 'Other requested report sections · unavailable', ne: 'अन्य अनुरोधित प्रतिवेदन खण्डहरू · उपलब्ध छैनन्' },
  notProvided: { en: 'Not provided', ne: 'उपलब्ध गराइएको छैन' },
  includedInChartPreview: { en: 'Included in the chart preview below', ne: 'तलको कुण्डली पूर्वावलोकनमा समावेश छ' },
  outsideConverterRange: { en: 'Outside the supported converter range', ne: 'समर्थित मिति रूपान्तरण दायराबाहिर' },
  notReturned: { en: 'Not included in this result', ne: 'यस नतिजामा समावेश छैन' },
  sectionUnavailable: { en: 'Not configured', ne: 'सेटअप गरिएको छैन' },
  noPositions: { en: 'Planetary positions are not present in this saved result or are not available under the current server feature-access assignment.', ne: 'यस सुरक्षित नतिजामा ग्रह स्थिति छैन वा हालको सर्भर सुविधा-पहुँच व्यवस्थाअन्तर्गत उपलब्ध छैन।' },
  disclaimer: { en: "This preview contains only values already returned by the server. The interactive explorer may show conditional, source-linked, non-AI career, education/learning, wealth/resource, family/home, travel/distant-residence, and relationship Dasha themes only with existing server-confirmed premium access and validated inputs. Family/home uses D1 House 2/4 links only; travel uses D1 Houses 3/7/9/10 only, with no varga for either theme. Relationship emphasis uses D1 House 7/seventh-from-Venus links, with D9 context only. No family status, parent health, property transaction, specific trip, destination, relocation, relationship status, marriage timing, event, result, or date is forecast. Local planetary positions and Dasha timing are approximate, not ephemeris-certified; numeric BAV/SAV is not advice. No PDF is generated.", ne: "यो पूर्वावलोकनमा सर्भरबाट प्राप्त मानहरू मात्र छन्। विद्यमान सर्भर-पुष्टि प्रिमियम पहुँच र मान्य इनपुट हुँदा मात्र अन्तरक्रियात्मक एक्सप्लोररमा सशर्त, स्रोत-सन्दर्भित, AI-विहीन करियर, शिक्षा/अध्ययन, धन/स्रोत, परिवार/घर, यात्रा/विदेश-बसोबास र सम्बन्ध दशा विषय देखिन सक्छन्। परिवार/घरमा D1 भाव २/४ र यात्रामा D1 भाव ३/७/९/१० मात्र प्रयोग हुन्छन्; दुवै विषयमा वर्ग कुण्डली प्रयोग हुँदैन। सम्बन्धमा D1 भाव ७/शुक्रबाट सातौँ भावका सम्बन्ध र D9 सन्दर्भ मात्र प्रयोग हुन्छ। परिवारको अवस्था, अभिभावकको स्वास्थ्य, सम्पत्ति कारोबार, विशेष यात्रा, गन्तव्य, बसाइँसराइ, सम्बन्धको अवस्था, विवाह समय, घटना, नतिजा वा मिति भविष्यवाणी गरिँदैन। स्थानीय ग्रहस्थिति र दशा समय अनुमानित हुन्, इफेमेरिसबाट प्रमाणित छैनन्; संख्यात्मक BAV/SAV सल्लाह होइन। PDF बनाइएको छैन।" },
});

export const JYOTISHA_REPORT_UNAVAILABLE_SECTIONS = Object.freeze(
  JYOTISHA_REPORT_SECTION_CAPABILITIES
    .filter((section) => section.number > 1)
    .map(({ number, title, reason }) => ({ number, title, reason })),
);

export const JYOTISHA_REPORT_UNAVAILABLE_FIELDS = Object.freeze({
  en: "A limited seven-graha BPHS sign/degree category is available only as an explicitly selected assigned-view or PDF field; it uses approximate returned local positions and is not an overall strength or affliction assessment. The BPHS Chapter 92 verse 2 combustion field is available only when explicitly assigned for a recipient view or enabled for PDF; it reports numeric Sun-relative status from approximate returned positions, not strength or prediction. Section 7 may show a current Sade Sati/Dhaiya Moon-relative sign-count label only from validated D1 and transit signs; it is not a dosha assessment, prediction, or date window. Separate on-screen career, education/learning, and wealth/resource Dasha themes require existing server-confirmed premium access plus consistently assigned validated D1, current Vimshottari, and both period lords’ Rashi/Nakshatra facts; only relevant D1 links activate them, while D10 and optional D2/D24 are context only. A family/home theme requires the same premium gate, both current lords’ Rashi/Nakshatra/Pada facts, and D1 House 2/4 links only; no varga is used. A travel/distant-residence theme requires the same gate, both current lords’ Rashi/Nakshatra/Pada facts, and only D1 Houses 3/7/9/10; no varga is used, and no specific trip, date, destination, visa, or move is inferred. A relationship theme requires the same gate, both current lords’ Rashi/Nakshatra/Pada facts, and D1 House 7 or seventh-from-Venus links; D9 is context only. Yogini remains numeric-only. No family status, parent health, property transaction, specific trip, destination, relocation, relationship status, marriage timing, event, result, or date is forecast. Functional benefic/malefic status, validated strength, birth-chart yogas/doshas, and independently certified interpretation are not available. A Vargottama marker appears only when both validated D1 and D9 charts are returned; it only compares signs and is not a strength reading. Motion direction and daily speed are local 24-hour mean estimates, not ephemeris-certified statuses.",
  ne: "सीमित सात-ग्रह BPHS राशि/अंश वर्गीकरण स्पष्ट रूपमा चयन गरिएको नियुक्त दृश्य वा PDF क्षेत्रमा मात्र उपलब्ध छ; यसले प्राप्त अनुमानित स्थानीय ग्रहस्थिति प्रयोग गर्छ र समग्र ग्रहबल वा पीडा मूल्याङ्कन होइन। BPHS अध्याय ९२ श्लोक २ को अस्त क्षेत्र प्राप्तकर्ताको दृश्यमा स्पष्ट रूपमा तोकिएमा वा PDF का लागि सक्षम भएमा मात्र उपलब्ध हुन्छ; यसले अनुमानित स्थानीय स्थितिबाट सूर्यसँगको संख्यात्मक अवस्था देखाउँछ, ग्रहबल वा भविष्यवाणी होइन। खण्ड ७ मा मान्य D1 र गोचर राशिबाट हालको साढेसाती/ढैय्या चन्द्र-आधारित राशि-गणना मात्र देखिन सक्छ; यो दोष मूल्याङ्कन, भविष्यवाणी वा मिति अवधि होइन। छुट्टै पर्दाका करियर, शिक्षा/अध्ययन र धन/स्रोत दशा विषयका लागि विद्यमान सर्भर-पुष्टि प्रिमियम पहुँचसँगै नियुक्त दृश्यमा सुसंगत मान्य D1, हालको विम्शोत्तरी र दुवै अवधि स्वामीका राशि/नक्षत्र तथ्य आवश्यक छन्; सान्दर्भिक D1 सम्बन्धले मात्र तिनलाई सक्रिय गर्छन्, जबकि D10 र वैकल्पिक D2/D24 सन्दर्भ मात्र हुन्। परिवार/घर विषयका लागि उही प्रिमियम पहुँच, हालका दुवै स्वामीका राशि/नक्षत्र/पाद तथ्य र D1 भाव २/४ का सम्बन्ध मात्र आवश्यक छन्; वर्ग कुण्डली प्रयोग हुँदैन। यात्रा/विदेश-बसोबास विषयका लागि उही पहुँच, दुवै हालका स्वामीका राशि/नक्षत्र/पाद तथ्य र D1 भाव ३/७/९/१० मात्र आवश्यक छन्; वर्ग कुण्डली प्रयोग हुँदैन र विशेष यात्रा, मिति, गन्तव्य, भिसा वा बसाइँसराइ अनुमान गरिँदैन। सम्बन्ध विषयका लागि उही पहुँच, हालका दुवै स्वामीका राशि/नक्षत्र/पाद तथ्य र D1 भाव ७ वा शुक्रबाट सातौँ भावका सम्बन्ध आवश्यक छन्; D9 स्थिति सन्दर्भ मात्र हुन्। योगिनी संख्यात्मक विवरणमै सीमित छ। परिवारको अवस्था, अभिभावकको स्वास्थ्य, सम्पत्ति कारोबार, विशेष यात्रा, गन्तव्य, बसाइँसराइ, सम्बन्धको अवस्था, विवाह समय, घटना, नतिजा वा मिति भविष्यवाणी गरिँदैन। कार्यात्मक शुभ/अशुभ स्थिति, प्रमाणित ग्रहबल, जन्मकुण्डलीका योग/दोष र स्वतन्त्र रूपमा प्रमाणित व्याख्या उपलब्ध छैन। प्रमाणित D1 र D9 दुवै कुण्डली प्राप्त हुँदा मात्र वर्गोत्तम सूचक देखाइन्छ; यसले राशि मात्र तुलना गर्छ, ग्रहबलको व्याख्या होइन। गतिको दिशा र दैनिक गति स्थानीय २४ घण्टाको औसत अनुमान मात्र हुन्, प्रमाणित खगोलीय स्थिति होइनन्.",
});

const BAV_PLANETS = Object.freeze(['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn']);
const BAV_TOTALS = Object.freeze({ Sun: 48, Moon: 49, Mars: 39, Mercury: 54, Jupiter: 56, Venus: 52, Saturn: 39 });
const SARVA_TOTAL = 337;
const EXPECTED_RULE_VERSION = 'parashari-sign-based-bav-v1-house4-variant';
const VARGA_ORDER = Object.freeze(['D1', 'D2', 'D3', 'D4', 'D7', 'D9', 'D10', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60']);
const EXTENDED_VARGA_ORDER = Object.freeze(VARGA_ORDER.filter((division) => !['D1', 'D9', 'D10'].includes(division)));
const PLANET_NAMES = Object.freeze(['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu']);
const NAKSHATRA_NAMES = VIMSHOTTARI_NAKSHATRA_NAMES;
const PLANETARY_POSITION_FIELDS = Object.freeze(['longitude', 'sign', 'degreeInSign', 'nakshatra', 'pada', 'house', 'motionDirection', 'dailyMotionDegPerDay']);
const INDEX_ROUNDING_TOLERANCE = 0.000006;
const POSITION_ROUNDING_TOLERANCE = 0.00051;
const DASHA_LORDS = new Set(['Ketu', 'Venus', 'Sun', 'Moon', 'Mars', 'Rahu', 'Jupiter', 'Saturn', 'Mercury']);

const buildCurrentTransitSnapshot = (source) => buildValidatedCurrentTransitSnapshot(source, { includeMotion: true });

const buildDivisionalChartPreviews = (featureData) => {
  const validByDivision = new Map();
  const add = (source, division) => {
    if (validByDivision.has(division)) return;
    const projected = projectReturnedDivisionalChart(source, division);
    if (projected) validByDivision.set(division, projected);
  };
  add(featureData?.d1Chart, 'D1');
  add(featureData?.d9Chart, 'D9');
  add(featureData?.d10Chart, 'D10');
  if (Array.isArray(featureData?.extendedDivisionalCharts)) {
    for (const chart of featureData.extendedDivisionalCharts) {
      if (EXTENDED_VARGA_ORDER.includes(chart?.division)) add(chart, chart.division);
    }
  }
  return VARGA_ORDER.flatMap((division) => validByDivision.has(division) ? [validByDivision.get(division)] : []);
};

const hasPositionField = (source, field) => Object.hasOwn(source, field) && source[field] !== undefined;
const wrapIndex = (index, count) => ((index % count) + count) % count;

const longitudeMatchesIndex = (longitude, reportedIndex, count, span) => {
  const expectedIndex = Math.floor(longitude / span);
  if (reportedIndex === expectedIndex) return true;
  const boundaryIndex = Math.round(longitude / span);
  if (Math.abs(longitude - boundaryIndex * span) > INDEX_ROUNDING_TOLERANCE) return false;
  return [wrapIndex(boundaryIndex - 1, count), wrapIndex(boundaryIndex, count)].includes(reportedIndex);
};

const longitudeMatchesPada = (longitude, pada) => {
  const quarterCount = NAKSHATRA_NAMES.length * 4;
  const quarterSpan = 360 / quarterCount;
  const expectedQuarter = Math.floor(longitude / quarterSpan);
  if (pada === (expectedQuarter % 4) + 1) return true;
  const boundaryIndex = Math.round(longitude / quarterSpan);
  if (Math.abs(longitude - boundaryIndex * quarterSpan) > INDEX_ROUNDING_TOLERANCE) return false;
  return [wrapIndex(boundaryIndex - 1, quarterCount), wrapIndex(boundaryIndex, quarterCount)]
    .some((quarter) => pada === (quarter % 4) + 1);
};

const longitudeFitsNakshatraPada = (longitude, nakshatraIndex, pada) => {
  const nakshatraSpan = 360 / NAKSHATRA_NAMES.length;
  const padaSpan = nakshatraSpan / 4;
  const start = nakshatraIndex * nakshatraSpan + (pada - 1) * padaSpan;
  const end = start + padaSpan;
  return (longitude >= start - INDEX_ROUNDING_TOLERANCE && longitude <= end + INDEX_ROUNDING_TOLERANCE)
    || (end >= 360 && longitude <= end - 360 + INDEX_ROUNDING_TOLERANCE);
};

const projectPlanetaryPosition = (source) => {
  if (!source || !PLANET_NAMES.includes(source.name)) return null;
  const has = (field) => hasPositionField(source, field);
  const presentFields = PLANETARY_POSITION_FIELDS.filter(has);
  if (!presentFields.length) return null;

  const longitude = source.longitude;
  if (has('longitude') && (!Number.isFinite(longitude) || longitude < 0 || longitude >= 360)) return null;

  const signIndexByName = has('sign') ? RASHI_NAMES.indexOf(source.sign) : -1;
  if (has('sign') && signIndexByName < 0) return null;
  if (has('signIndex') && (!Number.isInteger(source.signIndex) || source.signIndex < 0 || source.signIndex > 11)) return null;
  if (has('signIndex') && signIndexByName >= 0 && source.signIndex !== signIndexByName) return null;
  const reportedSignIndex = has('signIndex') ? source.signIndex : signIndexByName;
  if (has('longitude') && reportedSignIndex >= 0 && !longitudeMatchesIndex(longitude, reportedSignIndex, RASHI_NAMES.length, 30)) return null;

  if (has('degreeInSign')) {
    const degree = source.degreeInSign;
    if (!Number.isFinite(degree) || degree < 0 || degree > 30) return null;
    if (has('longitude')) {
      const withinSign = longitude % 30;
      const expectedDegree = reportedSignIndex >= 0 ? longitude - reportedSignIndex * 30 : withinSign;
      const difference = Math.abs(degree - expectedDegree);
      const nearSignBoundary = Math.min(withinSign, 30 - withinSign) <= INDEX_ROUNDING_TOLERANCE;
      const roundedBoundaryDegree = degree <= POSITION_ROUNDING_TOLERANCE || degree >= 30 - POSITION_ROUNDING_TOLERANCE;
      const unlabeledBoundaryRounding = reportedSignIndex < 0 && nearSignBoundary && roundedBoundaryDegree;
      if (difference > POSITION_ROUNDING_TOLERANCE && !unlabeledBoundaryRounding) return null;
    }
  }

  const nakshatraIndexByName = has('nakshatra') ? NAKSHATRA_NAMES.indexOf(source.nakshatra) : -1;
  if (has('nakshatra') && nakshatraIndexByName < 0) return null;
  if (has('nakshatraIndex') && (!Number.isInteger(source.nakshatraIndex) || source.nakshatraIndex < 1 || source.nakshatraIndex > NAKSHATRA_NAMES.length)) return null;
  if (has('nakshatraIndex') && nakshatraIndexByName >= 0 && source.nakshatraIndex !== nakshatraIndexByName + 1) return null;
  const reportedNakshatraIndex = has('nakshatraIndex') ? source.nakshatraIndex - 1 : nakshatraIndexByName;
  if (has('longitude') && reportedNakshatraIndex >= 0
    && !longitudeMatchesIndex(longitude, reportedNakshatraIndex, NAKSHATRA_NAMES.length, 360 / NAKSHATRA_NAMES.length)) return null;

  if (has('pada') && (!Number.isInteger(source.pada) || source.pada < 1 || source.pada > 4)) return null;
  if (has('longitude') && has('pada') && !longitudeMatchesPada(longitude, source.pada)) return null;
  if (has('longitude') && reportedNakshatraIndex >= 0 && has('pada')
    && !longitudeFitsNakshatraPada(longitude, reportedNakshatraIndex, source.pada)) return null;
  if (has('house') && (!Number.isInteger(source.house) || source.house < 1 || source.house > 12)) return null;

  const hasVisibleValue = ['longitude', 'sign', 'degreeInSign', 'nakshatra', 'pada', 'house'].some(has)
    || (has('motionDirection') && ['direct', 'retrograde'].includes(source.motionDirection))
    || (has('dailyMotionDegPerDay') && Number.isFinite(source.dailyMotionDegPerDay));
  if (!hasVisibleValue) return null;

  const projected = { name: source.name };
  for (const field of ['longitude', 'sign', 'degreeInSign', 'nakshatra', 'pada', 'house']) {
    if (has(field)) projected[field] = source[field];
  }
  if (['direct', 'retrograde'].includes(source.motionDirection)) projected.motionDirection = source.motionDirection;
  if (Number.isFinite(source.dailyMotionDegPerDay)) projected.dailyMotionDegPerDay = source.dailyMotionDegPerDay;
  return projected;
};

const buildPlanetaryPositionPreviews = (source) => {
  if (!Array.isArray(source) || source.length !== PLANET_NAMES.length) return [];
  const seen = new Set();
  const positions = [];
  for (const item of source) {
    const projected = projectPlanetaryPosition(item);
    if (!projected || seen.has(projected.name)) return [];
    seen.add(projected.name);
    positions.push(projected);
  }
  return PLANET_NAMES.every((name) => seen.has(name)) ? positions : [];
};

const planetSignsInChart = (chart) => new Map(
  chart.houses.flatMap((house) => house.planets.map((planet) => [planet, house.signIndex])),
);

const projectDashaPeriod = (source) => {
  if (!source || !DASHA_LORDS.has(source.lord) || typeof source.start !== 'string' || typeof source.end !== 'string') return null;
  const startMs = Date.parse(source.start);
  const endMs = Date.parse(source.end);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || new Date(startMs).toISOString() !== source.start || new Date(endMs).toISOString() !== source.end || endMs <= startMs) return null;
  return { lord: source.lord, start: source.start, end: source.end, startMs, endMs };
};

const projectDashaStack = (source) => {
  if (!source) return null;
  const mahadasha = projectDashaPeriod(source.mahadasha);
  const antardasha = projectDashaPeriod(source.antardasha);
  const pratyantardasha = projectDashaPeriod(source.pratyantardasha);
  if (!mahadasha || !antardasha || !pratyantardasha) return null;
  const contained = (inner, outer) => inner.startMs >= outer.startMs && inner.endMs <= outer.endMs;
  if (!contained(antardasha, mahadasha) || !contained(pratyantardasha, antardasha)) return null;
  const publicPeriod = ({ lord, start, end }) => ({ lord, start, end });
  return {
    mahadasha: publicPeriod(mahadasha),
    antardasha: publicPeriod(antardasha),
    pratyantardasha: publicPeriod(pratyantardasha),
  };
};

const buildVimshottariPreview = (source, referenceNow, featureData = {}) => {
  if (!source || !DASHA_LORDS.has(source.birthMahadashaLord) || !Number.isFinite(source.birthMahadashaBalanceYears) || source.birthMahadashaBalanceYears < 0 || source.birthMahadashaBalanceYears > 20) return null;
  const atBirth = projectDashaStack(source.atBirth);
  const inspected = source.current != null
    ? inspectVimshottariDashaSnapshot(source, referenceNow)
    : (['valid', 'stale', 'unverifiable', 'unavailable'].includes(source.currentSnapshotStatus)
      ? { status: source.currentSnapshotStatus, reason: source.currentSnapshotReason || null, asOf: canonicalDashaTimestampMs(source.asOf) === null ? null : source.asOf }
      : inspectVimshottariDashaSnapshot(source, referenceNow));
  const current = inspected.status === 'valid' ? projectDashaStack(source.current) : null;
  const currentSnapshotStatus = inspected.status === 'valid' && !current ? 'unverifiable' : inspected.status;
  const currentSnapshotReason = inspected.status === 'valid' && !current ? 'invalid_periods' : inspected.reason;
  if (!atBirth || atBirth.mahadasha.lord !== source.birthMahadashaLord) return null;
  if (!Array.isArray(source.upcomingMahadashas) || source.upcomingMahadashas.length > 4) return null;
  const upcomingMahadashas = currentSnapshotStatus === 'valid' ? source.upcomingMahadashas.map(projectDashaPeriod) : [];
  if (upcomingMahadashas.some((period) => !period)) return null;
  for (let index = 1; index < upcomingMahadashas.length; index += 1) {
    if (upcomingMahadashas[index].startMs < upcomingMahadashas[index - 1].endMs) return null;
  }
  const currentMahaEndMs = current?.mahadasha?.end ? Date.parse(current.mahadasha.end) : null;
  const followingMahadashas = Number.isFinite(currentMahaEndMs)
    ? upcomingMahadashas.filter((period) => period.startMs >= currentMahaEndMs)
    : [];
  return {
    birthMahadashaLord: source.birthMahadashaLord,
    birthMahadashaBalanceYears: source.birthMahadashaBalanceYears,
    atBirth,
    current,
    asOf: inspected.asOf,
    currentSnapshotStatus,
    currentSnapshotReason,
    upcomingMahadashas: followingMahadashas.map(({ lord, start, end }) => ({ lord, start, end })),
    ageIndexedTimelineAvailable: Boolean(getAgeIndexedDashaTimeline({ ...featureData, vimshottariDasha: source })),
  };
};

const buildYoginiDashaPreview = (source, planetaryPositions) => {
  const facts = validateYoginiDashaFacts(source);
  if (!facts) return null;
  const moonPositions = Array.isArray(planetaryPositions)
    ? planetaryPositions.filter((planet) => planet?.name === 'Moon')
    : [];
  if (moonPositions.length === 1 && Number.isFinite(moonPositions[0].longitude)
    && moonPositions[0].longitude >= 0 && moonPositions[0].longitude < 360) {
    const span = 360 / 27;
    const expectedNumber = Math.floor(moonPositions[0].longitude / span) + 1;
    const elapsedFraction = (moonPositions[0].longitude % span) / span;
    if (expectedNumber !== facts.birthNakshatraNumber
      || Math.abs(elapsedFraction - facts.nakshatraElapsedFraction) > 0.00001) return null;
  }
  return {
    ruleVersion: facts.ruleVersion,
    birthNakshatraNumber: facts.birthNakshatraNumber,
    birthNakshatraName: facts.birthNakshatraName,
    birthMahadashaLord: facts.birthMahadashaLord,
    birthMahadashaYears: facts.birthMahadashaYears,
    birthMahadashaElapsedYears: facts.birthMahadashaElapsedYears,
    birthMahadashaBalanceYears: facts.birthMahadashaBalanceYears,
    mahadashaSequence: facts.mahadashaSequence,
    birthMahadashaAntardashas: facts.birthMahadashaAntardashas,
    antardashaFormula: facts.antardashaFormula,
    calculationConvention: facts.calculationConvention,
  };
};

const buildAshtakavargaPreview = (source) => {
  if (!source || source.version !== EXPECTED_RULE_VERSION) return null;
  const signOrder = source.signOrder;
  const rows = source.bhinnaAshtakavarga;
  const sarva = source.sarvashtakavarga;
  if (!Array.isArray(signOrder) || signOrder.length !== 12 || !signOrder.every((sign) => typeof sign === 'string' && sign.length > 0) || new Set(signOrder).size !== 12) return null;
  if (!Array.isArray(rows) || rows.length !== BAV_PLANETS.length || !sarva || !Array.isArray(sarva.bySign)) return null;

  const bhinnaAshtakavarga = {};
  const bhinnaTotals = {};
  for (const row of rows) {
    if (!BAV_PLANETS.includes(row?.planet) || Object.hasOwn(bhinnaAshtakavarga, row.planet)) return null;
    if (!Array.isArray(row.bySign) || row.bySign.length !== 12 || !row.bySign.every((value) => Number.isInteger(value) && value >= 0 && value <= 8)) return null;
    if (row.total !== BAV_TOTALS[row.planet] || row.bySign.reduce((sum, value) => sum + value, 0) !== row.total) return null;
    bhinnaAshtakavarga[row.planet] = [...row.bySign];
    bhinnaTotals[row.planet] = row.total;
  }
  if (BAV_PLANETS.some((planet) => !Object.hasOwn(bhinnaAshtakavarga, planet))) return null;
  if (!Number.isInteger(sarva.total) || sarva.total !== SARVA_TOTAL || sarva.bySign.length !== 12 || !sarva.bySign.every((value) => Number.isInteger(value) && value >= 0 && value <= 56)) return null;
  if (sarva.bySign.reduce((sum, value) => sum + value, 0) !== sarva.total) return null;
  if (sarva.bySign.some((value, index) => value !== BAV_PLANETS.reduce((sum, planet) => sum + bhinnaAshtakavarga[planet][index], 0))) return null;

  return {
    signOrder: [...signOrder],
    bhinnaAshtakavarga,
    bhinnaTotals,
    sarvashtakavarga: [...sarva.bySign],
    sarvashtakavargaTotal: sarva.total,
    variantDisclosure: {
      en: 'This calculation uses the Mars-to-Venus house-4 BAV rule; some published tables use house 5. The local planetary positions remain approximate.',
      ne: 'यस गणनामा मंगलबाट शुक्रको BAV नियममा चौथो भाव प्रयोग गरिएको छ; केही प्रकाशित तालिकाले पाँचौँ भाव प्रयोग गर्छन्। स्थानीय ग्रहस्थिति भने अनुमानित नै छन्।',
    },
  };
};

export const localizeReportText = (value, language = 'en_ne') => {
  const english = typeof value === 'string' ? value : value?.en || '';
  const nepali = typeof value === 'string' ? value : value?.ne || '';
  if (language === 'ne') return nepali;
  if (language === 'en') return english;
  return english && nepali ? `${english} / ${nepali}` : english || nepali;
};

export const getJyotishaReportCopy = (language = 'en_ne') => Object.fromEntries(
  Object.entries(copy).map(([key, value]) => [key, localizeReportText(value, language)]),
);

export const buildJyotishaReportPreview = (featureData, engine, generatedAt = new Date().toISOString(), capabilitySnapshot, calculationManifest, snapshotNow = new Date()) => {
  const summary = featureData?.birthSummary || {};
  const divisionalCharts = buildDivisionalChartPreviews(featureData);
  const d1 = divisionalCharts.find((chart) => chart.division === 'D1');
  const d9 = divisionalCharts.find((chart) => chart.division === 'D9');
  const d1PlanetSigns = d1 ? planetSignsInChart(d1) : null;
  const d9PlanetSigns = d9 ? planetSignsInChart(d9) : null;
  const vargottamaByPlanet = d1PlanetSigns && d9PlanetSigns
    ? new Map(PLANET_NAMES.map((planet) => [planet, d1PlanetSigns.get(planet) === d9PlanetSigns.get(planet)]))
    : null;
  const baseCharaKarakas = featureData?.charaKarakas === undefined
    ? buildCharaKarakas(featureData?.planetaryPositions, featureData?.d1Chart ?? d1)
    : validateCharaKarakas(featureData.charaKarakas);
  const planetaryDignity = validateParashariDignityFacts(featureData?.planetaryDignity);
  const charaKarakas = planetaryDignity
    ? attachParashariDignityToCharaKarakas(baseCharaKarakas, planetaryDignity) || baseCharaKarakas
    : baseCharaKarakas;
  const planetaryCombustion = validateParashariCombustionFacts(
    featureData?.planetaryCombustion,
    featureData?.planetaryPositions,
  );
  const vimshottariDasha = buildVimshottariPreview(featureData?.vimshottariDasha, snapshotNow, featureData || {});
  const yoginiDasha = buildYoginiDashaPreview(featureData?.yoginiDasha, featureData?.planetaryPositions);
  const validatedAshtottariDasha = validateAshtottariDashaFacts(featureData?.ashtottariDasha);
  const ashtottariDasha = validatedAshtottariDasha?.status === 'available'
    ? {
      ...validatedAshtottariDasha,
      pratyantardashaRuleVersion: ASHTOTTARI_PRATYANTARDASHA_RULE_VERSION,
      birthMahadashaPratyantardashas: buildAshtottariPratyantardashaBreakdown(validatedAshtottariDasha.birthMahadashaLord),
    }
    : validatedAshtottariDasha;
  const charaDashaSequence = featureData?.vimshottariDasha
    ? validateParashariCharaDashaSignOrder(
      featureData?.charaDashaSequence,
      featureData?.birthSummary?.lagna?.signIndex ?? null,
    )
    : null;
  const dashaDatesAvailable = hasProfessionalEphemerisCertification(calculationManifest);
  const validatedTransitSnapshot = buildCurrentTransitSnapshot(featureData?.currentTransits);
  const transitHouseProjection = validatedTransitSnapshot
    ? buildWholeSignTransitHouseProjection(d1, featureData?.currentTransits)
    : null;
  const saturnMoonClassification = validatedTransitSnapshot
    ? buildCurrentSaturnMoonTransitClassification(d1, featureData?.currentTransits)
    : null;
  const currentTransitSnapshot = validatedTransitSnapshot ? {
    ...validatedTransitSnapshot,
    wholeSignHousePlacements: transitHouseProjection?.positions || null,
    wholeSignReferenceSigns: transitHouseProjection?.referenceSigns || null,
    saturnMoonClassification: saturnMoonClassification
      ? { ...saturnMoonClassification, label: formatSaturnMoonTransitClassification(saturnMoonClassification) }
      : null,
  } : null;
  const coordinates = summary.coordinates && Number.isFinite(summary.coordinates.latitude) && Number.isFinite(summary.coordinates.longitude)
    ? { latitude: summary.coordinates.latitude, longitude: summary.coordinates.longitude }
    : null;
  const reportCapabilitySnapshot = normalizeJyotishaReportCapabilitySnapshot(
    capabilitySnapshot || createJyotishaReportCapabilitySnapshot(),
  );
  const planetaryPositions = buildPlanetaryPositionPreviews(featureData?.planetaryPositions).map((planet) => ({
    ...planet,
    ...(vargottamaByPlanet?.has(planet.name) ? { vargottama: vargottamaByPlanet.get(planet.name) } : {}),
  }));
  return {
    status: 'partial',
    generatedAt,
    calculationMethod: engine?.calculationMethod || summary.calculationMethod || null,
    birth: {
      name: summary.name || null,
      gender: isKundaliGenderValue(summary.gender) ? summary.gender : null,
      originalDate: summary.birthDateOriginal || summary.birthDate || null,
      calendar: summary.birthDateCalendar || 'ad',
      gregorianDate: summary.birthDateGregorian || summary.birthDate || null,
      bikramSambatDate: summary.birthDateBikramSambat || null,
      conversionStatus: summary.birthDateConversionStatus || null,
      conversionSource: summary.birthDateConversionSource || null,
      localBirthTime: summary.localBirthTime || null,
      city: summary.city || null,
      country: summary.country || null,
      coordinates,
      timeZone: summary.timeZone || null,
      ayanamsha: summary.ayanamsha && typeof summary.ayanamsha === 'object'
        ? { name: summary.ayanamsha.name || null, degrees: Number.isFinite(summary.ayanamsha.degrees) ? summary.ayanamsha.degrees : null }
        : null,
      lagna: summary.lagna && typeof summary.lagna === 'object'
        ? { sign: summary.lagna.sign || null, degreeInSign: Number.isFinite(summary.lagna.degreeInSign) ? summary.lagna.degreeInSign : null, nakshatra: summary.lagna.nakshatra || null, pada: Number.isInteger(summary.lagna.pada) ? summary.lagna.pada : null }
        : null,
      moonRashi: summary.moonRashi || null,
      moonNakshatra: summary.moonNakshatra && typeof summary.moonNakshatra === 'object'
        ? { name: summary.moonNakshatra.name || null, pada: Number.isInteger(summary.moonNakshatra.pada) ? summary.moonNakshatra.pada : null }
        : null,
    },
    hasD1Chart: divisionalCharts.some((chart) => chart.division === 'D1'),
    divisionalCharts,
    divisionalChartAvailability: { count: divisionalCharts.length, total: VARGA_ORDER.length, complete: divisionalCharts.length === VARGA_ORDER.length },
    planetaryPositions,
    planetaryDignity,
    planetaryCombustion,
    vimshottariDasha,
    yoginiDasha,
    ashtottariDasha,
    charaDashaSequence,
    dashaDatesAvailable,
    charaKarakas,
    currentTransitSnapshot,
    ashtakavarga: buildAshtakavargaPreview(featureData?.ashtakavarga),
    unavailableFields: {
      en: `${JYOTISHA_REPORT_UNAVAILABLE_FIELDS.en} ${copy.spiritualityDisclosure.en}`,
      ne: `${JYOTISHA_REPORT_UNAVAILABLE_FIELDS.ne} ${copy.spiritualityDisclosure.ne}`,
    },
    reportCapabilitySnapshot,
    sectionAvailability: reportCapabilitySnapshot.sections.map((section) => {
      let status = section.capability === 'not_configured' ? 'not_configured' : 'not_returned';
      if (section.number === 1 && (summary.name || summary.birthDate || d1)) status = 'partial';
      if (section.number === 2 && divisionalCharts.length > 0) status = 'partial';
      if (section.number === 4 && (vimshottariDasha || yoginiDasha)) status = 'partial';
      if (section.number === 8 && (yoginiDasha || ashtottariDasha || charaDashaSequence)) status = 'partial';
      if (section.number === 7) status = currentTransitSnapshot ? 'partial' : (featureData?.currentTransits == null ? 'not_returned' : 'invalid_data');
      if (section.number === 10 && charaKarakas) status = 'partial';
      return { ...section, status };
    }),
    unavailableSections: reportCapabilitySnapshot.sections
      .filter((section) => section.number > 1)
      .map((section) => {
        let status = section.capability === 'not_configured' ? 'not_configured' : 'not_returned';
        if (section.number === 2 && divisionalCharts.length > 0) status = 'partial';
        if (section.number === 4 && (vimshottariDasha || yoginiDasha)) status = 'partial';
        if (section.number === 8 && (yoginiDasha || ashtottariDasha || charaDashaSequence)) status = 'partial';
        if (section.number === 7) status = currentTransitSnapshot ? 'partial' : (featureData?.currentTransits == null ? 'not_returned' : 'invalid_data');
        if (section.number === 10 && charaKarakas) status = 'partial';
        return { number: section.number, title: section.title, reason: section.reason, status };
      })
      .filter((section) => section.status !== 'partial'),
  };
};
