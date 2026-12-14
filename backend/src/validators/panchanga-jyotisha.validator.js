import { z } from 'zod';
import { isValidGregorianDate, resolveKundaliBirthDate } from '../services/calendar.service.js';
import { validateTimeZone } from '../services/astronomy.service.js';
import { getIsoCountryName, isValidIsoCountryCode, verifyGeoNamesSelectionToken } from '../services/jyotisha-location.service.js';
import { JYOTISHA_FEATURES, JYOTISHA_PDF_CONTENT_DEFAULTS, JYOTISHA_PUBLIC_VISIBILITY_DEFAULTS } from '../services/jyotisha-config.service.js';
import { isJyotishaReportViewField } from '../services/jyotisha-report-projection.service.js';
import { KUNDALI_GENDER_VALUES } from '../../../shared/jyotisha-gender.js';

const validDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format').refine(
  isValidGregorianDate,
  'Enter a real Gregorian date'
);
const optionalQueryNumber = (minimum, maximum, label) => z.preprocess(
  (value) => value === '' || value === undefined ? undefined : value,
  z.coerce.number().finite().min(minimum, `${label} is below its supported range`).max(maximum, `${label} is above its supported range`).optional()
);
const optionalIsoCountryCode = z.preprocess(
  (value) => value === '' || value === undefined ? undefined : typeof value === 'string' ? value.trim().toUpperCase() : value,
  z.string().length(2).optional()
);
const queryLocationShape = {
  city: z.string().trim().min(1).max(100).optional(),
  country: z.string().trim().min(1).max(80).optional(),
  latitude: optionalQueryNumber(-90, 90, 'Latitude'),
  longitude: optionalQueryNumber(-180, 180, 'Longitude'),
  elevationMeters: optionalQueryNumber(-500, 9000, 'Elevation'),
  timeZone: z.string().trim().min(1).max(100).optional().refine((value) => !value || validateTimeZone(value), 'Choose a valid IANA timezone'),
};
const withCoordinatePair = (schema) => schema.superRefine((value, context) => {
  if ((value.latitude === undefined) !== (value.longitude === undefined)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['latitude'], message: 'Provide both latitude and longitude, or neither.' });
  }
});

export const panchangaQuerySchema = withCoordinatePair(z.object({
  date: validDate.optional(),
  ...queryLocationShape,
}).strict());

export const panchangaRangeQuerySchema = withCoordinatePair(z.object({
  startDate: validDate,
  endDate: validDate,
  ...queryLocationShape,
}).strict().superRefine((value, context) => {
  const start = Date.parse(`${value.startDate}T00:00:00Z`);
  const end = Date.parse(`${value.endDate}T00:00:00Z`);
  const days = Math.floor((end - start) / 86400000) + 1;
  if (days < 1) context.addIssue({ code: z.ZodIssueCode.custom, path: ['endDate'], message: 'End date must not precede start date.' });
  if (days > 366) context.addIssue({ code: z.ZodIssueCode.custom, path: ['endDate'], message: 'A calendar request may contain at most 366 days.' });
}));

export const calendarEventsQuerySchema = z.object({
  startDate: validDate.optional(),
  endDate: validDate.optional(),
  observance: z.enum(['Ekadashi', 'Purnima', 'Amavasya', 'Sankranti', 'Chaturthi', 'Pradosh', 'Shivaratri', 'Vrata', 'Muhurta', 'Festival']).optional(),
}).strict().superRefine((value, context) => {
  if (value.startDate && value.endDate && value.endDate < value.startDate) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['endDate'], message: 'End date must not precede start date.' });
  }
});

const manualBirthLocation = (value) => ({
  schemaVersion: 1,
  source: value.birthLocationMode === 'manual' ? 'manual' : 'legacy_unverified',
  verified: false,
  provider: null,
  providerRecordId: null,
  countryCode: value.birthCountryCode || null,
  countryName: value.birthCountryCode ? (getIsoCountryName(value.birthCountryCode) || value.birthCountry) : value.birthCountry,
  locality: value.birthCity,
  administrativeRegion: value.birthRegion || '',
  administrativeSubregion: value.birthSubregion || '',
  latitude: value.latitude,
  longitude: value.longitude,
  elevationMeters: value.elevationMeters ?? null,
  elevationSource: value.birthLocationMode === 'manual' ? 'user_entered' : 'legacy_field_value_unverified',
  timeZone: value.timeZone,
});

