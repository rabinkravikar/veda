import { z } from 'zod';
import { isValidGregorianDate } from '../services/calendar.service.js';

export const registerSchema = z.object({
  fullName: z.string().min(2, 'Full name must be at least 2 characters').max(120),
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(12, 'Password must be at least 12 characters').max(72),
  phone: z.string().optional().default(''),
  preferredLanguage: z.enum(['en', 'ne', 'hi', 'sa']).optional().default('en'),
});

export const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const updateProfileSchema = z.object({
  fullName: z.string().min(2).max(120).optional(),
  phone: z.string().optional(),
  preferredLanguage: z.enum(['en', 'ne', 'hi', 'sa']).optional(),
  birthDetails: z
    .object({
      dateOfBirth: z.string().refine((date) => !date || isValidGregorianDate(date), 'Enter a valid Gregorian date in YYYY-MM-DD format').optional(),
      timeOfBirth: z.string().refine((time) => !time || /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time), 'Enter birth time in 24-hour HH:MM format').optional(),
      placeOfBirth: z.string().optional(),
      timezone: z.string().optional(),
      rashi: z.string().optional(),
      nakshatra: z.string().optional(),
      gotra: z.string().optional(),
    })
    .optional(),
});
