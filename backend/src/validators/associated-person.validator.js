import { z } from 'zod';
import { resolveKundaliBirthDate } from '../services/calendar.service.js';
import { validateTimeZone } from '../services/astronomy.service.js';
import { isValidIsoCountryCode } from '../services/jyotisha-location.service.js';

const relationshipValues = ['parent', 'spouse', 'child', 'sibling', 'relative', 'other'];
const genderValues = ['female', 'male', 'non_binary', 'another_identity', 'prefer_not_to_say'];

const birthDetailsFields = {
  dateOfBirth: z.string().trim().max(10).optional(),
  birthDateCalendar: z.enum(['ad', 'bs']).optional(),
  exactBirthTime: z.string().trim().max(8).regex(/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/, 'Enter birth time as HH:MM or HH:MM:SS').optional().or(z.literal('')),
  birthCountry: z.string().trim().max(80).optional(),
  birthCountryCode: z.string().trim().length(2).transform((value) => value.toUpperCase()).optional().or(z.literal('')),
  birthCity: z.string().trim().max(100).optional(),
  birthRegion: z.string().trim().max(120).optional(),
  birthSubregion: z.string().trim().max(120).optional(),
  latitude: z.number().finite().min(-90).max(90).nullable().optional(),
  longitude: z.number().finite().min(-180).max(180).nullable().optional(),
  elevationMeters: z.number().finite().min(-500).max(9000).nullable().optional(),
  timeZone: z.string().trim().max(100).optional(),
  chartLayout: z.enum(['north_indian', 'south_indian']).optional(),
};

const validateBirthDetails = (value, context) => {
  if (value.dateOfBirth) {
    try {
      resolveKundaliBirthDate(value.dateOfBirth, value.birthDateCalendar || 'ad');
    } catch (error) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['dateOfBirth'], message: error.message || 'Enter a valid birth date for the selected calendar.' });
    }
  }
  const latitudePresent = value.latitude !== undefined && value.latitude !== null;
  const longitudePresent = value.longitude !== undefined && value.longitude !== null;
  if (latitudePresent !== longitudePresent) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['latitude'], message: 'Provide both latitude and longitude, or neither.' });
  }
  if (value.birthCountryCode && !isValidIsoCountryCode(value.birthCountryCode)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['birthCountryCode'], message: 'Enter a valid ISO country code.' });
  }
  if (value.timeZone && !validateTimeZone(value.timeZone)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['timeZone'], message: 'Enter a valid IANA timezone.' });
  }
};

const completeBirthDetailsSchema = z.object(birthDetailsFields).strict().superRefine(validateBirthDetails);
const partialBirthDetailsSchema = z.object(birthDetailsFields).partial().strict().superRefine(validateBirthDetails);

export const associatedPersonCreateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  relationship: z.enum(relationshipValues),
  gender: z.enum(genderValues),
  birthDetails: completeBirthDetailsSchema.optional(),
}).strict();

export const associatedPersonUpdateSchema = z.object({
  version: z.number().int().min(1),
  name: z.string().trim().min(1).max(120).optional(),
  relationship: z.enum(relationshipValues).optional(),
  gender: z.enum(genderValues).optional(),
  birthDetails: partialBirthDetailsSchema.optional(),
}).strict().refine((value) => Object.keys(value).some((key) => key !== 'version'), {
  message: 'Provide at least one profile field to update.',
});

export const associatedPersonArchiveSchema = z.object({
  version: z.number().int().min(1),
}).strict();