export const jyotishaCalculateSchema = z.object({
  name: z.string().trim().max(80).optional().default(''),
  gender: z.preprocess((value) => value === '' || value === undefined ? undefined : value,
    z.enum([...KUNDALI_GENDER_VALUES]).optional()),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter the selected birth date in YYYY-MM-DD format'),
  birthDateCalendar: z.enum(['ad', 'bs']).optional().default('ad'),
  exactBirthTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/, 'Enter local birth time as HH:mm or HH:mm:ss'),
  birthCountry: z.string().trim().min(1).max(80),
  birthCountryCode: optionalIsoCountryCode,
  birthCity: z.string().trim().min(1).max(100),
  birthRegion: z.string().trim().max(120).optional().default(''),
  birthSubregion: z.string().trim().max(120).optional().default(''),
  birthLocationMode: z.enum(['manual', 'verified']).optional(),
  birthLocationToken: z.string().max(4096).optional(),
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  elevationMeters: z.number().finite().min(-500).max(9000).optional().default(0),
  timeZone: z.string().trim().min(1).max(100).refine(validateTimeZone, 'Choose a valid IANA timezone'),
  chartLayout: z.enum(['north_indian', 'south_indian']).optional().default('north_indian'),
}).strict().superRefine((value, context) => {
  if (value.birthLocationMode === 'manual') {
    if (!value.birthCountryCode || !isValidIsoCountryCode(value.birthCountryCode)) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['birthCountryCode'], message: 'Choose a valid ISO country before entering a manual location.' });
    }
    if (value.birthLocationToken) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['birthLocationToken'], message: 'Manual locations cannot include a provider verification token.' });
    }
  }
  if (value.birthLocationMode === 'verified') {
    const selection = verifyGeoNamesSelectionToken(value.birthLocationToken);
    if (!selection) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['birthLocationToken'], message: 'Choose a current GeoNames place suggestion or enter the location manually.' });
    } else if (selection.countryCode !== value.birthCountryCode) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['birthCountryCode'], message: 'The selected place must belong to the selected country.' });
    }
  } else if (value.birthLocationToken) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['birthLocationToken'], message: 'A provider token is accepted only for a verified selection.' });
  }
  if (value.birthCountryCode && !isValidIsoCountryCode(value.birthCountryCode)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['birthCountryCode'], message: 'Choose a valid ISO country code.' });
  }
  if (!['ad', 'bs'].includes(value.birthDateCalendar)) return;
  try { resolveKundaliBirthDate(value.dateOfBirth, value.birthDateCalendar); }
  catch (error) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['dateOfBirth'], message: error.message });
  }
}).transform((value, context) => {
  const birthDateConversion = resolveKundaliBirthDate(value.dateOfBirth, value.birthDateCalendar);
  const selection = value.birthLocationMode === 'verified'
    ? verifyGeoNamesSelectionToken(value.birthLocationToken)
    : null;
  if (value.birthLocationMode === 'verified' && !selection) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['birthLocationToken'], message: 'The verified location token is invalid.' });
    return z.NEVER;
  }

  const canonical = selection ? {
    ...value,
    birthCountry: selection.countryName,
    birthCountryCode: selection.countryCode,
    birthCity: selection.name,
    birthRegion: selection.administrativeRegion || '',
    birthSubregion: selection.administrativeSubregion || '',
    latitude: selection.latitude,
    longitude: selection.longitude,
    elevationMeters: selection.elevationMeters ?? 0,
    timeZone: selection.timeZone,
  } : {
    ...value,
    birthCountry: value.birthLocationMode === 'manual' && value.birthCountryCode
      ? (getIsoCountryName(value.birthCountryCode) || value.birthCountry)
      : value.birthCountry,
  };

  const birthLocation = selection ? {
    schemaVersion: 1,
    source: 'geonames',
    verified: true,
    provider: 'GeoNames',
    providerRecordId: String(selection.geonameId),
    providerLicense: 'CC BY 4.0',
    providerAttributionUrl: 'https://www.geonames.org/',
    countryCode: selection.countryCode,
    countryName: selection.countryName,
    locality: selection.name,
    administrativeRegion: selection.administrativeRegion || '',
    administrativeSubregion: selection.administrativeSubregion || '',
    latitude: selection.latitude,
    longitude: selection.longitude,
    elevationMeters: selection.elevationMeters,
    elevationSource: selection.elevationMeters === null ? 'not_returned_by_place_record' : 'GeoNames place record',
    timeZone: selection.timeZone,
  } : manualBirthLocation(canonical);

  return {
    ...canonical,
    dateOfBirth: birthDateConversion.gregorianDate,
    birthDateOriginal: birthDateConversion.originalDate,
    birthDateCalendar: birthDateConversion.originalCalendar,
    birthDateConversion,
    birthLocation,
  };
});

