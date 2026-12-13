import { z } from 'zod';
import { isValidIsoCountryCode } from '../services/jyotisha-location.service.js';

export const jyotishaLocationSearchSchema = z.object({
  countryCode: z.string().trim().length(2).transform((value) => value.toUpperCase()),
  query: z.string().trim().min(2, 'Type at least two characters to search places.').max(80),
}).strict().superRefine((value, context) => {
  if (!isValidIsoCountryCode(value.countryCode)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['countryCode'], message: 'Choose a valid ISO country code.' });
  }
});

export const jyotishaLocationResolveSchema = z.object({
  selectionToken: z.string().min(20).max(4096),
}).strict();
