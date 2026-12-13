import { z } from 'zod';
import { isValidUsername } from '../utils/username.js';
import { isValidGregorianDate } from '../services/calendar.service.js';

const passwordSchema = z.string()
  .min(6, 'Password must be at least 6 characters')
  .max(20, 'New passwords must not exceed 20 characters')
  .refine((password) => Buffer.byteLength(password, 'utf8') <= 72, 'Password must not exceed 72 UTF-8 bytes');

const loginPasswordSchema = z.string()
  .min(6, 'Password must be at least 6 characters')
  .max(72, 'Password is too long')
  .refine((password) => Buffer.byteLength(password, 'utf8') <= 72, 'Password must not exceed 72 UTF-8 bytes');

export const registerSchema = z.object({
  fullName: z.string().min(2, 'Full name must be at least 2 characters').max(120),
  email: z.string().email('Please enter a valid email address'),
  username: z.string().trim().toLowerCase().max(20).optional().default('')
    .refine((username) => !username || isValidUsername(username), 'Username must be 3–20 characters and use letters, numbers, dots, underscores, or hyphens'),
  password: passwordSchema,
  phone: z.string().optional().default(''),
  preferredLanguage: z.enum(['en', 'ne', 'hi', 'sa']).optional().default('en'),
  guestSessionCredential: z.string().regex(/^[A-Za-z0-9_-]{40,128}$/, 'Guest-session credential is invalid').optional(),
});

export const loginSchema = z.object({
  identifier: z.string().trim().min(1).max(254).optional(),
  email: z.string().email('Please enter a valid email address').optional(),
  password: loginPasswordSchema,
}).refine((input) => Boolean(input.identifier || input.email), {
  message: 'Please enter your email address or username',
  path: ['identifier'],
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required').max(72)
    .refine((password) => Buffer.byteLength(password, 'utf8') <= 72, 'Password must not exceed 72 UTF-8 bytes'),
  newPassword: passwordSchema,
}).strict().refine((input) => input.currentPassword !== input.newPassword, {
  message: 'New password must be different from the current password',
  path: ['newPassword'],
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