export const jyotishaConfigUpdateSchema = z.object({
  isVisible: z.boolean().optional(),
  featureAccess: z.record(z.string(), z.enum(['free', 'paid', 'disabled'])).optional(),
  pdfContent: z.record(z.string(), z.boolean()).optional(),
  publicVisibility: z.record(z.string(), z.boolean()).optional(),
}).strict().superRefine((value, context) => {
  const validateKeys = (record, allowed, path, label) => {
    const invalid = Object.keys(record || {}).find((key) => !allowed.has(key));
    if (invalid) context.addIssue({ code: z.ZodIssueCode.custom, path: [path], message: `Unsupported ${label} option: ${invalid}` });
  };
  validateKeys(value.featureAccess, new Set(Object.keys(JYOTISHA_FEATURES)), 'featureAccess', 'Jyotisha feature');
  validateKeys(value.pdfContent, new Set(Object.keys(JYOTISHA_PDF_CONTENT_DEFAULTS)), 'pdfContent', 'PDF content');
  validateKeys(value.publicVisibility, new Set(Object.keys(JYOTISHA_PUBLIC_VISIBILITY_DEFAULTS)), 'publicVisibility', 'public-visibility');
});

export const guestPdfAccessUpdateSchema = z.object({
  enabled: z.boolean(),
  allowedFields: z.array(z.string().min(1).max(80)).max(80),
  expiresAt: z.string().datetime().nullable().optional(),
  downloadLimit: z.number().int().min(1).max(1000).nullable().optional(),
}).strict().superRefine((value, context) => {
  if (new Set(value.allowedFields).size !== value.allowedFields.length) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['allowedFields'], message: 'PDF fields must be unique.' });
  }
  if (value.enabled && value.allowedFields.length === 0) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['allowedFields'], message: 'Select at least one PDF field when access is enabled.' });
  }
  const unsupported = value.allowedFields.find((key) => !Object.hasOwn(JYOTISHA_PDF_CONTENT_DEFAULTS, key));
  if (unsupported) context.addIssue({ code: z.ZodIssueCode.custom, path: ['allowedFields'], message: `Unsupported PDF field: ${unsupported}` });
});

