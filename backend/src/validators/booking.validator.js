import { z } from 'zod';
import { isValidGregorianDate } from '../services/calendar.service.js';

export const createPujaBookingSchema = z.object({
  panditId: z.string().min(1, 'Pandit selection is required'),
  serviceName: z.string().trim().min(2, 'Choose one of the practitioner’s listed services').max(160),
  serviceCategory: z.enum(['marriage', 'griha_pravesh', 'rudrabhishek', 'shraddha', 'sanskara', 'other']).optional(),
  ritualName: z.string().min(2, 'Ritual name is required'),
  scheduledDate: z.string().refine(isValidGregorianDate, 'Use a real Gregorian date in YYYY-MM-DD format'),
  timeSlot: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/, 'Choose a valid time in 24-hour HH:MM format'),
  mode: z.enum(['online', 'in_person']),
  venueAddress: z.string().optional().default(''),
  sankalpaDetails: z
    .object({
      gotra: z.string().optional().default(''),
      nakshatra: z.string().optional().default(''),
      rashi: z.string().optional().default(''),
      familyNames: z.string().optional().default(''),
    })
    .optional(),
  notes: z.string().optional().default(''),
});

export const createConsultationSchema = z.object({
  practitionerId: z.string().min(1, 'Practitioner selection is required'),
  category: z.enum([
    'birth_chart_analysis', 'career', 'finance', 'marriage', 'dasha_transit',
    'muhurta', 'numerology', 'vastu', 'general_jyotisha',
  ]).optional().default('general_jyotisha'),
  question: z.string().trim().max(4000).optional().default(''),
  domain: z
    .enum(['jyotisha', 'numerology', 'vastu', 'kundali_matching'])
    .optional()
    .default('jyotisha'),
  birthData: z.object({
    fullName: z.string().min(2, 'Full name is required'),
    dateOfBirth: z.string().refine(isValidGregorianDate, 'Use a real Gregorian date in YYYY-MM-DD format'),
    timeOfBirth: z.string().optional().default(''),
    placeOfBirth: z.string().min(2, 'Place of birth is required'),
    timezone: z.string().optional().default(''),
    questionFocus: z.string().optional().default(''),
  }),
  scheduledAt: z.string().min(4, 'Preferred date/time is required'),
  durationMinutes: z.number().int().positive().optional().default(45),
});

const optionalLatinName = z.string().trim().max(80, 'Name must be 80 characters or fewer').optional().default('').refine((value) => {
  if (!value) return true;
  const normalized = value.normalize('NFKD').replace(/\p{M}/gu, '').toUpperCase();
  const letters = [...normalized].filter((character) => /\p{L}/u.test(character));
  return letters.length > 0 && letters.every((character) => /^[A-Z]$/.test(character));
}, 'Use one consistent Latin-script spelling for Namank; mixed or non-Latin letters are not transliterated automatically, or leave the name blank.');

export const numerologyCalcSchema = z.object({
  fullName: optionalLatinName,
  dateOfBirth: z.string().refine(isValidGregorianDate, 'Use a real Gregorian date in YYYY-MM-DD format'),
  comparisonDateOfBirth: z.string().optional().refine(
    (value) => !value || isValidGregorianDate(value),
    'Use a real Gregorian comparison date in YYYY-MM-DD format'
  ),
  methodId: z.enum(['site_default', 'fixed_chaldean_v1', 'pythagorean_v1']).optional().default('site_default'),
});
