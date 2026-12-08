import { z } from 'zod';
import { isValidGregorianDate } from '../services/calendar.service.js';

const validTimeZone = (value) => {
  if (!value) return true;
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
};

export const createConsultationInquirySchema = z.object({
  birthInformation: z.object({
    fullName: z.string().trim().min(2).max(120),
    dateOfBirth: z.string().refine(isValidGregorianDate, 'Use a real Gregorian date in YYYY-MM-DD format'),
    exactBirthTime: z.string().regex(/^(?:|(?:[01]\d|2[0-3]):[0-5]\d)$/, 'Use a valid local time in HH:MM format or leave blank').optional().default(''),
    placeOfBirth: z.string().trim().min(2).max(160),
    timeZone: z.string().trim().max(80).refine(validTimeZone, 'Use a valid IANA time zone or leave blank').optional().default(''),
  }).strict(),
  topics: z.array(z.enum([
    'birth_chart_analysis', 'career', 'finance', 'marriage', 'dasha_transit',
    'muhurta', 'numerology', 'vastu', 'general_jyotisha',
  ])).min(1).max(9),
  concerns: z.string().trim().min(1).max(4000),
  questions: z.array(z.string().trim().min(1).max(1200)).min(1).max(10),
  expectations: z.string().trim().max(2000).optional().default(''),
  preferences: z.object({
    language: z.enum(['en', 'ne', 'hi', 'sa']),
    preferredTimeWindow: z.string().trim().max(160).optional().default(''),
  }).strict(),
  privacyAcknowledged: z.literal(true),
}).strict();

export const reviewConsultationInquirySchema = z.object({
  note: z.string().trim().min(1).max(2000),
}).strict();
