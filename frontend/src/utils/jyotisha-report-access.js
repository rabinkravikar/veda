import { getKundaliGenderLabel, isKundaliGenderValue } from '../../../shared/jyotisha-gender.js';

const hasValue = (value) => value !== undefined && value !== null && value !== '';

export const isAssignedReport = (report) => Boolean(report?.access && typeof report.access === 'object');

export const canViewReport = (report) => !isAssignedReport(report) || report.access.canView === true;

export const canDownloadReport = (report) => !isAssignedReport(report) || report.access.canDownload === true;
export const canPrintReport = (report) => !isAssignedReport(report) || report.access.canPrint === true;

export const shouldShowJyotishaReportView = (report, globalVisible) => (
  isAssignedReport(report) ? canViewReport(report) : globalVisible !== false
);

export const shouldShowJyotishaReportDownload = (report, globalVisible) => (
  isAssignedReport(report) ? canDownloadReport(report) : globalVisible !== false
);
export const shouldShowJyotishaReportPrint = (report, globalVisible) => (
  isAssignedReport(report) ? canPrintReport(report) : globalVisible !== false
);

export const hasVerifiedPremiumPredictionAccess = (access) => (
  access?.premiumPredictionOutlooks?.requiredEntitlement === 'premium'
  && typeof access?.premiumPredictionOutlooks?.available === 'boolean'
);

export const canViewPremiumPredictionOutlooks = (access) => (
  hasVerifiedPremiumPredictionAccess(access)
  && access.premiumPredictionOutlooks.available === true
);

export const selectAllowedReportLanguage = (requested, languageOptions, fallback = 'en') => (
  languageOptions.find((option) => option.value === requested)?.value || languageOptions[0]?.value || fallback
);

export function buildAssignedBirthSummaryModel(summary = {}) {
  const value = summary && typeof summary === 'object' ? summary : {};
  const dateLabel = [value.birthDateOriginal, value.birthDateCalendar?.toUpperCase()].filter(Boolean).join(' ');
  const conversionLabel = [value.birthDateConversionStatus, value.birthDateConversionSource].filter(Boolean).join(' · ');
  const birthplace = [value.city, value.country].filter(Boolean).join(', ');
  const details = [
    ['Name', value.name],
    ['Gender (user-provided)', isKundaliGenderValue(value.gender) ? getKundaliGenderLabel(value.gender, 'en') : ''],
    ['Selected DOB', dateLabel],
    ['Gregorian / AD', value.birthDateGregorian],
    ['Bikram Sambat / BS', value.birthDateBikramSambat],
    ['Local birth time', value.localBirthTime],
    ['Birthplace', birthplace],
    ['Latitude', value.coordinates?.latitude],
    ['Longitude', value.coordinates?.longitude],
    ['IANA timezone', value.timeZone],
    ['Date conversion', conversionLabel],
  ].filter(([, item]) => hasValue(item));
  const lagna = value.lagna || {};
  const lagnaDetails = [
    lagna.sign,
    Number.isFinite(lagna.degreeInSign) ? `${lagna.degreeInSign}°` : undefined,
    lagna.nakshatra,
    Number.isInteger(lagna.pada) ? `Pada ${lagna.pada}` : undefined,
  ].filter(hasValue);
  const moonDetails = [
    value.moonRashi,
    value.moonNakshatra?.name,
    Number.isInteger(value.moonNakshatra?.pada) ? `Pada ${value.moonNakshatra.pada}` : undefined,
  ].filter(hasValue);
  const ayanamsha = value.ayanamsha;
  const ayanamshaDetails = [ayanamsha?.name, Number.isFinite(ayanamsha?.degrees) ? `${ayanamsha.degrees}°` : undefined]
    .filter(hasValue);

  return { details, lagnaDetails, moonDetails, ayanamshaDetails };
}
