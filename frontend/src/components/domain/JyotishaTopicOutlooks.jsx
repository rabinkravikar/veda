import React from 'react';
import { localizeReportText } from '../../utils/jyotisha-report-preview.js';
import JyotishaPremiumPredictionNotice from './JyotishaPremiumPredictionNotice.jsx';
import { JYOTISHA_QUESTION_CHART_FACTOR_KEYS, JYOTISHA_QUESTION_DIVISIONS, JYOTISHA_QUESTION_TOPIC_KEYS, getAvailableJyotishaQuestionChartFactors, getJyotishaQuestionFactTargets, getVisibleJyotishaTopicCardKeys, routeJyotishaQuestion } from '../../utils/jyotisha-question-routing.js';

const COPY = Object.freeze({
  title: { en: 'Family, travel, dharma/spiritual practice, relationships, education, and wealth · premium-only conditional outlooks', ne: 'परिवार, यात्रा, धर्म/आध्यात्मिक अभ्यास, सम्बन्ध, शिक्षा र धन · प्रिमियम-मात्र सशर्त पठन' },
  intro: {
    en: 'These rule-based, non-AI themes appear only when the server confirms existing premium access and validated D1, current Vimshottari, and period-lord facts are returned. Family/home uses current-lord D1 House 2/4 links; travel uses House 3/7/9/10 links, and both require returned Rashi, Nakshatra, and Pada for each current lord. BPHS Chapter 11 associates those travel houses with journeys, travel, pilgrimage, and foreign residence. Relationship emphasis uses D1 House 7 and seventh-from-Venus links; D9 is context only. D24/D2 are optional learning/resource context and never independent Dasha triggers. No varga is used for family/home or travel, and no specific trip, destination, or move is forecast.',
    ne: 'यी नियममा आधारित, AI-विहीन विषयहरू सर्भरले विद्यमान प्रिमियम पहुँच पुष्टि गरेपछि र मान्य D1, हालको विम्शोत्तरी तथा अवधि स्वामीका तथ्य प्राप्त हुँदा मात्र देखिन्छन्। परिवार/घरमा हालका स्वामीका D1 भाव २/४ सम्बन्ध र यात्रामा भाव ३/७/९/१० सम्बन्ध प्रयोग हुन्छन्; दुवै विषयका लागि हरेक हालका स्वामीको प्राप्त राशि, नक्षत्र र पाद आवश्यक छन्। BPHS अध्याय ११ ले ती यात्रा-सम्बन्धी भावलाई क्रमशः यात्रा, तीर्थयात्रा र विदेश-बसोबाससँग जोड्छ। सम्बन्धमा D1 भाव ७ र शुक्रबाट सातौँ भावका सम्बन्ध प्रयोग हुन्छन्; D9 सन्दर्भ मात्र हो। D24/D2 अध्ययन/स्रोतका वैकल्पिक सन्दर्भ हुन्, स्वतन्त्र दशा सक्रियकर्ता होइनन्। परिवार/घर वा यात्राका लागि कुनै वर्ग कुण्डली प्रयोग हुँदैन र विशेष यात्रा, गन्तव्य वा बसाइँसराइको भविष्यवाणी गरिँदैन।',
  },
  spiritualityDisclosure: {
    en: 'Dharma/spiritual-practice emphasis requires returned Rashi, Nakshatra, and Pada for each current Dasha lord and only D1 House 5 links to yantra/mantra or House 9 links to dharma/pilgrimage. No varga, strength/aspect assessment, belief, initiation, spiritual attainment, specific practice, event, or outcome is inferred.',
    ne: 'धर्म/आध्यात्मिक अभ्यासको जोडका लागि प्रत्येक हालका दशा स्वामीको प्राप्त राशि, नक्षत्र र पाद तथा यन्त्र/मन्त्रसँग सम्बन्धित D1 भाव ५ वा धर्म/तीर्थयात्रासँग सम्बन्धित भाव ९ मात्र प्रयोग हुन्छन्। कुनै वर्ग कुण्डली, ग्रहबल/दृष्टि मूल्याङ्कन, आस्था, दीक्षा, आध्यात्मिक उपलब्धि, विशेष अभ्यास, घटना वा परिणाम अनुमान गरिँदैन।',
  },
  family: { en: 'Family and home · D1 second/fourth-house links', ne: 'परिवार र घर · D1 दोस्रो/चौथो-भाव सम्बन्ध' },
  travel: { en: 'Travel and distant residence · D1 third/seventh/ninth/tenth-house links', ne: 'यात्रा र टाढाको बसोबास · D1 तेस्रो/सातौँ/नवौँ/दशौँ-भाव सम्बन्ध' },
  spirituality: { en: 'Dharma and spiritual practice · D1 fifth/ninth-house links', ne: 'धर्म र आध्यात्मिक अभ्यास · D1 पाँचौँ/नवौँ-भाव सम्बन्ध' },
  relationship: { en: 'Relationships and partnership · D1 seventh-house links', ne: 'सम्बन्ध र साझेदारी · D1 सातौँ-भाव सम्बन्ध' },
  education: { en: 'Education and learning · D1 fifth-house link', ne: 'शिक्षा र अध्ययन · D1 पाँचौँ-भाव सम्बन्ध' },
  wealth: { en: 'Wealth and resources · D1 second/eleventh-house links', ne: 'धन र स्रोत · D1 दोस्रो/एघारौँ-भाव सम्बन्ध' },
  unavailable: { en: 'Unavailable for this report view', ne: 'यस प्रतिवेदन दृश्यमा उपलब्ध छैन' },
  returnedFacts: { en: 'Returned chart and Dasha facts', ne: 'प्राप्त कुण्डली तथा दशा तथ्य' },
  interpretation: { en: 'Conditional interpretation · D1 links only', ne: 'सशर्त व्याख्या · D1 सम्बन्ध मात्र' },
  periodFactors: { en: 'Mahadasha/Antardasha D1 factor check', ne: 'महादशा/अन्तर्दशा D1 कारक जाँच' },
  contextOnly: { en: 'Context only · not an independent trigger', ne: 'सन्दर्भ मात्र · स्वतन्त्र सक्रियकर्ता होइन' },
  context: { en: 'D1 activation rule', ne: 'D1 सक्रियता नियम' },
  varga: { en: 'Context only · divisional-chart evidence', ne: 'सन्दर्भ मात्र · वर्ग कुण्डली तथ्य' },
  career: { en: 'Career and work', ne: 'करियर र काम' },
  careerKarakas: { en: 'Atmakaraka / Amatyakaraka numeric evidence', ne: 'आत्मकारक / अमात्यकारक संख्यात्मक प्रमाण' },
  moonNakshatra: { en: 'Returned Moon Nakshatra reference', ne: 'प्राप्त चन्द्र नक्षत्र सन्दर्भ' },
  vimshottariCurrent: { en: 'Current returned Vimshottari stack', ne: 'प्राप्त हालको विम्शोत्तरी क्रम' },
  vimshottariNext: { en: 'Next returned Vimshottari Mahadasha lord', ne: 'प्राप्त अर्को विम्शोत्तरी महादशा स्वामी' },
  yoginiBirthFacts: { en: 'Yogini numeric birth-period facts', ne: 'योगिनीका जन्म-अवधिका संख्यात्मक तथ्य' },
  divisionalPlacements: { en: 'Returned divisional-chart placements', ne: 'प्राप्त वर्ग कुण्डली स्थिति' },
  returnedVarga: { en: 'Returned chart', ne: 'प्राप्त कुण्डली' },
  planetFacts: { en: 'Returned planet facts', ne: 'प्राप्त ग्रह तथ्य' },
  rashiFacts: { en: 'Returned Rashi/sign facts', ne: 'प्राप्त राशि तथ्य' },
  houseFacts: { en: 'Returned house/Bhava facts', ne: 'प्राप्त भाव तथ्य' },
  nakshatraFacts: { en: 'Returned Nakshatra facts', ne: 'प्राप्त नक्षत्र तथ्य' },
  padaFacts: { en: 'Returned Pada facts', ne: 'प्राप्त पाद तथ्य' },
  chartFactAccuracy: {
    en: 'These links use only the report’s strictly validated returned positions and chart cells. They show numeric/placement facts only; local astronomical calculations remain approximate and not ephemeris-certified. No traits, outcomes, advice, or timing are inferred.',
    ne: 'यी लिङ्कले प्रतिवेदनका कडा जाँचबाट मान्य प्राप्त ग्रहस्थिति र कुण्डली कोष मात्र प्रयोग गर्छन्। संख्यात्मक/स्थिति तथ्य मात्र देखाइन्छ; स्थानीय खगोलीय गणना अनुमानित र इफेमेरिसबाट प्रमाणित छैन। कुनै गुण, परिणाम, सल्लाह वा समय अनुमान गरिँदैन।',
  },
  chooseReturnedFact: { en: 'Choose a returned fact to open in the explorer:', ne: 'एक्सप्लोररमा खोल्न प्राप्त तथ्य छान्नुहोस्:' },
  planetLabel: { en: 'planet', ne: 'ग्रह' },
  rashiLabel: { en: 'Rashi', ne: 'राशि' },
  houseLabel: { en: 'House', ne: 'भाव' },
  nakshatraLabel: { en: 'Nakshatra', ne: 'नक्षत्र' },
  padaLabel: { en: 'Pada', ne: 'पाद' },
  openCurrentVimshottari: { en: 'Open current Vimshottari facts in the report', ne: 'प्रतिवेदनमा हालको विम्शोत्तरी तथ्य खोल्नुहोस्' },
  openYoginiBirthFacts: { en: 'Open numeric Yogini birth facts in the report', ne: 'प्रतिवेदनमा योगिनीका संख्यात्मक जन्म तथ्य खोल्नुहोस्' },
  openReturnedDivision: { en: 'Open this returned chart in the explorer', ne: 'एक्सप्लोररमा यो प्राप्त कुण्डली खोल्नुहोस्' },
  chooseReturnedDivision: { en: 'Choose a returned division to inspect its placements:', ne: 'स्थिति हेर्न प्राप्त वर्ग कुण्डली छान्नुहोस्:' },
  vimshottariAccuracy: {
    en: 'This is the returned current stack for its recorded calculation snapshot, not a live calendar update. The local ephemeris is approximate and not professionally certified; exact period dates remain withheld. No future period, event, or outcome is predicted.',
    ne: 'यो अभिलेखित गणना स्न्यापसटमा प्राप्त हालको क्रम हो, प्रत्यक्ष पात्रो अद्यावधिक होइन। स्थानीय इफेमेरिस अनुमानित छ र व्यावसायिक रूपमा प्रमाणित छैन; अवधिका ठ्याक्कै मिति लुकाइएका छन्। भविष्यको अवधि, घटना वा परिणाम भविष्यवाणी गरिँदैन।',
  },
  vimshottariNextAccuracy: {
    en: 'This names the next returned Mahadasha after the recorded current snapshot, not a live calendar update. The local ephemeris is approximate and not professionally certified; exact period boundaries remain hidden. No start date, event, or outcome is predicted.',
    ne: 'यसले अभिलेखित हालको स्न्यापसटपछि प्राप्त अर्को महादशाको नाम मात्र देखाउँछ, प्रत्यक्ष पात्रो अद्यावधिक होइन। स्थानीय इफेमेरिस अनुमानित र व्यावसायिक रूपमा प्रमाणित छैन; अवधिका ठ्याक्कै सीमा लुकाइएका छन्। सुरु मिति, घटना वा परिणामको भविष्यवाणी गरिँदैन।',
  },
  openNextVimshottari: { en: 'Open next returned Mahadasha facts in the report', ne: 'प्रतिवेदनमा प्राप्त अर्को महादशा तथ्य खोल्नुहोस्' },
  yoginiAccuracy: {
    en: 'This view contains only numeric, birth-anchored sequence, balance, and Antardasha facts. It does not establish a current Yogini timeline; no current period, future date, event, or outcome is inferred. The astronomical input remains uncertified.',
    ne: 'यस दृश्यमा जन्ममा आधारित क्रम, बाँकी अवधि र अन्तर्दशाका संख्यात्मक तथ्य मात्र छन्। यसले हालको योगिनी समयरेखा स्थापित गर्दैन; हालको अवधि, भविष्यको मिति, घटना वा परिणाम अनुमान गरिएको छैन। खगोलीय इनपुट प्रमाणित छैन।',
  },
  divisionalAccuracy: {
    en: 'Only divisions returned and validated for this report can be opened. Their underlying local astronomical calculations remain approximate and not ephemeris-certified; this link adds no interpretation or prediction.',
    ne: 'यस प्रतिवेदनका लागि प्राप्त र मान्य वर्ग कुण्डली मात्र खोल्न सकिन्छ। तिनका स्थानीय खगोलीय गणना अनुमानित र इफेमेरिसबाट प्रमाणित छैनन्; यो लिङ्कले कुनै व्याख्या वा भविष्यवाणी थप्दैन।',
  },
  questionTitle: { en: 'Route a question to an existing topic', ne: 'प्रश्नलाई विद्यमान विषयमा मिलाउनुहोस्' },
  questionLabel: { en: 'Ask one question about a supported theme', ne: 'समर्थित विषयबारे एउटा प्रश्न लेख्नुहोस्' },
  questionPlaceholder: { en: 'For example: What does my career outlook cover?', ne: 'उदाहरण: मेरो करियरको पठनले के समेट्छ?' },
  routeButton: { en: 'Check supported theme', ne: 'समर्थित विषय जाँच्नुहोस्' },
  routingDisclosure: { en: 'A fixed keyword list routes text locally in this browser. The question is not sent to a server or AI and does not change chart calculations.', ne: 'निश्चित शब्दसूचीले यही ब्राउजरमा प्रश्नको विषय मिलाउँछ। प्रश्न सर्भर वा AI मा पठाइँदैन र यसले कुण्डली गणना बदल्दैन।' },
  routeEmpty: { en: 'Enter a question to check its topic.', ne: 'विषय मिलाउन प्रश्न लेख्नुहोस्।' },
  routeSupported: { en: 'Matched existing topic:', ne: 'विद्यमान विषयसँग मिल्यो:' },
  routeSupportedFactor: { en: 'Matched returned chart evidence:', ne: 'प्राप्त कुण्डली प्रमाणसँग मिल्यो:' },
  routeSupportedLimit: { en: 'Only that topic’s existing conditional outlook is shown if its validated evidence is available. No event or date prediction is added.', ne: 'मान्य प्रमाण उपलब्ध भएमा त्यसै विषयको विद्यमान सशर्त पठन मात्र देखाइन्छ। कुनै घटना वा मितिको भविष्यवाणी थपिँदैन।' },
  factorDisclosure: { en: 'This opens only facts or chart placements already returned and validated for this report. It does not establish ephemeris accuracy or support a prediction.', ne: 'यसले यस प्रतिवेदनका लागि पहिले नै प्राप्त र मान्य तथ्य वा कुण्डली स्थिति मात्र खोल्छ। यसले इफेमेरिसको शुद्धता स्थापित गर्दैन वा भविष्यवाणीलाई समर्थन गर्दैन।' },
  routeAmbiguous: { en: 'This question matches more than one supported topic or evidence target. Choose what to focus on; none is selected automatically.', ne: 'यो प्रश्न एकभन्दा बढी समर्थित विषय वा प्रमाण लक्ष्यसँग मिल्छ। कुनमा केन्द्रित हुने छान्नुहोस्; कुनै पनि आफैँ चयन हुँदैन।' },
  routeUnsupportedScope: { en: 'This asks for a specific event, outcome, advice, or timing that these outlooks do not calculate. No such prediction is produced. If a broad topic matched, it can be opened below as conditional context only; it will not answer that specific request.', ne: 'यो पठनले गणना नगर्ने विशेष घटना, परिणाम, सल्लाह वा समय सोधिएको छ। यस्तो भविष्यवाणी बनाइँदैन। व्यापक विषय मिलेमा तल सशर्त सन्दर्भका रूपमा मात्र खोल्न सकिन्छ; यसले सो विशेष अनुरोधको उत्तर दिँदैन।' },
  routeFactorUnavailable: { en: 'The requested chart evidence cannot be opened from this report view.', ne: 'अनुरोधित कुण्डली प्रमाण यस प्रतिवेदन दृश्यबाट खोल्न सकिँदैन।' },
  routeUnavailableFactors: { en: 'Unavailable requested factors', ne: 'उपलब्ध नभएका अनुरोधित तत्त्वहरू' },
  routeNoValueInferred: { en: 'No value was inferred.', ne: 'कुनै मान अनुमान गरिएको छैन।' },
  routeChartInterpretationUnsupported: { en: 'This asks for a trait, meaning, cause, effect, or interpretation rather than a returned chart fact. Planetary strength and personal traits are not calculated or independently validated here; only returned numeric placements can be opened, and no interpretation is generated.', ne: 'यो प्राप्त कुण्डली तथ्यभन्दा गुण, अर्थ, कारण, प्रभाव वा व्याख्या सोध्छ। यहाँ ग्रहबल वा व्यक्तिगत गुण गणना वा स्वतन्त्र रूपमा प्रमाणित गरिएको छैन; प्राप्त संख्यात्मक स्थिति मात्र खोल्न सकिन्छ र कुनै व्याख्या बनाइँदैन।' },
  routeTimingReason: { en: 'For timing requests, exact Dasha dates and boundaries are withheld because the local Moon input and resulting Dasha timing have not been independently validated against a professional ephemeris. No event, outcome, or date is provided.', ne: 'समयसम्बन्धी अनुरोधमा स्थानीय चन्द्र इनपुट र त्यसबाट आएको दशा समय व्यावसायिक इफेमेरिससँग स्वतन्त्र रूपमा प्रमाणित नभएकाले दशाका ठ्याक्कै मिति र सीमा लुकाइएका छन्। कुनै घटना, परिणाम वा मिति दिइँदैन।' },
  nakshatraDivisionFacts: { en: 'Nakshatra in a returned divisional chart', ne: 'प्राप्त वर्ग कुण्डलीमा नक्षत्र' },
  padaDivisionFacts: { en: 'Pada in a returned divisional chart', ne: 'प्राप्त वर्ग कुण्डलीमा पाद' },
  routeCurrentYoginiUnavailable: { en: 'A current Yogini period is not calculated or returned in this report. Only birth-anchored numeric Yogini facts may be available; they do not identify the current period.', ne: 'यस प्रतिवेदनमा हालको योगिनी अवधि गणना वा प्राप्त गरिएको छैन। जन्ममा आधारित संख्यात्मक योगिनी तथ्य मात्र उपलब्ध हुन सक्छन्; तिनले हालको अवधि पहिचान गर्दैनन्।' },
  compatibilityUnavailable: { en: 'Kundali matching is factual only here. A complete, reproducible Ashtakoota/36-guna scoring convention has unresolved source-rule gaps, so no score or compatibility verdict is produced. Only returned chart facts can be compared; they do not establish compatibility.', ne: 'यहाँ कुण्डली मिलान तथ्यगत तुलना मात्र हो। पुनरुत्पादनयोग्य अष्टकूट/३६-गुण स्कोरिङ विधिमा स्रोत-नियमका अस्पष्टता बाँकी छन्, त्यसैले स्कोर वा अनुकूलता निष्कर्ष दिइँदैन। प्राप्त कुण्डली तथ्य मात्र तुलना गर्न सकिन्छ; तिनले अनुकूलता स्थापित गर्दैनन्।' },
  relationshipStatusUnavailable: { en: 'This asks for a personal relationship status or outcome, such as whether a relationship is healthy, harmonious, peaceful, or supportive; whether a partner is supportive; finding a partner, relationship improvement, fidelity, stability, separation, reconciliation/reunion, or whether an existing relationship has a future. The existing relationship outlook shows conditional chart evidence only; it does not determine a partner’s feelings, support, or fidelity, assess relationship quality, or predict whether you will find a partner or a relationship will improve, last, end, be restored, or have a future.', ne: 'यो व्यक्तिगत सम्बन्धको अवस्था वा नतिजा—जस्तै सम्बन्ध स्वस्थ, सद्भावपूर्ण, शान्त वा सहयोगी छ कि छैन; साथी सहयोगी छ कि छैन; जीवनसाथी भेटिने, सम्बन्धमा सुधार, निष्ठा, स्थिरता, छुट्टिने अवस्था, मेलमिलाप/पुनर्मिलन वा हालको सम्बन्धको भविष्य—बारे हो। विद्यमान सम्बन्ध पठनले सर्तयुक्त कुण्डली प्रमाण मात्र देखाउँछ; यसले साथीको भावना, साथ वा निष्ठा निर्धारण गर्दैन, सम्बन्धको गुणस्तर मूल्याङ्कन गर्दैन वा जीवनसाथी भेटिने तथा सम्बन्धमा सुधार हुने, टिक्ने, टुट्ने, पुनःस्थापित हुने वा सम्बन्धको भविष्य कस्तो हुन्छ भन्ने भविष्यवाणी गर्दैन।' },
  familyHomeOutcomeUnavailable: { en: 'This asks for a personal family or home result, such as family well-being or support/approval, starting a family/having children, or affording, buying, receiving, or building a home. The existing family card shows only limited conditional D1 second/fourth-house links; strength and Dasha timing are not independently validated, so it cannot determine family support, formation, or personal family/home outcomes.', ne: 'यो परिवार वा घरसम्बन्धी व्यक्तिगत नतिजा—जस्तै परिवारको सुखस्थिति वा परिवारको साथ/स्वीकृति, परिवार सुरु गर्ने/सन्तान हुने, वा घर किन्न सक्ने आर्थिक क्षमता, घर पाउने/किन्ने/बनाउने—बारे हो। विद्यमान परिवार कार्डले सीमित सशर्त D1 भाव २/४ सम्बन्ध मात्र देखाउँछ; ग्रहबल र दशा समय स्वतन्त्र रूपमा प्रमाणित छैनन्, त्यसैले परिवारबाट साथ/स्वीकृतिको नतिजा, परिवार विस्तार वा व्यक्तिगत परिवार/घरको परिणाम निर्धारण गर्दैन।' },
  travelOutcomeUnavailable: { en: 'This asks for a personal travel status or outcome, such as how current or recent travel has been going or whether a particular trip will succeed or be safe. The existing travel outlook shows only limited conditional D1 house 3/7/9/10 links; it does not assess current or recent personal travel or a specific trip, destination, or safety, so no personal travel result is concluded.', ne: 'यो व्यक्तिगत यात्रा-अवस्था वा नतिजाबारे सोध्छ—जस्तै हालको वा पछिल्लो यात्रा कस्तो भइरहेको छ, वा कुनै विशेष यात्रा सफल वा सुरक्षित हुन्छ कि हुँदैन। विद्यमान यात्रा पठनले सीमित सशर्त D1 भाव ३/७/९/१० सम्बन्ध मात्र देखाउँछ; यसले हालको वा पछिल्लो व्यक्तिगत यात्रा, कुनै विशेष यात्रा, गन्तव्य वा सुरक्षाको मूल्याङ्कन गर्दैन, त्यसैले व्यक्तिगत यात्राको नतिजा निष्कर्ष निकालिँदैन।' },
  spiritualOutcomeUnavailable: { en: 'This asks whether your spiritual practice is progressing, succeeding, or producing attainment. The current outlook checks only limited returned D1/Dasha theme links; it does not assess personal practice, spiritual progress, realization, or attainment. No personal outcome is produced.', ne: 'यो तपाईंको आध्यात्मिक अभ्यास प्रगति वा सफल भइरहेको छ, वा उपलब्धि दिइरहेको छ कि भनेर सोध्छ। हालको पठनले प्राप्त D1/दशाका सीमित विषयगत सम्बन्ध मात्र जाँच्छ; व्यक्तिगत अभ्यास, आध्यात्मिक प्रगति, अनुभूति वा उपलब्धिको मूल्याङ्कन गर्दैन। कुनै व्यक्तिगत परिणाम दिइँदैन।' },
  topicOutcomeUnavailable: { en: 'This asks for a personal academic result or personal/household financial status, such as study progress or academic performance, exam success, admission, income growth, financial security or sufficiency, wealth gains, or asset loss. The existing cards show only limited conditional D1/Dasha links; required strength and placement factors and reliable Dasha timing are not validated, so no conclusion is made about learning progress, academic performance, grades, admissions, income, financial security, wealth, or asset loss.', ne: 'यो व्यक्तिगत शैक्षिक नतिजा वा व्यक्तिगत/घरपरिवारको आर्थिक अवस्थाबारे—जस्तै पढाइको प्रगति वा शैक्षिक प्रदर्शन, परीक्षा सफलता, भर्ना, आम्दानी वृद्धि, आर्थिक सुरक्षा वा पर्याप्तता, धनलाभ वा सम्पत्ति गुम्ने सम्भावना—सोध्छ। विद्यमान कार्डले सीमित सशर्त D1/दशा सम्बन्ध मात्र देखाउँछन्; आवश्यक बल र स्थानसम्बन्धी कारक तथा भरपर्दो दशा समय निर्धारण प्रमाणित छैनन्, त्यसैले पढाइको प्रगति, शैक्षिक प्रदर्शन, ग्रेड, भर्ना, आम्दानी, आर्थिक सुरक्षा, धन वा सम्पत्ति गुम्ने नतिजाबारे निष्कर्ष दिइँदैन।' },
  personalHistoryUnavailable: { en: 'This asks about personal history, a past event, or how a real-life situation has been or turned out. Premium topic cards show only limited conditional chart themes; they cannot verify lived events or determine a person’s past or current status. No personal event or result is inferred.', ne: 'यो व्यक्तिगत इतिहास, विगतको घटना वा वास्तविक जीवनको कुनै अवस्था हाल वा विगतमा कस्तो रह्यो भन्ने सोध्छ। प्रिमियम विषय कार्डले सीमित सशर्त कुण्डली-विषयगत प्रमाण मात्र देखाउँछन्; तिनले जीवनमा घटेका घटना पुष्टि गर्न वा व्यक्तिको विगत/हालको अवस्था निर्धारण गर्न सक्दैनन्। कुनै व्यक्तिगत घटना वा नतिजा अनुमान गरिँदैन।' },
  routeUnsupported: { en: 'No existing supported topic matched this question. No interpretation was routed; choose a supported topic or browse the available themes.', ne: 'यो प्रश्न कुनै विद्यमान समर्थित विषयसँग मिलेन। कुनै व्याख्या मार्गित गरिएको छैन; समर्थित विषय छान्नुहोस् वा उपलब्ध विषयहरू हेर्नुहोस्।' },
  routeTooLong: { en: 'Keep the question to 500 characters or fewer so it can be checked locally.', ne: 'स्थानीय रूपमा जाँच्न प्रश्न ५०० अक्षर वा कम राख्नुहोस्।' },
  chooseBroadTheme: { en: 'Choose a broad theme to view its existing conditional evidence only:', ne: 'विद्यमान सशर्त प्रमाण मात्र हेर्न व्यापक विषय छान्नुहोस्:' },
  chooseSupportedTarget: { en: 'Choose one supported topic or returned evidence target; no choice is made automatically:', ne: 'एउटा समर्थित विषय वा प्राप्त प्रमाण लक्ष्य छान्नुहोस्; कुनै विकल्प आफैँ चयन हुँदैन:' },
  selectedTheme: { en: 'Selected broad theme:', ne: 'छानिएको व्यापक विषय:' },
  selectedEvidenceTarget: { en: 'Selected evidence target:', ne: 'छानिएको प्रमाण लक्ष्य:' },
  openCareer: { en: 'Open career evidence and outlook', ne: 'करियर प्रमाण र पठन खोल्नुहोस्' },
  openCareerKarakas: { en: 'Open returned Atmakaraka / Amatyakaraka numeric facts', ne: 'प्राप्त आत्मकारक / अमात्यकारक संख्यात्मक तथ्य खोल्नुहोस्' },
  openMoonNakshatra: { en: 'Open returned Moon Nakshatra in the explorer', ne: 'प्राप्त चन्द्र नक्षत्र एक्सप्लोररमा खोल्नुहोस्' },
  showAllThemes: { en: 'Show all supported topic outlooks', ne: 'सबै समर्थित विषय पठन देखाउनुहोस्' },
  sources: { en: 'Classical source references', ne: 'शास्त्रीय स्रोत सन्दर्भ' },
  remedyTitle: { en: 'BPHS Graha Shanti text reference · premium only', ne: 'BPHS ग्रहशान्ति पाठ-सन्दर्भ · प्रिमियम-मात्र' },
  remedyDisclosure: {
    en: 'BPHS Chapter 84 verses 17–20 list mantra opening words and japa counts; verse 26 says to worship a planet when it is “ill-placed,” but this chapter does not define a validated chart rule for that condition. This is a source reference only, not a personalized recommendation, full mantra, practice instruction, or outcome promise; no planet is selected from the chart. It does not provide a 40-day plan, gemstone advice, or ritual instructions.',
    ne: 'BPHS अध्याय ८४ का श्लोक १७–२० मा मन्त्रका आरम्भिक शब्द र जप संख्या छन्; श्लोक २६ ले “दुःस्थित” ग्रहको पूजा गर्न भन्छ, तर यस अध्यायले त्यस अवस्थाका लागि मान्य कुण्डली नियम दिँदैन। यो स्रोत-सन्दर्भ मात्र हो, व्यक्तिगत सिफारिस, पूर्ण मन्त्र, अभ्यास निर्देशन वा परिणामको प्रतिज्ञा होइन; कुण्डलीबाट कुनै ग्रह चयन गरिएको छैन। यसमा ४०-दिने योजना, रत्नको सल्लाह वा अनुष्ठान निर्देशन छैन।',
  },
  remedyPlanetHeader: { en: 'Planet', ne: 'ग्रह' },
  remedyOpeningHeader: { en: 'Mantra opening (not full text)', ne: 'मन्त्रको आरम्भ (पूर्ण पाठ होइन)' },
  remedyCountHeader: { en: 'Japa count stated in text', ne: 'पाठमा उल्लेखित जप संख्या' },
  remedySourcesLabel: { en: 'Sources', ne: 'स्रोतहरू' },
  remedyPrimarySource: { en: 'BPHS Chapter 84, verses 17–20 · Sanskrit and translation', ne: 'BPHS अध्याय ८४, श्लोक १७–२० · संस्कृत र अनुवाद' },
  remedyCrossSource: { en: 'Chapter 84 · independent translation and count mapping', ne: 'अध्याय ८४ · स्वतन्त्र अनुवाद र जप संख्या' },
});

