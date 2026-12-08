import mongoose from 'mongoose';

export const CONTENT_ENTITLEMENT_TYPES = Object.freeze([
  'article',
  'scripture',
  'shloka',
  'mantra',
  'puja',
]);

const auditEventSchema = new mongoose.Schema({
  action: { type: String, enum: ['granted', 'revoked'], required: true },
  actorId: { type: String, required: true },
  actorRole: { type: String, required: true },
  recordedAt: { type: Date, required: true },
  externalPaymentReference: { type: String, default: '' },
  verificationNote: { type: String, default: '' },
  revocationNote: { type: String, default: '' },
}, { _id: false });

const contentEntitlementSchema = new mongoose.Schema({
  targetUserId: { type: String, required: true, index: true },
  contentType: { type: String, enum: CONTENT_ENTITLEMENT_TYPES, required: true },
  contentId: { type: String, required: true },
  contentLabelAtGrant: { type: String, required: true, maxlength: 500 },
  status: { type: String, enum: ['active', 'revoked'], default: 'active', index: true },
  grantMethod: { type: String, enum: ['admin_manual_external_reference'], required: true },
  externalPaymentReference: { type: String, required: true, maxlength: 300 },
  verificationNote: { type: String, required: true, maxlength: 2000 },
  grantedBy: { type: String, required: true, index: true },
  grantedAt: { type: Date, required: true },
  revokedBy: { type: String, default: '' },
  revokedAt: { type: Date, default: null },
  revocationNote: { type: String, default: '', maxlength: 2000 },
  auditTrail: { type: [auditEventSchema], default: [] },
}, { timestamps: true });

contentEntitlementSchema.index(
  { targetUserId: 1, contentType: 1, contentId: 1 },
  { unique: true, partialFilterExpression: { status: 'active' } },
);
contentEntitlementSchema.index({ status: 1, grantedAt: -1 });

export const ContentEntitlement = mongoose.models.ContentEntitlement ||
  mongoose.model('ContentEntitlement', contentEntitlementSchema);
