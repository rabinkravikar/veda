import { z } from 'zod';
import { isValidGregorianDate } from '../services/calendar.service.js';

const observanceTypes = ['Ekadashi', 'Purnima', 'Amavasya', 'Sankranti', 'Chaturthi', 'Pradosh', 'Shivaratri', 'Festival', 'Vrata', 'Muhurta'];
const localizedText = ({ requiredEnglish = true, max = 1200 } = {}) => z.object({
  en: requiredEnglish ? z.string().trim().min(1, 'English text is required').max(max) : z.string().trim().max(max).optional().default(''),
  ne: z.string().trim().max(max).optional().default(''),
  hi: z.string().trim().max(max).optional().default(''),
  sa: z.string().trim().max(max).optional().default(''),
}).strict();
const time12Hour = z.string().trim().regex(/^(0[1-9]|1[0-2]):[0-5]\d (AM|PM)$/, 'Use 12-hour time such as 06:38 AM.');

export const calendarEventDataSchema = z.object({
  gregorianDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format').refine(isValidGregorianDate, 'Enter a real Gregorian date.'),
  bikramSambat: z.object({
    year: z.number().int().min(1978).max(2099),
    month: z.number().int().min(1).max(12),
    monthName: localizedText({ max: 80 }),
    day: z.number().int().min(1).max(32),
  }).strict(),
  panchanga: z.object({
    tithi: localizedText({ max: 150 }),
    paksha: z.enum(['Shukla', 'Krishna']).default('Shukla'),
    nakshatra: localizedText({ max: 150 }),
    yoga: localizedText({ requiredEnglish: false, max: 150 }).optional().default({}),
    karana: localizedText({ requiredEnglish: false, max: 150 }).optional().default({}),
    sunrise: time12Hour.default('06:38 AM'),
    sunset: time12Hour.default('05:12 PM'),
  }).strict(),
  specialObservances: z.array(z.enum(observanceTypes)).max(10).optional().default([])
    .refine((items) => new Set(items).size === items.length, 'Choose each observance only once.'),
  festivals: z.array(z.object({
    name: localizedText({ max: 240 }),
    description: localizedText({ requiredEnglish: false, max: 2000 }).optional().default({}),
  }).strict()).max(30).optional().default([]),
  isAuspiciousMuhurta: z.boolean().optional().default(false),
  sourceCitation: z.string().trim().max(4000).optional().default(''),
}).strict();

export const createCalendarEventSchema = calendarEventDataSchema;
export const updateCalendarEventSchema = calendarEventDataSchema;
export const approveCalendarEventSchema = z.object({ confirmSourceReviewed: z.literal(true) }).strict();
export const publishCalendarEventSchema = z.object({ confirmPublication: z.literal(true) }).strict();
