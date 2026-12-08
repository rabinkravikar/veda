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
  reportDate: { en: 'Preview date', ne: 'पूर्वावलोकन मिति' },
  name: { en: 'Name', ne: 'नाम' },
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
  graha: { en: 'Graha', ne: 'ग्रह' },
  longitude: { en: 'Longitude', ne: 'देशान्तर' },
  rashi: { en: 'Rashi', ne: 'राशि' },
  degree: { en: 'Degree in sign', ne: 'राशिमा अंश' },
  house: { en: 'Whole-sign house', ne: 'पूर्ण राशि भाव' },
  unavailableFields: { en: 'Not calculated or independently validated', ne: 'गणना वा स्वतन्त्र प्रमाणीकरण नभएका विवरण' },
  unavailableSections: { en: 'Other requested report sections · unavailable', ne: 'अन्य अनुरोधित प्रतिवेदन खण्डहरू · उपलब्ध छैनन्' },
  notProvided: { en: 'Not provided', ne: 'उपलब्ध गराइएको छैन' },
  includedInChartPreview: { en: 'Included in the chart preview below', ne: 'तलको कुण्डली पूर्वावलोकनमा समावेश छ' },
  outsideConverterRange: { en: 'Outside the supported converter range', ne: 'समर्थित मिति रूपान्तरण दायराबाहिर' },
  notReturned: { en: 'Not included in this result', ne: 'यस नतिजामा समावेश छैन' },
  sectionUnavailable: { en: 'Not configured', ne: 'सेटअप गरिएको छैन' },
  noPositions: { en: 'Planetary positions are not present in this saved result or are not available under the current server feature-access assignment.', ne: 'यस सुरक्षित नतिजामा ग्रह स्थिति छैन वा हालको सर्भर सुविधा-पहुँच व्यवस्थाअन्तर्गत उपलब्ध छैन।' },
  disclaimer: { en: 'This preview contains only values already returned by the server. It is not an ephemeris-certified report, personalized prediction, or advice. No PDF is generated.', ne: 'यो पूर्वावलोकनमा सर्भरबाट प्राप्त मानहरू मात्र छन्। यो प्रमाणित खगोलीय प्रतिवेदन, व्यक्तिगत भविष्यवाणी वा सल्लाह होइन। PDF बनाइएको छैन।' },
});

