import { z } from 'zod';
import { numerologyCalcSchema } from './booking.validator.js';

const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const numberKeys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
const contentEntrySchema = z.object({
  qualities: z.string().trim().min(1).max(1000).optional(),
  sadhanaAdvice: z.string().trim().min(1).max(1000).optional(),
  careerReflection: z.string().trim().min(1).max(1000).optional(),
  financialReflection: z.string().trim().min(1).max(1000).optional(),
}).strict();

export const numerologyReportCreateSchema = numerologyCalcSchema.extend({
  reportType: z.enum(['basic', 'advanced']).optional().default('basic'),
});

export const numerologyConfigUpdateSchema = z.object({
  isVisible: z.boolean().optional(),
  advancedVisible: z.boolean().optional(),
  displayPrice: z.number().finite().min(0).max(999999.99).nullable().optional(),
  currency: z.enum(['AED', 'USD', 'INR', 'NPR']).optional(),
  conventionId: z.enum(['fixed_chaldean_v1', 'admin_custom_v1']).optional(),
  conventionLabel: z.string().trim().min(3).max(80).optional(),
  letterValues: z.record(z.string(), z.number().int().min(1).max(9)).optional(),
  numberContent: z.record(z.string(), contentEntrySchema).optional(),
}).strict().superRefine((value, context) => {
  if (value.letterValues) {
    const keys = Object.keys(value.letterValues);
    if (keys.length !== letters.length || letters.some((letter) => !Object.hasOwn(value.letterValues, letter))) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['letterValues'], message: 'The custom letter map must include every A–Z letter exactly once.' });
    }
  }
  if (value.numberContent) {
    const keys = Object.keys(value.numberContent);
    if (keys.length > numberKeys.length || keys.some((number) => !numberKeys.includes(number))) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['numberContent'], message: 'Interpretation content keys must be numbers 1 through 9.' });
    }
  }
});
