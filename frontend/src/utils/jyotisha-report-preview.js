import {
  createJyotishaReportCapabilitySnapshot,
  JYOTISHA_REPORT_SECTION_CAPABILITIES,
  normalizeJyotishaReportCapabilitySnapshot,
} from '../../../shared/jyotisha-report-capabilities.js';
import { getAgeIndexedDashaTimeline } from './jyotisha-explorer-data.js';
import { hasProfessionalEphemerisCertification } from './jyotisha-certification.js';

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
  dashaTitle: { en: 'Vimshottari periods · local calculated values', ne: 'विम्शोत्तरी अवधि · स्थानीय गणना मान' },
  dashaBirthLord: { en: 'Birth Mahadasha lord', ne: 'जन्म महादशा स्वामी' },
  dashaBirthBalance: { en: 'Birth balance (years)', ne: 'जन्ममा बाँकी अवधि (वर्ष)' },
  dashaAtBirth: { en: 'Period at birth', ne: 'जन्मको समयको अवधि' },
  dashaCurrent: { en: 'Period at calculation time', ne: 'गणना समयको अवधि' },
  dashaUpcoming: { en: 'Returned Mahadasha sequence', ne: 'प्राप्त महादशा क्रम' },
  dashaTimelineLink: { en: 'Open the complete birth-to-age-120 nested timeline', ne: 'जन्मदेखि १२० वर्षसम्मको पूर्ण तहगत समयरेखा खोल्नुहोस्' },
  dashaMaha: { en: 'Mahadasha', ne: 'महादशा' },
  dashaAntar: { en: 'Antardasha', ne: 'अन्तर्दशा' },
  dashaPratyantar: { en: 'Pratyantardasha', ne: 'प्रत्यन्तर्दशा' },
  dashaRange: { en: 'Period boundary', ne: 'अवधि सीमा' },
  dashaDisclosure: { en: 'Dasha periods are server-returned timing values only. Exact date boundaries are shown only when the calculation manifest records professional-ephemeris certification. No life-event prediction is inferred; other Dasha systems are not included.', ne: 'दशा अवधि सर्भरबाट प्राप्त समय मान मात्र हुन्। गणना म्यानिफेस्टमा व्यावसायिक इफेमेरिस प्रमाणीकरण स्पष्ट रूपमा अभिलेख भएमा मात्र ठ्याक्कै मिति सीमा देखाइन्छ। कुनै जीवन-घटना भविष्यवाणी गरिएको छैन; अन्य दशा प्रणाली समावेश छैनन्।' },
  dashaDatesWithheld: { en: 'Exact Dasha date boundaries are hidden because this calculation is not independently ephemeris-certified.', ne: 'यो गणना स्वतन्त्र रूपमा इफेमेरिस प्रमाणित नभएकाले दशाका ठ्याक्कै मिति सीमाहरू लुकाइएका छन्।' },
  section7: { en: 'Section 7 · Current sidereal transit snapshot', ne: 'खण्ड ७ · हालको सायन गोचर स्न्यापसट' },
  transitAsOf: { en: 'Server calculation time', ne: 'सर्भर गणना समय' },
  transitDisclosure: { en: 'Current sidereal sky positions only, copied from the server-returned snapshot. The local Drik-style astronomical approximation is not ephemeris-certified. No transit windows, event timing, or personal outcome predictions are inferred.', ne: 'सर्भरबाट प्राप्त स्न्यापसटबाट लिइएका हालका सायन आकाशीय स्थिति मात्र। स्थानीय द्रिक-शैली खगोलीय अनुमान प्रमाणित इफेमेरिस होइन। कुनै गोचर अवधि, घटना समय वा व्यक्तिगत परिणाम भविष्यवाणी गरिएको छैन।' },
  invalidTransitData: { en: 'Returned transit data failed validation', ne: 'प्राप्त गोचर विवरण प्रमाणीकरणमा असफल भयो' },
  section10: { en: 'Section 10 · Jaimini Chara Karakas', ne: 'खण्ड १० · जैमिनी चर कारक' },
  charaKarakasTitle: { en: 'Seven Chara Karakas · numeric ranking only', ne: 'सात चर कारक · संख्यात्मक क्रम मात्र' },
  charaRole: { en: 'Karaka role', ne: 'कारक भूमिका' },
  charaLimitation: { en: 'Seven-graha convention: Sun through Saturn are ranked by descending sidereal longitude within their signs; Rahu and Ketu are excluded. Positions inherit the local astronomical approximation. This is a numeric role assignment only; dignity and interpretation are not generated.', ne: 'सात-ग्रह परम्परा: सूर्यदेखि शनिसम्मलाई आ-आफ्नो राशिभित्रको घट्दो सायन देशान्तरअनुसार क्रमबद्ध गरिएको छ; राहु र केतु समावेश छैनन्। स्थिति स्थानीय खगोलीय अनुमानमै आधारित छन्। यो संख्यात्मक भूमिका निर्धारण मात्र हो; गरिमा र व्याख्या उत्पन्न गरिएको छैन।' },
  selectVarga: { en: 'Select a returned chart', ne: 'प्राप्त कुण्डली छनोट गर्नुहोस्' },
  vargaCount: { en: 'chart layouts returned', ne: 'कुण्डली विन्यास प्राप्त' },
  vargaLimitation: { en: 'These are numeric sign/house layouts only. They inherit the local astronomical approximation; no divisional interpretation, varga-based Karaka or strength analysis, Vargottama strength claim, prediction, or advice is generated. Charts absent from this report were not returned under its current server-side feature access.', ne: 'यी संख्यात्मक राशि/भाव विन्यास मात्र हुन्। यी स्थानीय खगोलीय अनुमानमा आधारित छन्; वर्ग व्याख्या, वर्गमा आधारित कारक वा बल विश्लेषण, वर्गोत्तम बलसम्बन्धी दाबी, भविष्यवाणी वा सल्लाह उत्पन्न गरिएको छैन। यस प्रतिवेदनमा नभएका कुण्डली हालको सर्भर सुविधा-पहुँचअनुसार प्राप्त भएका थिएनन्।' },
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
  disclaimer: { en: 'This preview contains only values already returned by the server. The local planetary positions are approximate, not ephemeris-certified; numeric BAV/SAV is not a personalized prediction or advice. No PDF is generated.', ne: 'यो पूर्वावलोकनमा सर्भरबाट प्राप्त मानहरू मात्र छन्। स्थानीय ग्रहस्थिति अनुमानित छन्, प्रमाणित खगोलीय गणना होइनन्; संख्यात्मक BAV/SAV व्यक्तिगत भविष्यवाणी वा सल्लाह होइन। PDF बनाइएको छैन।' },
});