export const JYOTISHA_REPORT_UNAVAILABLE_SECTIONS = Object.freeze([
  { number: 2, title: { en: 'Sixteen divisional charts', ne: 'सोह्र वर्ग कुण्डली' }, reason: { en: 'The local calculator implements D1, D2, D3, D4, D7, D9, D10, and D12 only. D16, D20, D24, D27, D30, D40, D45, and D60 are not implemented.', ne: 'स्थानीय गणकमा D1, D2, D3, D4, D7, D9, D10 र D12 मात्र छन्। D16, D20, D24, D27, D30, D40, D45 र D60 कार्यान्वयन भएका छैनन्।' } },
  { number: 3, title: { en: 'Core life summary', ne: 'जीवनको मूल सारांश' }, reason: { en: 'No verified Atmakaraka or personalized life-summary interpretation is available.', ne: 'प्रमाणित आत्मकारक वा व्यक्तिगत जीवन-सारांश व्याख्या उपलब्ध छैन।' } },
  { number: 4, title: { en: 'Dasha timeline', ne: 'दशा समयरेखा' }, reason: { en: 'The local Vimshottari periods are not independently ephemeris-certified; complete requested timelines and additional systems are unavailable.', ne: 'स्थानीय विम्शोत्तरी अवधि स्वतन्त्र रूपमा प्रमाणित छैनन्; अनुरोधित पूर्ण समयरेखा र थप प्रणाली उपलब्ध छैनन्।' } },
  { number: 5, title: { en: 'Life story by age', ne: 'उमेरअनुसार जीवन-वृत्तान्त' }, reason: { en: 'Age-based life events, opportunities, or challenges are not generated.', ne: 'उमेरअनुसार जीवनका घटना, अवसर वा चुनौतीहरू उत्पन्न गरिँदैनन्।' } },
  { number: 6, title: { en: 'Future predictions', ne: 'भविष्यवाणी' }, reason: { en: 'Personalized career, health, relationship, finance, or annual forecasts are not generated.', ne: 'व्यक्तिगत करियर, स्वास्थ्य, सम्बन्ध, आर्थिक वा वार्षिक भविष्यवाणी उत्पन्न गरिँदैन।' } },
  { number: 7, title: { en: 'Planetary transits', ne: 'ग्रह गोचर' }, reason: { en: 'The app may show current positions only; verified transit windows and outcome predictions are unavailable.', ne: 'एपले हालका ग्रह स्थिति मात्र देखाउन सक्छ; प्रमाणित गोचर अवधि र परिणाम-आधारित भविष्यवाणी उपलब्ध छैन।' } },
  { number: 8, title: { en: 'Alternative Dasha systems', ne: 'वैकल्पिक दशा प्रणाली' }, reason: { en: 'Yogini, Ashtottari, Kalachakra, Jaimini Chara, and Tribhagi Dasha are not implemented.', ne: 'योगिनी, अष्टोत्तरी, कालचक्र, जैमिनी चर र त्रिभागी दशा कार्यान्वयन भएका छैनन्।' } },
  { number: 9, title: { en: 'Doshas, Yogas, and Ishta Devata', ne: 'दोष, योग र इष्टदेवता' }, reason: { en: 'Classical rules, exceptions, references, and remedy guidance have not been independently validated.', ne: 'शास्त्रीय नियम, अपवाद, सन्दर्भ र उपायसम्बन्धी मार्गदर्शन स्वतन्त्र रूपमा प्रमाणित गरिएको छैन।' } },
  { number: 10, title: { en: 'Jaimini Chara Karakas', ne: 'जैमिनी चर कारक' }, reason: { en: 'Seven-karaka calculations and their interpretations are not implemented.', ne: 'सात चर कारकको गणना र व्याख्या कार्यान्वयन भएका छैनन्।' } },
  { number: 11, title: { en: 'Action plan and remedies', ne: 'कार्ययोजना र उपाय' }, reason: { en: 'No source-reviewed, personalized remedy plan, mantra count, or gemstone guidance is generated.', ne: 'स्रोत-समीक्षित व्यक्तिगत उपाय योजना, मन्त्र जप संख्या वा रत्नसम्बन्धी मार्गदर्शन उत्पन्न गरिँदैन।' } },
]);

export const JYOTISHA_REPORT_UNAVAILABLE_FIELDS = Object.freeze({
  en: 'Planetary dignity, combustion/retrogression, vargottama, functional benefic/malefic status, validated strength, yogas, doshas, and independently certified interpretation are not available.',
  ne: 'ग्रहको दिग्निटी, अस्त/वक्री/वर्गोत्तम अवस्था, कार्यात्मक शुभ/अशुभ स्थिति, प्रमाणित ग्रहबल, योग, दोष र स्वतन्त्र रूपमा प्रमाणित व्याख्या उपलब्ध छैन।',
});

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

export const buildJyotishaReportPreview = (featureData, engine, generatedAt = new Date().toISOString()) => {
  const summary = featureData?.birthSummary || {};
  const coordinates = summary.coordinates && Number.isFinite(summary.coordinates.latitude) && Number.isFinite(summary.coordinates.longitude)
    ? { latitude: summary.coordinates.latitude, longitude: summary.coordinates.longitude }
    : null;
  const planetaryPositions = Array.isArray(featureData?.planetaryPositions)
    ? featureData.planetaryPositions.map((planet) => ({
      name: planet.name ?? null,
      longitude: Number.isFinite(planet.longitude) ? planet.longitude : null,
      sign: planet.sign ?? null,
      degreeInSign: Number.isFinite(planet.degreeInSign) ? planet.degreeInSign : null,
      nakshatra: planet.nakshatra ?? null,
      pada: Number.isInteger(planet.pada) ? planet.pada : null,
      house: Number.isInteger(planet.house) ? planet.house : null,
    }))
    : [];
  return {
    status: 'partial',
    generatedAt,
    calculationMethod: engine?.calculationMethod || summary.calculationMethod || null,
    birth: {
      name: summary.name || null,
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
    hasD1Chart: Boolean(featureData?.d1Chart),
    planetaryPositions,
    unavailableFields: JYOTISHA_REPORT_UNAVAILABLE_FIELDS,
    unavailableSections: JYOTISHA_REPORT_UNAVAILABLE_SECTIONS.map((section) => ({ ...section, status: 'not_configured' })),
  };
};