const text = (value, language) => localizeReportText(value, language);
const routeMessageKey = (route) => {
  if (route.status === 'empty') return 'routeEmpty';
  if (route.status === 'supported' && !route.topicKeys?.length) return 'routeSupportedFactor';
  if (route.status === 'supported') return 'routeSupported';
  if (route.status === 'ambiguous') return 'routeAmbiguous';
  if (route.reason === 'compatibility_unavailable') return 'compatibilityUnavailable';
  if (route.reason === 'relationship_status_unavailable') return 'relationshipStatusUnavailable';
  if (route.reason === 'family_home_outcome_unavailable') return 'familyHomeOutcomeUnavailable';
  if (route.reason === 'travel_outcome_unavailable') return 'travelOutcomeUnavailable';
  if (route.reason === 'spiritual_outcome_unavailable') return 'spiritualOutcomeUnavailable';
  if (route.reason === 'topic_outcome_unavailable') return 'topicOutcomeUnavailable';
  if (route.reason === 'personal_history_unavailable') return 'personalHistoryUnavailable';
  if (route.reason === 'specific_outcome_or_timing') return 'routeUnsupportedScope';
  if (route.reason === 'chart_fact_interpretation_unsupported') return 'routeChartInterpretationUnsupported';
  if (route.reason === 'current_yogini_unavailable') return 'routeCurrentYoginiUnavailable';
  if (route.reason === 'chart_factor_unavailable') return 'routeFactorUnavailable';
  if (route.reason === 'question_too_long') return 'routeTooLong';
  return 'routeUnsupported';
};
const CHART_FACTOR_LABEL_KEYS = Object.freeze({
  career_karakas: 'careerKarakas',
  moon_nakshatra: 'moonNakshatra',
  vimshottari_current: 'vimshottariCurrent',
  vimshottari_next: 'vimshottariNext',
  yogini_birth_facts: 'yoginiBirthFacts',
  divisional_placements: 'divisionalPlacements',
  planet_facts: 'planetFacts',
  rashi_facts: 'rashiFacts',
  house_facts: 'houseFacts',
  nakshatra_facts: 'nakshatraFacts',
  pada_facts: 'padaFacts',
});
const factTargetLabel = (target, language) => {
  if (target.type === 'planet') return `${target.planet} · ${target.division}`;
  if (target.type === 'planet_field') {
    const fieldKey = target.field === 'rashi' ? 'rashiLabel' : target.field === 'house' ? 'houseLabel' : target.field === 'nakshatra' ? 'nakshatraLabel' : 'padaLabel';
    return `${target.planet} · ${text(COPY[fieldKey], language)} · ${target.division}`;
  }
  if (target.type === 'sign') return `${target.value} · ${target.division}`;
  if (target.type === 'house') return `${text(COPY.houseLabel, language)} ${target.value} · ${target.division}`;
  if (target.type === 'nakshatra') return `${target.value} · ${text(COPY.nakshatraLabel, language)}`;
  if (target.type === 'pada') return `${target.planet} · ${text(COPY.padaLabel, language)} ${target.value}`;
  return String(target.value || target.key || '');
};
const FACTOR_PLANET_NAMES = Object.freeze({ sun: 'Sun', moon: 'Moon', mars: 'Mars', mercury: 'Mercury', jupiter: 'Jupiter', venus: 'Venus', saturn: 'Saturn', rahu: 'Rahu', ketu: 'Ketu' });
const readableFactorName = (value) => String(value || '').split('_').map((part) => part ? `${part[0].toUpperCase()}${part.slice(1)}` : '').join(' ');
const unavailableChartFactorLabel = (key, language) => {
  if (key === 'nakshatra_in_divisional_chart') return text(COPY.nakshatraDivisionFacts, language);
  if (key === 'pada_in_divisional_chart') return text(COPY.padaDivisionFacts, language);
  const planetMatch = /^planet_([a-z]+)(?:_([a-z0-9]+))?$/.exec(String(key || ''));
  if (planetMatch && FACTOR_PLANET_NAMES[planetMatch[1]]) {
    const [, planetKey, fieldOrDivision] = planetMatch;
    const planet = FACTOR_PLANET_NAMES[planetKey];
    if (!fieldOrDivision) return `${planet} · ${text(COPY.planetFacts, language)}`;
    const fieldKey = { rashi: 'rashiLabel', house: 'houseLabel', nakshatra: 'nakshatraLabel', pada: 'padaLabel' }[fieldOrDivision];
    if (fieldKey) return `${planet} · ${text(COPY[fieldKey], language)}`;
    const division = fieldOrDivision.toUpperCase();
    if (JYOTISHA_QUESTION_DIVISIONS.includes(division)) return `${planet} · ${division}`;
  }
  if (key?.startsWith('rashi_')) return `${readableFactorName(key.slice(6))} · ${text(COPY.rashiLabel, language)}`;
  if (/^house_\d+$/.test(String(key || ''))) return `${text(COPY.houseLabel, language)} ${String(key).slice(6)}`;
  if (key?.startsWith('nakshatra_')) return `${readableFactorName(key.slice(10))} · ${text(COPY.nakshatraLabel, language)}`;
  if (/^pada_\d+$/.test(String(key || ''))) return `${text(COPY.padaLabel, language)} ${String(key).slice(5)}`;
  return String(key || '');
};
const chartFactorLabel = (key, language, factTargets = []) => {
  if (CHART_FACTOR_LABEL_KEYS[key]) return text(COPY[CHART_FACTOR_LABEL_KEYS[key]], language);
  const target = factTargets.find((item) => item.key === key);
  if (target) return factTargetLabel(target, language);
  if (key?.startsWith('varga_')) return `${text(COPY.returnedVarga, language)} ${key.slice(6).toUpperCase()}`;
  return unavailableChartFactorLabel(key, language);
};
const FACT_CATEGORY_TYPES = Object.freeze({
  planet_facts: 'planet', rashi_facts: 'sign', house_facts: 'house', nakshatra_facts: 'nakshatra', pada_facts: 'pada',
});
const getFactTargetsForFactor = (key, factTargets) => {
  const type = FACT_CATEGORY_TYPES[key];
  if (type) return factTargets.filter((target) => target.type === type && (type !== 'planet' || target.scope === 'profile'));
  return factTargets.filter((target) => target.key === key);
};
const GRAHA_SHANTI_REFERENCES = Object.freeze([
  { graha: { en: 'Sun', ne: 'सूर्य' }, opening: 'ākṛṣṇena', count: '7,000' },
  { graha: { en: 'Moon', ne: 'चन्द्र' }, opening: 'imaṃ devā', count: '11,000' },
  { graha: { en: 'Mars', ne: 'मङ्गल' }, opening: 'agnir mūrdhā', count: '10,000' },
  { graha: { en: 'Mercury', ne: 'बुध' }, opening: 'udbudhyasva', count: '9,000' },
  { graha: { en: 'Jupiter', ne: 'गुरु' }, opening: 'bṛhaspate', count: '19,000' },
  { graha: { en: 'Venus', ne: 'शुक्र' }, opening: 'annāt pariśrutaḥ', count: '16,000' },
  { graha: { en: 'Saturn', ne: 'शनि' }, opening: 'śaṃ no devīḥ', count: '23,000' },
  { graha: { en: 'Rahu', ne: 'राहु' }, opening: 'kayā naś citraḥ', count: '18,000' },
  { graha: { en: 'Ketu', ne: 'केतु' }, opening: 'ketuṃ kṛṇvan', count: '17,000' },
]);