const templatePermissionsSchema = z.object({
  canView: z.boolean().optional(),
  canDownload: z.boolean().optional(),
  canPrint: z.boolean().optional(),
}).strict();
const jyotishaTemplateShape = {
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).optional(),
  classification: z.enum(['free', 'paid']).optional(),
  detailLevel: z.enum(['basic', 'standard', 'detailed']).optional(),
  viewFields: z.array(z.string().min(1).max(80)).max(80).optional(),
  pdfFields: z.array(z.string().min(1).max(80)).max(80).optional(),
  printFields: z.array(z.string().min(1).max(80)).max(80).optional(),
  languages: z.array(z.enum(['en', 'ne', 'en_ne'])).min(1).max(3).optional(),
  permissions: templatePermissionsSchema.optional(),
};
const validateTemplateFields = (value, context) => {
  for (const fieldName of ['viewFields', 'pdfFields', 'printFields']) {
    const values = value[fieldName] || [];
    if (new Set(values).size !== values.length) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: [fieldName], message: 'Template fields must be unique.' });
    }
    const unsupported = values.find((key) => fieldName === 'viewFields'
      ? !isJyotishaReportViewField(key)
      : !Object.hasOwn(JYOTISHA_PDF_CONTENT_DEFAULTS, key));
    if (unsupported) {
      const label = fieldName === 'viewFields' ? 'report view field' : fieldName === 'printFields' ? 'print field' : 'PDF field';
      context.addIssue({ code: z.ZodIssueCode.custom, path: [fieldName], message: `Unsupported ${label}: ${unsupported}` });
    }
  }
  if (Array.isArray(value.pdfFields) && Array.isArray(value.printFields)) {
    const pdfFields = new Set(value.pdfFields);
    const outsidePdf = value.printFields.find((field) => !pdfFields.has(field));
    if (outsidePdf) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['printFields'], message: 'Every printable field must also be enabled as a PDF field.' });
    }
  }
  if (new Set(value.languages || []).size !== (value.languages || []).length) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['languages'], message: 'Template languages must be unique.' });
  }
};
export const jyotishaTemplateCreateSchema = z.object(jyotishaTemplateShape).strict().superRefine(validateTemplateFields);
export const jyotishaTemplateUpdateSchema = z.object({
  ...jyotishaTemplateShape,
  name: jyotishaTemplateShape.name.optional(),
}).strict().superRefine(validateTemplateFields);

export const jyotishaTemplatePreviewQuerySchema = z.object({
  reportId: z.string().trim().min(1).max(128),
  language: z.enum(['en', 'ne', 'en_ne']),
}).strict();

export const jyotishaReportAssignmentSchema = z.object({
  reportId: z.string().trim().min(1).max(128),
  recipientType: z.enum(['user', 'astrologer', 'guest']),
  recipientId: z.string().trim().min(1).max(128),
  templateId: z.string().trim().min(1).max(80),
  templateVersion: z.number().int().min(1).max(100000),
  canView: z.boolean(),
  canDownload: z.boolean(),
  canPrint: z.boolean().optional().default(false),
  viewFields: z.array(z.string().min(1).max(80)).max(80).default([]),
  downloadFields: z.array(z.string().min(1).max(80)).max(80).default([]),
  printFields: z.array(z.string().min(1).max(80)).max(80).optional(),
  languages: z.array(z.enum(['en', 'ne', 'en_ne'])).min(1).max(3),
  expiresAt: z.string().datetime().nullable().optional(),
  downloadLimit: z.number().int().min(1).max(1000).nullable().optional(),
}).strict().superRefine((value, context) => {
  for (const fieldName of ['viewFields', 'downloadFields', 'printFields']) {
    const fields = value[fieldName] || [];
    if (new Set(fields).size !== fields.length) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: [fieldName], message: 'Assigned fields must be unique.' });
    }
    const unsupported = fields.find((key) => fieldName === 'viewFields'
      ? !isJyotishaReportViewField(key)
      : !Object.hasOwn(JYOTISHA_PDF_CONTENT_DEFAULTS, key));
    if (unsupported) {
      const label = fieldName === 'viewFields' ? 'report view field' : fieldName === 'printFields' ? 'print field' : 'PDF field';
      context.addIssue({ code: z.ZodIssueCode.custom, path: [fieldName], message: `Unsupported ${label}: ${unsupported}` });
    }
  }
  if (value.canView && value.viewFields.length === 0) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['viewFields'], message: 'Select at least one field when viewing is enabled.' });
  }
  if (value.canDownload && value.downloadFields.length === 0) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['downloadFields'], message: 'Select at least one field when downloading is enabled.' });
  }
  if (value.canPrint && value.printFields?.length === 0) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['printFields'], message: 'Select at least one field when printing is enabled.' });
  }
  if (!value.canView && !value.canDownload && !value.canPrint) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['canView'], message: 'Enable viewing, downloading, or printing for an active assignment.' });
  }
  if (new Set(value.languages).size !== value.languages.length) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['languages'], message: 'Assigned languages must be unique.' });
  }
});
