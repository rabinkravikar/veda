export const JYOTISHA_REPORT_CAPABILITY_VERSION = 'jyotisha-report-capability-v13';

const sectionDefinitions = [
  {
    number: 1,
    key: 'birth_details_and_d1',
    capability: 'partial',
    title: { en: 'Birth details and D1 Kundali', ne: 'जन्म विवरण र D1 कुण्डली' },
    reason: {
      en: 'Returned birth details and D1 chart facts only; no personalized interpretation is generated. A separate BPHS Chapter 92 verse 2 combustion field may be included only when explicitly assigned for a recipient view or enabled for PDF; it reports numeric Sun-relative status only from approximate local positions.',
      ne: 'प्राप्त जन्म विवरण र D1 कुण्डलीका तथ्य मात्र; व्यक्तिगत व्याख्या उत्पन्न गरिँदैन। BPHS अध्याय ९२ श्लोक २ को छुट्टै अस्त क्षेत्र प्राप्तकर्ताको दृश्यमा स्पष्ट रूपमा तोकिएमा वा PDF का लागि सक्षम भएमा मात्र समावेश हुन सक्छ; यसले स्थानीय अनुमानित स्थितिबाट सूर्यसँगको संख्यात्मक स्थिति मात्र देखाउँछ।',
    },
  },
  {
    number: 2,
    key: 'divisional_chart_placements',
    capability: 'partial',
    title: { en: 'Sixteen divisional charts', ne: 'सोह्र वर्ग कुण्डली' },
    reason: {
      en: 'No valid divisional chart layout was returned in this saved report. The local calculator maps the requested vargas, but chart availability still follows current server-side feature access and the local astronomical approximation; interpretations are not generated.',
      ne: 'यस सुरक्षित प्रतिवेदनमा कुनै मान्य वर्ग कुण्डली विन्यास प्राप्त भएन। स्थानीय गणकले अनुरोधित वर्गहरू म्याप गर्छ, तर उपलब्धता हालको सर्भर सुविधा-पहुँच र स्थानीय खगोलीय अनुमानमा निर्भर हुन्छ; व्याख्या उत्पन्न गरिँदैन।',
    },
  },
  {
    number: 3,
    key: 'core_life_summary',
    capability: 'not_configured',
    title: { en: 'Core life summary', ne: 'जीवनको मूल सारांश' },
    reason: {
      en: 'No verified Atmakaraka or personalized life-summary interpretation is available.',
      ne: 'प्रमाणित आत्मकारक वा व्यक्तिगत जीवन-सारांश व्याख्या उपलब्ध छैन।',
    },
  },
  {
    number: 4,
    key: 'dasha_timeline',
    capability: 'partial',
    title: { en: 'Dasha timeline', ne: 'दशा समयरेखा' },
    reason: {
      en: "A validated local Vimshottari timeline and numeric Yogini birth sequence/balance/Antardasha lengths are shown only when returned under Dasha access. In the interactive explorer, limited source-linked career, education/learning, wealth/resource, family/home, travel/distant-residence, and relationship Dasha themes require existing server-confirmed premium access plus a consistent current Vimshottari stack and validated D1. Both current lords for the family/home, travel, and relationship themes must also have returned Rashi/Nakshatra/Pada facts. Only D1 Houses 2/4 activate family/home; no varga is used. Only D1 Houses 3/7/9/10 activate travel; no varga is used. Only D1 House 7 and the D1 seventh-from-Venus lordship/occupation links activate relationship; D9 is context only. D10 is context only for career; D2/D24 are optional context only for wealth/learning; Yogini remains numeric-only. No family status, parent health, property transaction, specific trip, destination, relocation, relationship status, marriage timing, event, result, or date is forecast; exact Yogini dates are unavailable.",
      ne: "दशा पहुँचअन्तर्गत प्राप्त भएमा मात्र मान्य स्थानीय विम्शोत्तरी समयरेखा र संख्यात्मक योगिनी जन्मक्रम/शेष/अन्तर्दशा अवधि देखाइन्छ। अन्तरक्रियात्मक एक्सप्लोररमा सीमित स्रोत-सन्दर्भित करियर, शिक्षा/अध्ययन, धन/स्रोत, परिवार/घर, यात्रा/विदेश-बसोबास र सम्बन्ध दशा विषयका लागि विद्यमान सर्भर-पुष्टि प्रिमियम पहुँच, सुसंगत हालको विम्शोत्तरी क्रम र मान्य D1 आवश्यक छन्। परिवार/घर, यात्रा र सम्बन्धका दुवै अवधि स्वामीका राशि/नक्षत्र/पाद तथ्य पनि प्राप्त हुनुपर्छ। D1 भाव २/४ ले मात्र परिवार/घर सक्रिय गर्छन्; त्यस विषयमा वर्ग कुण्डली प्रयोग हुँदैन। D1 भाव ३/७/९/१० ले मात्र यात्रा सक्रिय गर्छन्; त्यस विषयमा वर्ग कुण्डली प्रयोग हुँदैन। D1 भाव ७ र शुक्रबाट सातौँ D1 भावको स्वामित्व/स्थिति सम्बन्धले मात्र सम्बन्ध सक्रिय गर्छन्; D9 सन्दर्भ मात्र हो। करियरका लागि D10 सन्दर्भ मात्र; धन/अध्ययनका लागि D2/D24 वैकल्पिक सन्दर्भ मात्र; योगिनी संख्यात्मक विवरणमै सीमित छ। परिवारको अवस्था, अभिभावकको स्वास्थ्य, सम्पत्ति कारोबार, विशेष यात्रा, गन्तव्य, बसाइँसराइ, सम्बन्धको अवस्था, विवाह समय, घटना, नतिजा वा मिति भविष्यवाणी गरिँदैन; योगिनीका ठ्याक्कै मिति उपलब्ध छैनन्।",
    },
  },
  {
    number: 5,
    key: 'life_story_by_age',
    capability: 'not_configured',
    title: { en: 'Life story by age', ne: 'उमेरअनुसार जीवन-वृत्तान्त' },
    reason: {
      en: 'Age-based life events, opportunities, or challenges are not generated.',
      ne: 'उमेरअनुसार जीवनका घटना, अवसर वा चुनौतीहरू उत्पन्न गरिँदैनन्।',
    },
  },
  {
    number: 6,
    key: 'future_predictions',
    capability: 'not_configured',
    title: { en: 'Future predictions', ne: 'भविष्यवाणी' },
    reason: {
      en: "Full event-level career, health, family, relationship, finance, or annual forecasts are not generated. Separate limited, conditional, source-linked career, education/learning, wealth/resource, family/home, travel/distant-residence, and relationship Dasha themes may appear in the interactive explorer only with existing server-confirmed premium access and validated returned facts; they do not forecast a specific job, promotion, income result, family status, parent health, property transaction, trip, destination, relocation, relationship status, marriage timing, event, or date.",
      ne: "घटना-स्तरका पूर्ण करियर, स्वास्थ्य, परिवार, सम्बन्ध, आर्थिक वा वार्षिक भविष्यवाणी उत्पन्न गरिँदैनन्। अन्तरक्रियात्मक एक्सप्लोररमा छुट्टै सीमित, सशर्त, स्रोत-सन्दर्भित करियर, शिक्षा/अध्ययन, धन/स्रोत, परिवार/घर, यात्रा/विदेश-बसोबास र सम्बन्ध दशा विषय विद्यमान सर्भर-पुष्टि प्रिमियम पहुँच र मान्य प्राप्त तथ्य भएमा मात्र देखिन सक्छन्; तिनले विशेष जागिर, बढुवा, आय परिणाम, परिवारको अवस्था, अभिभावकको स्वास्थ्य, सम्पत्ति कारोबार, यात्रा, गन्तव्य, बसाइँसराइ, सम्बन्धको अवस्था, विवाह समय, घटना वा मिति भविष्यवाणी गर्दैनन्।",
    },
  },
  {
    number: 7,
    key: 'planetary_transits',
    capability: 'partial',
    title: { en: 'Planetary transits', ne: 'ग्रह गोचर' },
    reason: {
      en: 'A current sidereal-position snapshot is shown only when the server returns a canonical timestamp and all nine validated planetary positions. Where both the transit and daily-motion PDF fields are enabled, finite direction/speed values are shown as centered 24-hour estimates; they are approximate and can blur near stations. With validated D1 Moon and snapshot Saturn signs, a common Sade Sati/Dhaiya sign-count label is shown as position-only context. The local approximation is not ephemeris-certified; transit windows and personal outcome predictions are unavailable.',
      ne: 'सर्भरबाट प्रमाणित समयचिह्न र नौवटै मान्य ग्रहस्थिति प्राप्त हुँदा मात्र हालको सायन स्थिति स्न्यापसट देखाइन्छ। गोचर र दैनिक-गति PDF दुवै विकल्प सक्षम हुँदा मात्र प्राप्त भएका वैध दिशा/गति मान केन्द्रित २४-घण्टाका अनुमानका रूपमा देखाइन्छन्; ती अनुमानित हुन् र ग्रह स्थिर हुने समयनजिक अस्पष्ट हुन सक्छन्। मान्य D1 चन्द्र र स्न्यापसट शनिको राशिबाट सामान्य साढेसाती/ढैय्या राशि-गणना स्थिति मात्र देखाइन्छ। स्थानीय अनुमान प्रमाणित इफेमेरिस होइन; गोचर अवधि र व्यक्तिगत परिणाम भविष्यवाणी उपलब्ध छैन।',
    },
  },
  {
    number: 8,
    key: 'alternative_dasha_systems',
    capability: 'partial',
    title: { en: 'Alternative Dasha systems', ne: 'वैकल्पिक दशा प्रणाली' },
    reason: {
      en: 'Yogini numeric sequence/balance/Antardasha lengths, Ashtottari numeric sequence and nested Antardasha/Pratyantardasha durations, and BPHS Chapter 46 Chara Dasha 12-sign order only are available when returned under Dasha access. The Chara order starts at Lagna and follows the odd/even three-sign pada group of the 9th-house sign (verses 155–156, 167); period years and date boundaries are not calculated. Ashtottari applies the BPHS Chapter 46 verse 17 Rahu condition and a local longitude-fraction model for the special Uttara Ashadha/Abhijit/Shravana spans; verse 23 day/night-paksha and chart-conditional Moon/Mercury classifications are not evaluated. Exact dates, period results, and predictions are withheld; Kalachakra and Tribhagi remain unimplemented.',
      ne: 'दशा पहुँचअन्तर्गत प्राप्त भएमा मात्र योगिनीका संख्यात्मक क्रम/शेष/अन्तर्दशा अवधि, अष्टोत्तरीका संख्यात्मक क्रम र तहगत अन्तर्दशा/प्रत्यन्तर्दशा अवधि, तथा BPHS अध्याय ४६ को चर दशाको १२-राशि क्रम उपलब्ध हुन्छ। चर दशा लग्नबाट सुरु हुन्छ र ९औँ भावको राशिको बिजोड/जोड तीन-राशि पाद समूहअनुसार अघि वा उल्टो चल्छ (श्लोक १५५–१५६, १६७); अवधि-वर्ष र मिति सीमा गणना गरिँदैन। अष्टोत्तरीले BPHS अध्याय ४६ श्लोक १७ को राहु सर्त र उत्तराषाढा/अभिजित/श्रवणका विशेष खण्डका लागि स्थानीय देशान्तर-अंश मोडेल प्रयोग गर्छ; श्लोक २३ को पक्ष/दिन-रात र कुण्डलीअनुसार बदलिने चन्द्र/बुध वर्गीकरण मूल्याङ्कन गरिएको छैन। ठ्याक्कै मिति, अवधिफल र भविष्यवाणी रोकिएका छन्; कालचक्र र त्रिभागी अझै कार्यान्वयन भएका छैनन्।',
    },
  },
  {
    number: 9,
    key: 'yogas_doshas_ishta_devata',
    capability: 'not_configured',
    title: { en: 'Doshas, Yogas, and Ishta Devata', ne: 'दोष, योग र इष्टदेवता' },
    reason: {
      en: 'Classical rules, exceptions, references, and remedy guidance have not been independently validated.',
      ne: 'शास्त्रीय नियम, अपवाद, सन्दर्भ र उपायसम्बन्धी मार्गदर्शन स्वतन्त्र रूपमा प्रमाणित गरिएको छैन।',
    },
  },
  {
    number: 10,
    key: 'jaimini_chara_karakas',
    capability: 'partial',
    title: { en: 'Jaimini Chara Karakas', ne: 'जैमिनी चर कारक' },
    reason: {
      en: 'A validated numeric seven-graha ranking can be included in a recipient view or PDF only when that field is explicitly selected; all seven classical planetary longitudes must be returned consistently. When both the Chara Karaka and limited BPHS dignity fields are selected, the sign/degree category can be attached to each role; it is not an overall strength assessment. Divisional-chart assessment and interpretations remain unavailable.',
      ne: 'प्राप्तकर्ताको दृश्य वा PDF मा स्पष्ट रूपमा चयन गर्दा मात्र मान्य संख्यात्मक सात-ग्रह क्रम समावेश हुन्छ; सातवटै शास्त्रीय ग्रहका देशान्तर सुसंगत रूपमा प्राप्त हुनुपर्छ। चर कारक र सीमित BPHS गरिमा क्षेत्र दुवै चयन हुँदा प्रत्येक भूमिकासँग राशि/अंश वर्गीकरण जोड्न सकिन्छ; यो समग्र ग्रहबल मूल्याङ्कन होइन। वर्ग कुण्डली मूल्याङ्कन र व्याख्या उपलब्ध छैनन्।',
    },
  },
  {
    number: 11,
    key: 'action_plan_and_remedies',
    capability: 'not_configured',
    title: { en: 'Action plan and remedies', ne: 'कार्ययोजना र उपाय' },
    reason: {
      en: 'No personalized remedy plan or gemstone guidance is generated. A separate premium interactive-explorer reference lists BPHS Chapter 84 verses 17–20 mantra openings and counts only; it is not chart-selected or a practice recommendation. Chapter 84 verse 26 does not define a validated chart rule for its “ill-placed” condition. No full mantra, 40-day plan, ritual instructions, or outcome promise is generated.',
      ne: 'व्यक्तिगत उपाय योजना वा रत्नसम्बन्धी मार्गदर्शन उत्पन्न गरिँदैन। छुट्टै प्रिमियम अन्तरक्रियात्मक एक्सप्लोरर सन्दर्भमा BPHS अध्याय ८४ श्लोक १७–२० का मन्त्र आरम्भ र जप संख्या मात्र छन्; यो कुण्डलीबाट चयन गरिएको वा अभ्यास सिफारिस होइन। श्लोक २६ को “दुःस्थित” अवस्थाका लागि अध्यायले मान्य कुण्डली नियम दिँदैन। पूर्ण मन्त्र, ४०-दिने योजना, अनुष्ठान निर्देशन वा परिणामको प्रतिज्ञा उत्पन्न गरिँदैन।',
    },
  },
];