function TopicCard({ outlook, title, language }) {
  return <article className="rounded-xl border border-gold-500/30 bg-white p-4" aria-label={text(title, language)}>
    <h4 className="font-semibold text-maroon-900">{text(title, language)}</h4>
    {outlook?.status === 'available' ? <>
      <p className="mt-2 text-xs leading-relaxed text-earth-800"><strong>{text(COPY.returnedFacts, language)}:</strong> {text(outlook.returnedFacts, language)}</p>
      <p className="mt-2 text-xs leading-relaxed text-earth-800"><strong>{text(COPY.interpretation, language)}:</strong> {text(outlook.interpretation, language)}</p>
      {outlook.periodFactors && <p className="mt-2 rounded-lg bg-ivory-100 p-2 text-[10px] leading-relaxed text-earth-700"><strong>{text(COPY.periodFactors, language)}:</strong> {text(outlook.periodFactors, language)}</p>}
      <p className="mt-2 text-[10px] leading-relaxed text-earth-700"><strong>{text(COPY.context, language)}:</strong> {text(outlook.d1Context, language)}</p>
      {outlook.divisionalContext && <p className="mt-2 text-[10px] leading-relaxed text-earth-700"><strong>{text(COPY.varga, language)}:</strong> {text(outlook.divisionalContext, language)}</p>}
      <p className="mt-2 border-t border-gold-500/20 pt-2 text-[10px] leading-relaxed text-earth-600">{text(outlook.disclosure, language)}</p>
      <div className="mt-3 border-t border-gold-500/20 pt-3">
        <p className="text-[10px] font-semibold text-earth-700">{text(COPY.sources, language)}</p>
        <ul className="mt-1 space-y-1">{outlook.sources.map((source) => <li key={`${source.url}-${source.label.en}`}>
          <a href={source.url} target="_blank" rel="noreferrer" className="text-[10px] text-maroon-800 underline decoration-dotted underline-offset-2">{text(source.label, language)}</a>
        </li>)}</ul>
      </div>
    </> : <p className="mt-2 rounded-lg bg-amber-50 p-3 text-xs leading-relaxed text-amber-950">{text(outlook?.reason || { en: 'Required validated chart, Dasha, or period-lord facts are unavailable.', ne: 'आवश्यक मान्य कुण्डली, दशा वा अवधि स्वामीका तथ्य उपलब्ध छैनन्।' }, language)} · {text(COPY.unavailable, language)}</p>}
  </article>;
}

