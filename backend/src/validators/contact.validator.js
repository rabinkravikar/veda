import { z } from 'zod';

export const contactSubmissionSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  subject: z.enum(['pandit_booking', 'temple_partnership', 'scholarly_contribution', 'general_support']),
  message: z.string().trim().min(10).max(5000),
}).strict();

export const contactStatusSchema = z.object({
  status: z.enum(['new', 'in_review', 'resolved']),
}).strict();
