import { buildCharaKarakas } from '../../../shared/jyotisha-chara-karaka.js';
import { buildParashariDignityFacts } from '../../../shared/jyotisha-planetary-dignity.js';
import { buildParashariCombustionFacts, validateParashariCombustionFacts } from '../../../shared/jyotisha-combustion.js';
import { attachParashariDignityToCharaKarakas } from '../../../shared/jyotisha-chara-dignity.js';
import { isKundaliGenderValue } from '../../../shared/jyotisha-gender.js';

const BIRTH_FIELD_PATHS = Object.freeze({
  birthName: ['name'],
  birthGender: ['gender'],
  birthDateAd: ['birthDateGregorian', 'birthDate'],
  birthDateBs: ['birthDateBikramSambat'],
  birthTime: ['localBirthTime'],
  birthCountry: ['country'],
  birthPlace: ['city'],
  timezone: ['timeZone'],
  ayanamsha: ['ayanamsha'],
  lagna: ['lagna'],
  moonSign: ['moonRashi'],
  moonNakshatra: ['moonNakshatra'],
});
const PLANET_FIELD_PROPERTIES = Object.freeze({
  planetaryLongitude: 'longitude',
  planetarySign: 'sign',
  planetaryDegree: 'degreeInSign',
  planetaryHouse: 'house',
  planetaryNakshatra: 'nakshatra',
  planetaryPada: 'pada',
  planetaryMotionDirection: 'motionDirection',
  planetaryDailyMotion: 'dailyMotionDegPerDay',
});
const CHART_FIELD = /^chartD(1|2|3|4|7|9|10|12|16|20|24|27|30|40|45|60)$/;
export const JYOTISHA_REPORT_VIEW_FIELDS = Object.freeze(new Set([
  ...Object.keys(BIRTH_FIELD_PATHS), 'latitude', 'longitude',
  ...Object.keys(PLANET_FIELD_PROPERTIES),
  ...['D1', 'D2', 'D3', 'D4', 'D7', 'D9', 'D10', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60'].map((division) => `chart${division}`),
  'charaKarakas', 'planetaryDignity', 'planetaryCombustion', 'vimshottariDasha', 'ashtottariDasha', 'ashtakavarga', 'currentTransits', 'introductoryInterpretation', 'calculationMethod',
]));
export const isJyotishaReportViewField = (field) => JYOTISHA_REPORT_VIEW_FIELDS.has(field);
const getNested = (source, path) => path.split('.').reduce((value, key) => value && typeof value === 'object' ? value[key] : undefined, source);
const addNested = (target, path, value) => {
  const parts = path.split('.');
  let current = target;
  for (const part of parts.slice(0, -1)) current = current[part] ||= {};
  current[parts.at(-1)] = value;
};
const clone = (value) => value === undefined ? undefined : structuredClone(value);

export const projectAssignedJyotishaReportView = (source, assignment, template) => {
  const viewFields = new Set((assignment.viewFields || []).filter((field) => (template.viewFields || []).includes(field)));
  const templatePrintFields = Array.isArray(template.printFields) ? template.printFields : (template.pdfFields || []);
  const assignedPrintFields = Array.isArray(assignment.printFields) ? assignment.printFields : templatePrintFields;
  const canPrint = assignment.canPrint === true && template.permissions?.canPrint === true;
  const printFields = canPrint ? [...new Set(assignedPrintFields.filter((field) => templatePrintFields.includes(field)))] : [];
  const originalData = source.featureData || {};
  const featureData = {};
  const birthSummary = {};
  for (const [field, paths] of Object.entries(BIRTH_FIELD_PATHS)) {
    if (!viewFields.has(field)) continue;
    for (const path of paths) {
      const value = getNested(originalData.birthSummary, path);
      if (value !== undefined && (field !== 'birthGender' || isKundaliGenderValue(value))) {
        addNested(birthSummary, path, clone(value));
      }
    }
  }
  for (const field of ['latitude', 'longitude']) {
    if (!viewFields.has(field)) continue;
    const value = getNested(originalData.birthSummary, `coordinates.${field}`);
    if (value !== undefined) addNested(birthSummary, `coordinates.${field}`, clone(value));
  }
  if (Object.keys(birthSummary).length) featureData.birthSummary = birthSummary;

  for (const field of viewFields) {
    const chartMatch = CHART_FIELD.exec(field);
    if (!chartMatch) continue;
    const division = Number(chartMatch[1]);
    const directKey = division === 1 ? 'd1Chart' : division === 9 ? 'd9Chart' : division === 10 ? 'd10Chart' : null;
    if (directKey && originalData[directKey]) featureData[directKey] = clone(originalData[directKey]);
    else if (Array.isArray(originalData.extendedDivisionalCharts)) {
      const chart = originalData.extendedDivisionalCharts.find((item) => Number(String(item?.division || '').replace(/^D/i, '')) === division);
      if (chart) {
        if (!Array.isArray(featureData.extendedDivisionalCharts)) featureData.extendedDivisionalCharts = [];
        featureData.extendedDivisionalCharts.push(clone(chart));
      }
    }
  }

  const planetaryProperties = Object.entries(PLANET_FIELD_PROPERTIES)
    .filter(([field]) => viewFields.has(field))
    .map(([, property]) => property);
  if (planetaryProperties.length && Array.isArray(originalData.planetaryPositions)) {
    featureData.planetaryPositions = originalData.planetaryPositions.map((planet) => {
      const projected = {};
      if (planet?.name !== undefined) projected.name = planet.name;
      for (const property of planetaryProperties) if (planet?.[property] !== undefined) projected[property] = planet[property];
      return projected;
    });
  }
  const selectedDignity = viewFields.has('planetaryDignity')
    ? buildParashariDignityFacts(originalData.planetaryPositions)
    : null;
  const selectedCombustion = viewFields.has('planetaryCombustion')
    ? validateParashariCombustionFacts(buildParashariCombustionFacts(originalData.planetaryPositions), originalData.planetaryPositions)
    : null;
  if (viewFields.has('charaKarakas')) {
    const charaKarakas = buildCharaKarakas(originalData.planetaryPositions, originalData.d1Chart);
    const withDignity = charaKarakas && selectedDignity
      ? attachParashariDignityToCharaKarakas(charaKarakas, selectedDignity)
      : null;
    if (withDignity || charaKarakas) featureData.charaKarakas = withDignity || charaKarakas;
  }
  if (selectedDignity) featureData.planetaryDignity = selectedDignity;
  if (selectedCombustion) featureData.planetaryCombustion = selectedCombustion;
  for (const [field, dataKey] of [
    ['vimshottariDasha', 'vimshottariDasha'],
    ['ashtakavarga', 'ashtakavarga'],
    ['currentTransits', 'currentTransits'],
    ['introductoryInterpretation', 'introductoryInterpretation'],
  ]) {
    if (viewFields.has(field) && originalData[dataKey] !== undefined) featureData[dataKey] = clone(originalData[dataKey]);
  }
  if (viewFields.has('vimshottariDasha') && originalData.yoginiDasha !== undefined) {
    featureData.yoginiDasha = clone(originalData.yoginiDasha);
  }
  if (viewFields.has('ashtottariDasha') && originalData.ashtottariDasha !== undefined) {
    featureData.ashtottariDasha = clone(originalData.ashtottariDasha);
  }

  const birthName = viewFields.has('birthName') ? String(birthSummary.name || '').trim() : '';
  const engine = viewFields.has('calculationMethod') && source.engine?.calculationMethod
    ? { calculationMethod: source.engine.calculationMethod }
    : {};
  return {
    _id: source._id,
    title: birthName || 'Assigned Jyotisha report',
    chartLayout: source.chartLayout,
    ...(Object.keys(engine).length ? { engine } : {}),
    reportCapabilitySnapshot: source.reportCapabilitySnapshot,
    featureData,
    createdAt: source.createdAt,
    updatedAt: source.updatedAt,
    access: {
      canView: assignment.canView === true,
      canDownload: assignment.canDownload === true && template.permissions?.canDownload !== false,
      canPrint,
      languages: assignment.languages || [],
      templateId: template.templateId,
      templateVersion: template.version,
      templateName: template.name,
      viewFields: [...viewFields],
      printFields,
    },
  };
};
