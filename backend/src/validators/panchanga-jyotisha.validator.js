import { z } from 'zod';
import { isValidGregorianDate, resolveKundaliBirthDate } from '../services/calendar.service.js';
import { validateTimeZone } from '../services/astronomy.service.js';
import { JYOTISHA_FEATURES, JYOTISHA_PDF_CONTENT_DEFAULTS, JYOTISHA_PUBLIC_VISIBILITY_DEFAULTS } from '../services/jyotisha-config.service.js';

const validDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format').refine(
  isValidGregorianDate,
  'Enter a real Gregorian date'
);
const optionalQueryNumber = (minimum, maximum, label) => z.preprocess(
  (value) => value === '' || value === undefined ? undefined : value,
  z.coerce.number().finite().min(minimum, `${label} is below its supported range`).max(maximum, `${label} is above its supported range`).optional()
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

export const jyotishaCalculateSchema = z.object({
  name: z.string().trim().max(80).optional().default(''),
  gender: z.preprocess((value) => value === '' || value === undefined ? undefined : value,
    z.enum(['female', 'male', 'non_binary', 'another_identity', 'prefer_not_to_say']).optional()),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter the selected birth date in YYYY-MM-DD format'),
  birthDateCalendar: z.enum(['ad', 'bs']).optional().default('ad'),
  exactBirthTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/, 'Enter local birth time as HH:mm or HH:mm:ss'),
  birthCountry: z.string().trim().min(1).max(80),
  birthCity: z.string().trim().min(1).max(100),
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  elevationMeters: z.number().finite().min(-500).max(9000).optional().default(0),
  timeZone: z.string().trim().min(1).max(100).refine(validateTimeZone, 'Choose a valid IANA timezone'),
  chartLayout: z.enum(['north_indian', 'south_indian']).optional().default('north_indian'),
}).strict().superRefine((value, context) => {
  if (!['ad', 'bs'].includes(value.birthDateCalendar)) return;
  try { resolveKundaliBirthDate(value.dateOfBirth, value.birthDateCalendar); }
  catch (error) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['dateOfBirth'], message: error.message });
  }
}).transform((value) => {
  const birthDateConversion = resolveKundaliBirthDate(value.dateOfBirth, value.birthDateCalendar);
  return {
    ...value,
    dateOfBirth: birthDateConversion.gregorianDate,
    birthDateOriginal: birthDateConversion.originalDate,
    birthDateCalendar: birthDateConversion.originalCalendar,
    birthDateConversion,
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