export function JyotishaQuestionRouteNotice({ route, language, chartFactTargets = [] }) {
  const unavailableFactorLabels = route?.reason === 'chart_factor_unavailable'
    ? (Array.isArray(route.unavailableChartFactorKeys) ? route.unavailableChartFactorKeys : []).map((key) => chartFactorLabel(key, language, chartFactTargets))
    : [];
  return <>
    <p>{text(COPY[routeMessageKey(route)], language)} {route.status === 'supported' && <strong>{route.topicKeys[0] ? text(COPY[route.topicKeys[0]], language) : chartFactorLabel(route.chartFactorKeys?.[0], language, chartFactTargets)}</strong>}</p>
    {unavailableFactorLabels.length > 0 && <p className="mt-1"><strong>{text(COPY.routeUnavailableFactors, language)}:</strong> {unavailableFactorLabels.join(', ')}. {text(COPY.routeNoValueInferred, language)}</p>}
    {route.reason === 'specific_outcome_or_timing' && <p className="mt-1">{text(COPY.routeTimingReason, language)}</p>}
  </>;
}

export default function JyotishaTopicOutlooks({ outlooks, language = 'en_ne', premiumPredictionsAvailable = false, premiumPredictionAccessChecked = false, careerEvidence = null, currentMoonNakshatra = null, returnedDivisions = [], onOpenNakshatra = null, onOpenPlanet = null, onOpenSign = null, onOpenHouse = null, onOpenDivision = null }) {
  const [question, setQuestion] = React.useState('');
  const [questionRoute, setQuestionRoute] = React.useState(null);
  const [focusedTopicKey, setFocusedTopicKey] = React.useState(null);
  const [focusedChartFactorKey, setFocusedChartFactorKey] = React.useState(null);
  const chartFactNavigationAvailable = [onOpenPlanet, onOpenSign, onOpenHouse, onOpenNakshatra].every((callback) => typeof callback === 'function');
  const chartFactTargets = chartFactNavigationAvailable ? getJyotishaQuestionFactTargets(careerEvidence) : [];
  const availableChartFactors = getAvailableJyotishaQuestionChartFactors({ careerEvidence, currentMoonNakshatra: typeof onOpenNakshatra === 'function' ? currentMoonNakshatra : null, returnedDivisions, chartFactNavigationAvailable });
  const pratyantardashaContext = Object.values(outlooks || {}).find((outlook) => outlook?.status === 'available')?.pratyantardashaContext;
  const candidateKeys = (questionRoute?.topicKeys || []).filter((key) => JYOTISHA_QUESTION_TOPIC_KEYS.includes(key));
  const candidateChartFactorKeys = (questionRoute?.chartFactorKeys || []).filter((key) => JYOTISHA_QUESTION_CHART_FACTOR_KEYS.includes(key));
  const activeFactTargets = focusedChartFactorKey ? getFactTargetsForFactor(focusedChartFactorKey, chartFactTargets) : [];
  const candidateTargets = questionRoute?.status === 'ambiguous'
    ? [...candidateKeys.map((key) => ({ type: 'topic', key })), ...candidateChartFactorKeys.map((key) => ({ type: 'chart_factor', key }))]
    : questionRoute?.reason === 'specific_outcome_or_timing' ? candidateKeys.map((key) => ({ type: 'topic', key })) : [];
  const needsTargetChoice = candidateTargets.length > 0;
  const visibleTopicKeys = getVisibleJyotishaTopicCardKeys(questionRoute, focusedTopicKey);

  const selectTarget = (target) => {
    setFocusedTopicKey(target.type === 'topic' ? target.key : null);
    setFocusedChartFactorKey(target.type === 'chart_factor' ? target.key : null);
  };
  const handleRouteQuestion = (event) => {
    event.preventDefault();
    const nextRoute = routeJyotishaQuestion(question, { availableChartFactors });
    setQuestionRoute(nextRoute);
    setFocusedTopicKey(nextRoute.status === 'supported' && nextRoute.topicKeys.length === 1 ? nextRoute.topicKeys[0] : null);
    setFocusedChartFactorKey(nextRoute.status === 'supported' && nextRoute.chartFactorKeys?.length === 1 ? nextRoute.chartFactorKeys[0] : null);
  };
  const handleQuestionChange = (event) => {
    setQuestion(event.target.value);
    setQuestionRoute(null);
    setFocusedTopicKey(null);
    setFocusedChartFactorKey(null);
  };
  const showAllThemes = () => {
    setQuestion('');
    setQuestionRoute(null);
    setFocusedTopicKey(null);
    setFocusedChartFactorKey(null);
  };
  const openFactTarget = (target) => {
    if (target.type === 'planet' || target.type === 'planet_field' || target.type === 'pada') onOpenPlanet?.(target.planet || target.value, target.division);
    else if (target.type === 'sign') onOpenSign?.(target.value, target.division);
    else if (target.type === 'house') onOpenHouse?.(target.value, target.division);
    else if (target.type === 'nakshatra') onOpenNakshatra?.(target.value);
  };

  if (!premiumPredictionsAvailable) return <section id="jyotisha-topic-outlooks" className="rounded-xl border border-maroon-800/20 bg-ivory-50/80 p-4 sm:p-5" aria-label={text(COPY.title, language)}>
    <div className="mb-4"><h3 className="font-sacred text-xl font-bold text-maroon-900">{text(COPY.title, language)}</h3></div>
    <JyotishaPremiumPredictionNotice language={language} accessChecked={premiumPredictionAccessChecked} />
  </section>;

  return <section id="jyotisha-topic-outlooks" className="rounded-xl border border-maroon-800/20 bg-ivory-50/80 p-4 sm:p-5" aria-label={text(COPY.title, language)}>
    <div className="mb-4"><h3 className="font-sacred text-xl font-bold text-maroon-900">{text(COPY.title, language)}</h3><p className="mt-1 text-xs leading-relaxed text-earth-700">{text(COPY.intro, language)}</p></div>
    <p className="-mt-2 text-xs leading-relaxed text-earth-700">{text(COPY.spiritualityDisclosure, language)}</p>
    {pratyantardashaContext && <p className="text-[10px] leading-relaxed text-earth-700"><strong>{text(COPY.contextOnly, language)}:</strong> {text(pratyantardashaContext, language)}</p>}
    <form onSubmit={handleRouteQuestion} className="mt-3 rounded-lg border border-gold-500/25 bg-white p-3">
      <h4 className="text-sm font-semibold text-maroon-900">{text(COPY.questionTitle, language)}</h4>
      <label htmlFor="jyotisha-topic-question" className="mt-2 block text-xs font-semibold text-earth-800">{text(COPY.questionLabel, language)}</label>
      <textarea id="jyotisha-topic-question" value={question} onChange={handleQuestionChange} maxLength={500} rows={2} placeholder={text(COPY.questionPlaceholder, language)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm text-earth-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-maroon-700" />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="submit" className="min-h-[44px] rounded-lg bg-maroon-800 px-3 py-2 text-xs font-semibold text-white hover:bg-maroon-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon-700">{text(COPY.routeButton, language)}</button>
        {questionRoute && <button type="button" onClick={showAllThemes} className="min-h-[44px] rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-xs font-semibold text-maroon-800 hover:bg-gold-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-maroon-700">{text(COPY.showAllThemes, language)}</button>}
      </div>
      <p className="mt-2 text-[10px] leading-relaxed text-earth-600">{text(COPY.routingDisclosure, language)}</p>
      {questionRoute && <div role="status" aria-live="polite" className="mt-3 rounded-lg bg-ivory-100 p-3 text-xs leading-relaxed text-earth-800">
        <JyotishaQuestionRouteNotice route={questionRoute} language={language} chartFactTargets={chartFactTargets} />
        {questionRoute.status === 'supported' && questionRoute.topicKeys.length > 0 && <p className="mt-1">{text(COPY.routeSupportedLimit, language)}</p>}
        {questionRoute.status === 'supported' && questionRoute.chartFactorKeys?.length > 0 && <p className="mt-1">{text(COPY.factorDisclosure, language)}</p>}
        {questionRoute.status === 'supported' && activeFactTargets.length > 0 && <p className="mt-1">{text(COPY.chartFactAccuracy, language)}</p>}
        {questionRoute.reason === 'current_yogini_unavailable' && availableChartFactors.includes('yogini_birth_facts') && <p className="mt-2"><a href="#jyotisha-report-yogini" className="font-semibold text-maroon-800 underline decoration-dotted underline-offset-2">{text(COPY.openYoginiBirthFacts, language)}</a></p>}
        {questionRoute.status === 'unsupported' && questionRoute.reason === 'specific_outcome_or_timing' && <p className="mt-1">{text(COPY.chooseBroadTheme, language)}</p>}
        {questionRoute.status === 'ambiguous' && <p className="mt-1">{text(COPY.chooseSupportedTarget, language)}</p>}
        {needsTargetChoice && <div className="mt-2 flex flex-wrap gap-2">{candidateTargets.map((target) => {
          const selected = target.type === 'topic' ? focusedTopicKey === target.key : focusedChartFactorKey === target.key;
          const label = target.type === 'topic' ? text(COPY[target.key], language) : chartFactorLabel(target.key, language, chartFactTargets);
          return <button key={`${target.type}:${target.key}`} type="button" aria-pressed={selected} onClick={() => selectTarget(target)} className={`min-h-[44px] rounded-lg border border-gold-500/40 px-3 py-2 text-xs font-semibold text-maroon-800 hover:bg-gold-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-maroon-700 ${selected ? 'bg-gold-100' : 'bg-white'}`}>{label}</button>;
        })}</div>}
        {focusedTopicKey && questionRoute.status !== 'supported' && <p className="mt-2"><strong>{text(COPY.selectedTheme, language)}</strong> {text(COPY[focusedTopicKey], language)}</p>}
        {focusedChartFactorKey && questionRoute.status !== 'supported' && <p className="mt-2"><strong>{text(COPY.selectedEvidenceTarget, language)}</strong> {chartFactorLabel(focusedChartFactorKey, language, chartFactTargets)}</p>}
        {activeFactTargets.length > 0 && <div className="mt-2"><p>{text(COPY.chooseReturnedFact, language)}</p><div className="mt-2 flex flex-wrap gap-2">{activeFactTargets.map((target, index) => <a key={`${target.key}-${target.division}-${target.planet || target.value}-${index}`} href="#jyotisha-interactive-explorer" onClick={() => openFactTarget(target)} className="inline-flex min-h-[44px] items-center rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-xs font-semibold text-maroon-800 underline decoration-dotted underline-offset-2">{factTargetLabel(target, language)}</a>)}</div></div>}
        {focusedTopicKey === 'career' && <p className="mt-2"><a href="#jyotisha-career-evidence" className="font-semibold text-maroon-800 underline decoration-dotted underline-offset-2">{text(COPY.openCareer, language)}</a></p>}
        {focusedChartFactorKey === 'career_karakas' && <p className="mt-2"><a href="#career-evidence-karakas" className="font-semibold text-maroon-800 underline decoration-dotted underline-offset-2">{text(COPY.openCareerKarakas, language)}</a></p>}
        {focusedChartFactorKey === 'moon_nakshatra' && currentMoonNakshatra && typeof onOpenNakshatra === 'function' && <p className="mt-2"><a href="#jyotisha-interactive-explorer" onClick={() => onOpenNakshatra(currentMoonNakshatra)} className="font-semibold text-maroon-800 underline decoration-dotted underline-offset-2">{text(COPY.openMoonNakshatra, language)} · {currentMoonNakshatra}</a></p>}
        {focusedChartFactorKey === 'vimshottari_current' && <div className="mt-2"><p>{text(COPY.vimshottariAccuracy, language)}</p><a href="#jyotisha-report-vimshottari" className="mt-1 inline-block font-semibold text-maroon-800 underline decoration-dotted underline-offset-2">{text(COPY.openCurrentVimshottari, language)}</a></div>}
        {focusedChartFactorKey === 'vimshottari_next' && <div className="mt-2"><p>{text(COPY.vimshottariNextAccuracy, language)}</p><a href="#jyotisha-report-vimshottari" className="mt-1 inline-block font-semibold text-maroon-800 underline decoration-dotted underline-offset-2">{text(COPY.openNextVimshottari, language)}</a></div>}
        {focusedChartFactorKey === 'yogini_birth_facts' && <div className="mt-2"><p>{text(COPY.yoginiAccuracy, language)}</p><a href="#jyotisha-report-yogini" className="mt-1 inline-block font-semibold text-maroon-800 underline decoration-dotted underline-offset-2">{text(COPY.openYoginiBirthFacts, language)}</a></div>}
        {focusedChartFactorKey === 'divisional_placements' && <div className="mt-2"><p>{text(COPY.divisionalAccuracy, language)}</p><p className="mt-2">{text(COPY.chooseReturnedDivision, language)}</p><div className="mt-2 flex flex-wrap gap-2">{returnedDivisions.filter((division) => JYOTISHA_QUESTION_DIVISIONS.includes(division)).map((division) => <a key={division} href="#jyotisha-interactive-explorer" onClick={() => onOpenDivision?.(division)} className="inline-flex min-h-[44px] items-center rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-xs font-semibold text-maroon-800 underline decoration-dotted underline-offset-2">{division} · {text(COPY.openReturnedDivision, language)}</a>)}</div></div>}
        {focusedChartFactorKey?.startsWith('varga_') && (() => {
          const division = focusedChartFactorKey.slice(6).toUpperCase();
          return JYOTISHA_QUESTION_DIVISIONS.includes(division) && returnedDivisions.includes(division) && typeof onOpenDivision === 'function'
            ? <div className="mt-2"><p>{text(COPY.divisionalAccuracy, language)}</p><a href="#jyotisha-interactive-explorer" onClick={() => onOpenDivision(division)} className="mt-1 inline-block font-semibold text-maroon-800 underline decoration-dotted underline-offset-2">{text(COPY.openReturnedDivision, language)} · {division}</a></div>
            : null;
        })()}
      </div>}
    </form>
    <div className="grid gap-3 lg:grid-cols-2">
      {focusedTopicKey === 'career' && <article className="rounded-xl border border-gold-500/30 bg-white p-4 lg:col-span-2"><h4 className="font-semibold text-maroon-900">{text(COPY.career, language)}</h4><p className="mt-2 text-xs leading-relaxed text-earth-700">{text(COPY.routeSupportedLimit, language)}</p><a href="#jyotisha-career-evidence" className="mt-2 inline-block font-semibold text-maroon-800 underline decoration-dotted underline-offset-2">{text(COPY.openCareer, language)}</a></article>}
      {visibleTopicKeys.map((key) => <TopicCard key={key} outlook={outlooks?.[key]} title={COPY[key]} language={language} />)}
      {(!questionRoute || questionRoute.status === 'empty') && <aside className="rounded-xl border border-gold-500/30 bg-white p-4 lg:col-span-2" aria-label={text(COPY.remedyTitle, language)}>
        <h4 className="font-semibold text-maroon-900">{text(COPY.remedyTitle, language)}</h4>
        <p className="mt-2 text-xs leading-relaxed text-earth-700">{text(COPY.remedyDisclosure, language)}</p>
        <div className="mt-3 overflow-x-auto rounded-lg border border-gold-500/20">
          <table className="min-w-full border-collapse text-left text-xs">
            <caption className="sr-only">{text(COPY.remedyTitle, language)}</caption>
            <thead className="bg-ivory-100 text-earth-800"><tr>
              <th scope="col" className="px-3 py-2 font-semibold">{text(COPY.remedyPlanetHeader, language)}</th>
              <th scope="col" className="px-3 py-2 font-semibold">{text(COPY.remedyOpeningHeader, language)}</th>
              <th scope="col" className="px-3 py-2 font-semibold">{text(COPY.remedyCountHeader, language)}</th>
            </tr></thead>
            <tbody className="divide-y divide-gold-500/15">{GRAHA_SHANTI_REFERENCES.map((item) => <tr key={item.graha.en}>
              <td scope="row" className="px-3 py-2 font-medium text-earth-900">{text(item.graha, language)}</td>
              <td className="px-3 py-2 text-earth-800">{item.opening}</td>
              <td className="px-3 py-2 text-earth-800">{item.count}</td>
            </tr>)}</tbody>
          </table>
        </div>
        <p className="mt-3 text-[10px] font-semibold text-earth-700">{text(COPY.remedySourcesLabel, language)}</p>
        <ul className="mt-1 space-y-1 text-[10px]">
          <li><a href="https://enjoylearningsanskrit.com/scriptures/parashara/chapter-84/" target="_blank" rel="noreferrer" className="text-maroon-800 underline decoration-dotted underline-offset-2">{text(COPY.remedyPrimarySource, language)}</a></li>
          <li><a href="https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-84" target="_blank" rel="noreferrer" className="text-maroon-800 underline decoration-dotted underline-offset-2">{text(COPY.remedyCrossSource, language)}</a></li>
        </ul>
      </aside>}
    </div>
  </section>;
}
