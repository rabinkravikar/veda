import { z } from 'zod';
import { CONTENT_ENTITLEMENT_TYPES } from '../models/ContentEntitlement.model.js';

const identifier = z.string().trim().min(1).max(120);
const externalPaymentReference = z.string().trim().min(3).max(300);
const verificationNote = z.string().trim().min(10).max(2000);

export const createContentEntitlementSchema = z.object({
  targetUserId: identifier,
  contentType: z.enum(CONTENT_ENTITLEMENT_TYPES),
  contentId: identifier,
  externalPaymentReference,
  verificationNote,
}).strict();

export const revokeContentEntitlementSchema = z.object({
  revocationNote: verificationNote,
}).strict();