export const JYOTISHA_REPORT_UNAVAILABLE_SECTIONS = Object.freeze(
  JYOTISHA_REPORT_SECTION_CAPABILITIES
    .filter((section) => section.number > 1)
    .map(({ number, title, reason }) => ({ number, title, reason })),
);

export const JYOTISHA_REPORT_UNAVAILABLE_FIELDS = Object.freeze({
  en: 'Planetary dignity, combustion, functional benefic/malefic status, validated strength, yogas, doshas, and independently certified interpretation are not available. A Vargottama marker appears only when both validated D1 and D9 charts are returned; it only compares signs and is not a strength reading. Motion direction and daily speed are local 24-hour mean estimates, not ephemeris-certified statuses.',
  ne: 'ग्रहको दिग्निटी, अस्त, कार्यात्मक शुभ/अशुभ स्थिति, प्रमाणित ग्रहबल, योग, दोष र स्वतन्त्र रूपमा प्रमाणित व्याख्या उपलब्ध छैन। प्रमाणित D1 र D9 दुवै कुण्डली प्राप्त हुँदा मात्र वर्गोत्तम सूचक देखाइन्छ; यसले राशि मात्र तुलना गर्छ, ग्रहबलको व्याख्या होइन। गतिको दिशा र दैनिक गति स्थानीय २४ घण्टाको औसत अनुमान मात्र हुन्, प्रमाणित खगोलीय स्थिति होइनन्।',
});