const SPIRITUALITY_CAPABILITY_SUFFIXES = Object.freeze({
  4: {
    en: 'A separate limited, source-linked dharma/spiritual-practice theme uses only D1 House 5 yantra/mantra or House 9 dharma/pilgrimage links and both current lords’ returned Rashi/Nakshatra/Pada facts; no varga, belief, initiation, spiritual attainment, specific practice, event, or outcome is inferred (BPHS Chapter 11, verses 6 and 10).',
    ne: 'छुट्टै सीमित, स्रोत-सन्दर्भित धर्म/आध्यात्मिक अभ्यास विषयले यन्त्र/मन्त्रका लागि D1 भाव ५ वा धर्म/तीर्थयात्राका लागि भाव ९ र दुवै हालका स्वामीका प्राप्त राशि/नक्षत्र/पाद तथ्य मात्र प्रयोग गर्छ; कुनै वर्ग कुण्डली, आस्था, दीक्षा, आध्यात्मिक उपलब्धि, विशेष अभ्यास, घटना वा परिणाम अनुमान गरिँदैन (BPHS अध्याय ११, श्लोक ६ र १०)।',
  },
  6: {
    en: 'Spiritual themes do not forecast belief, initiation, attainment, specific practice, a specific pilgrimage, event, result, or date.',
    ne: 'आध्यात्मिक विषयले आस्था, दीक्षा, उपलब्धि, विशेष अभ्यास, विशेष तीर्थयात्रा, घटना, नतिजा वा मिति भविष्यवाणी गर्दैनन्।',
  },
});

export const JYOTISHA_REPORT_SECTION_CAPABILITIES = Object.freeze(sectionDefinitions.map((section) => {
  const suffix = SPIRITUALITY_CAPABILITY_SUFFIXES[section.number];
  return Object.freeze({
    ...section,
    title: Object.freeze({ ...section.title }),
    reason: Object.freeze({
      en: suffix ? `${section.reason.en} ${suffix.en}` : section.reason.en,
      ne: suffix ? `${section.reason.ne} ${suffix.ne}` : section.reason.ne,
    }),
  });
}));

export const createJyotishaReportCapabilitySnapshot = () => ({
  version: JYOTISHA_REPORT_CAPABILITY_VERSION,
  sections: JYOTISHA_REPORT_SECTION_CAPABILITIES.map((section) => ({
    ...section,
    title: { ...section.title },
    reason: { ...section.reason },
  })),
});

// Capability labels and classifications are code-owned; stored or client-supplied copies are never authoritative.
export const normalizeJyotishaReportCapabilitySnapshot = (_snapshot) => createJyotishaReportCapabilitySnapshot();