const BAV_PLANETS = Object.freeze(['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn']);
const BAV_TOTALS = Object.freeze({ Sun: 48, Moon: 49, Mars: 39, Mercury: 54, Jupiter: 56, Venus: 52, Saturn: 39 });
const SARVA_TOTAL = 337;
const EXPECTED_RULE_VERSION = 'parashari-sign-based-bav-v1-house4-variant';
const VARGA_ORDER = Object.freeze(['D1', 'D2', 'D3', 'D4', 'D7', 'D9', 'D10', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60']);
const EXTENDED_VARGA_ORDER = Object.freeze(VARGA_ORDER.filter((division) => !['D1', 'D9', 'D10'].includes(division)));
const RASHI_NAMES = Object.freeze(['Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya', 'Tula', 'Vrischika', 'Dhanu', 'Makara', 'Kumbha', 'Meena']);
const PLANET_NAMES = Object.freeze(['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu']);
const NAKSHATRA_NAMES = Object.freeze(['Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha', 'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishtha', 'Shatabhisha', 'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati']);
const PLANETARY_POSITION_FIELDS = Object.freeze(['longitude', 'sign', 'degreeInSign', 'nakshatra', 'pada', 'house', 'motionDirection', 'dailyMotionDegPerDay']);
const INDEX_ROUNDING_TOLERANCE = 0.000006;
const POSITION_ROUNDING_TOLERANCE = 0.00051;
const CHARA_KARAKA_PLANETS = Object.freeze(['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn']);
const CHARA_KARAKA_ROLES = Object.freeze([
  { key: 'Atmakaraka', en: 'Atmakaraka (AK)', ne: 'आत्मकारक (AK)' },
  { key: 'Amatyakaraka', en: 'Amatyakaraka (AmK)', ne: 'अमात्यकारक (AmK)' },
  { key: 'Bhratrikaraka', en: 'Bhratrikaraka (BK)', ne: 'भ्रातृकारक (BK)' },
  { key: 'Matrikaraka', en: 'Matrikaraka (MK)', ne: 'मातृकारक (MK)' },
  { key: 'Putrakaraka', en: 'Putrakaraka (PuK)', ne: 'पुत्रकारक (PuK)' },
  { key: 'Gnatikaraka', en: 'Gnatikaraka (GK)', ne: 'ज्ञातिकारक (GK)' },
  { key: 'Darakaraka', en: 'Darakaraka (DK)', ne: 'दारकारक (DK)' },
]);
const DASHA_LORDS = new Set(['Ketu', 'Venus', 'Sun', 'Moon', 'Mars', 'Rahu', 'Jupiter', 'Saturn', 'Mercury']);

const TRANSIT_PLANETS = Object.freeze(['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu']);

const buildCurrentTransitSnapshot = (source) => {
  if (!source || typeof source.calculatedAt !== 'string' || !Array.isArray(source.positions) || source.positions.length !== TRANSIT_PLANETS.length) return null;
  const timestamp = Date.parse(source.calculatedAt);
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString() !== source.calculatedAt) return null;

  const byPlanet = new Map();
  for (const item of source.positions) {
    if (!item || !TRANSIT_PLANETS.includes(item.name) || byPlanet.has(item.name) || !Number.isFinite(item.longitude) || item.longitude < 0 || item.longitude >= 360) return null;
    const signIndex = Math.floor(item.longitude / 30);
    const expectedDegree = item.longitude - signIndex * 30;
    if (item.signIndex !== signIndex || item.sign !== RASHI_NAMES[signIndex] || !Number.isFinite(item.degreeInSign) || item.degreeInSign < 0 || item.degreeInSign >= 30 || Math.abs(item.degreeInSign - expectedDegree) > 0.00051) return null;
    byPlanet.set(item.name, {
      name: item.name,
      longitude: item.longitude,
      sign: RASHI_NAMES[signIndex],
      degreeInSign: item.degreeInSign,
    });
  }
  if (TRANSIT_PLANETS.some((name) => !byPlanet.has(name))) return null;
  return { calculatedAt: source.calculatedAt, positions: TRANSIT_PLANETS.map((name) => byPlanet.get(name)) };
};

const projectDivisionalChart = (source, expectedDivision) => {
  if (!source || source.division !== expectedDivision || !Array.isArray(source.houses) || source.houses.length !== 12) return null;
  const ascendantSignIndex = source.ascendantSignIndex;
  if (!Number.isInteger(ascendantSignIndex) || ascendantSignIndex < 0 || ascendantSignIndex > 11 || source.ascendantSign !== RASHI_NAMES[ascendantSignIndex]) return null;
  const houses = [];
  for (let index = 0; index < 12; index += 1) {
    const sourceHouse = source.houses[index];
    const signIndex = (ascendantSignIndex + index) % 12;
    if (sourceHouse?.house !== index + 1 || sourceHouse.signIndex !== signIndex || sourceHouse.sign !== RASHI_NAMES[signIndex] || sourceHouse.isLagna !== (index === 0)) return null;
    if (!Array.isArray(sourceHouse.planets) || !sourceHouse.planets.every((planet) => PLANET_NAMES.includes(planet)) || new Set(sourceHouse.planets).size !== sourceHouse.planets.length) return null;
    houses.push({ house: index + 1, signIndex, sign: RASHI_NAMES[signIndex], isLagna: index === 0, planets: [...sourceHouse.planets] });
  }
  const chartPlanets = houses.flatMap((house) => house.planets);
  if (chartPlanets.length !== PLANET_NAMES.length || PLANET_NAMES.some((planet) => chartPlanets.filter((found) => found === planet).length !== 1)) return null;
  return { division: expectedDivision, ascendantSignIndex, ascendantSign: RASHI_NAMES[ascendantSignIndex], houses };
};

const buildDivisionalChartPreviews = (featureData) => {
  const validByDivision = new Map();
  const add = (source, division) => {
    if (validByDivision.has(division)) return;
    const projected = projectDivisionalChart(source, division);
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

const planetHousesInChart = (chart) => new Map(
  chart.houses.flatMap((house) => house.planets.map((planet) => [planet, house.house])),
);

const buildCharaKarakasPreview = (source, d1Chart) => {
  if (!Array.isArray(source)) return null;
  const byPlanet = new Map();
  const d1Signs = d1Chart ? planetSignsInChart(d1Chart) : null;
  for (const item of source) {
    if (!CHARA_KARAKA_PLANETS.includes(item?.name)) continue;
    if (byPlanet.has(item.name) || !Number.isFinite(item.longitude) || item.longitude < 0 || item.longitude >= 360) return null;
    const signIndex = Math.floor(item.longitude / 30);
    if (item.sign !== RASHI_NAMES[signIndex]) return null;
    if (d1Signs && d1Signs.get(item.name) !== signIndex) return null;
    byPlanet.set(item.name, {
      planet: item.name,
      longitude: item.longitude,
      sign: RASHI_NAMES[signIndex],
      degreeInSign: Math.round((item.longitude - signIndex * 30) * 100000) / 100000,
      house: Number.isInteger(item.house) && item.house >= 1 && item.house <= 12 ? item.house : null,
    });
  }
  if (CHARA_KARAKA_PLANETS.some((planet) => !byPlanet.has(planet))) return null;

  const ordered = [...byPlanet.values()].sort((left, right) => right.degreeInSign - left.degreeInSign);
  if (ordered.some((item, index) => index > 0 && item.degreeInSign === ordered[index - 1].degreeInSign)) return null;
  const houses = d1Chart ? planetHousesInChart(d1Chart) : null;
  return ordered.map((item, index) => ({
    ...item,
    house: houses?.has(item.planet) ? houses.get(item.planet) : item.house,
    role: CHARA_KARAKA_ROLES[index],
  }));
};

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

const buildVimshottariPreview = (source) => {
  if (!source || !DASHA_LORDS.has(source.birthMahadashaLord) || !Number.isFinite(source.birthMahadashaBalanceYears) || source.birthMahadashaBalanceYears < 0 || source.birthMahadashaBalanceYears > 20) return null;
  const atBirth = projectDashaStack(source.atBirth);
  const current = source.current == null ? null : projectDashaStack(source.current);
  if (!atBirth || (source.current != null && !current) || atBirth.mahadasha.lord !== source.birthMahadashaLord) return null;
  if (!Array.isArray(source.upcomingMahadashas) || source.upcomingMahadashas.length > 4) return null;
  const upcomingMahadashas = source.upcomingMahadashas.map(projectDashaPeriod);
  if (upcomingMahadashas.some((period) => !period)) return null;
  for (let index = 1; index < upcomingMahadashas.length; index += 1) {
    if (upcomingMahadashas[index].startMs < upcomingMahadashas[index - 1].endMs) return null;
  }
  return {
    birthMahadashaLord: source.birthMahadashaLord,
    birthMahadashaBalanceYears: source.birthMahadashaBalanceYears,
    atBirth,
    current,
    upcomingMahadashas: upcomingMahadashas.map(({ lord, start, end }) => ({ lord, start, end })),
    ageIndexedTimelineAvailable: Boolean(getAgeIndexedDashaTimeline({ vimshottariDasha: source })),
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

export const buildJyotishaReportPreview = (featureData, engine, generatedAt = new Date().toISOString(), capabilitySnapshot, calculationManifest) => {
  const summary = featureData?.birthSummary || {};
  const divisionalCharts = buildDivisionalChartPreviews(featureData);
  const d1 = divisionalCharts.find((chart) => chart.division === 'D1');
  const d9 = divisionalCharts.find((chart) => chart.division === 'D9');
  const d1PlanetSigns = d1 ? planetSignsInChart(d1) : null;
  const d9PlanetSigns = d9 ? planetSignsInChart(d9) : null;
  const vargottamaByPlanet = d1PlanetSigns && d9PlanetSigns
    ? new Map(PLANET_NAMES.map((planet) => [planet, d1PlanetSigns.get(planet) === d9PlanetSigns.get(planet)]))
    : null;
  const charaKarakas = buildCharaKarakasPreview(featureData?.planetaryPositions, d1);
  const vimshottariDasha = buildVimshottariPreview(featureData?.vimshottariDasha);
  const dashaDatesAvailable = hasProfessionalEphemerisCertification(calculationManifest);
  const currentTransitSnapshot = buildCurrentTransitSnapshot(featureData?.currentTransits);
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
    vimshottariDasha,
    dashaDatesAvailable,
    charaKarakas,
    currentTransitSnapshot,
    ashtakavarga: buildAshtakavargaPreview(featureData?.ashtakavarga),
    unavailableFields: JYOTISHA_REPORT_UNAVAILABLE_FIELDS,
    reportCapabilitySnapshot,
    sectionAvailability: reportCapabilitySnapshot.sections.map((section) => {
      let status = section.capability === 'not_configured' ? 'not_configured' : 'not_returned';
      if (section.number === 1 && (summary.name || summary.birthDate || d1)) status = 'partial';
      if (section.number === 2 && divisionalCharts.length > 0) status = 'partial';
      if (section.number === 4 && vimshottariDasha) status = 'partial';
      if (section.number === 7) status = currentTransitSnapshot ? 'partial' : (featureData?.currentTransits == null ? 'not_returned' : 'invalid_data');
      if (section.number === 10 && charaKarakas) status = 'partial';
      return { ...section, status };
    }),
    unavailableSections: reportCapabilitySnapshot.sections
      .filter((section) => section.number > 1)
      .map((section) => {
        let status = section.capability === 'not_configured' ? 'not_configured' : 'not_returned';
        if (section.number === 2 && divisionalCharts.length > 0) status = 'partial';
        if (section.number === 4 && vimshottariDasha) status = 'partial';
        if (section.number === 7) status = currentTransitSnapshot ? 'partial' : (featureData?.currentTransits == null ? 'not_returned' : 'invalid_data');
        if (section.number === 10 && charaKarakas) status = 'partial';
        return { number: section.number, title: section.title, reason: section.reason, status };
      })
      .filter((section) => section.status !== 'partial'),
  };
};
