import mongoose from 'mongoose';

const ACTIVITY_RETENTION_SECONDS = 90 * 24 * 60 * 60;

const activityEventSchema = new mongoose.Schema({
  _id: { type: String, required: true, immutable: true, maxlength: 128 },
  type: { type: String, required: true, immutable: true, maxlength: 50, match: /^(get|post|put|patch|delete):[a-z][a-z0-9_-]{0,40}$/ },
  method: { type: String, required: true, immutable: true, enum: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] },
  routeGroup: { type: String, required: true, immutable: true, maxlength: 41, match: /^[a-z][a-z0-9_-]{0,40}$/i },
  actorRole: { type: String, required: true, immutable: true, maxlength: 40 },
  actorId: { type: String, immutable: true, maxlength: 128, match: /^[A-Za-z0-9_-]{1,128}$/ },
  actorName: { type: String, immutable: true, maxlength: 160 },
  action: { type: String, immutable: true, maxlength: 40, match: /^[a-z][a-z0-9_-]{0,39}$/ },
  resourceType: { type: String, immutable: true, maxlength: 80 },
  resourceId: { type: String, immutable: true, maxlength: 128, match: /^[A-Za-z0-9_-]{1,128}$/ },
  assetId: { type: String, immutable: true, maxlength: 36, match: /^[a-f0-9-]{36}$/i },
  targetRecordType: { type: String, immutable: true, maxlength: 128, match: /^[A-Za-z0-9_-]{1,128}$/ },
  targetRecordId: { type: String, immutable: true, maxlength: 128, match: /^[A-Za-z0-9_-]{1,128}$/ },
  targetField: { type: String, immutable: true, maxlength: 80, match: /^[A-Za-z][A-Za-z0-9_.-]{0,79}$/ },
  changedFields: { type: [String], immutable: true, default: [], validate: (values) => values.length <= 30 && values.every((value) => /^[A-Za-z][A-Za-z0-9_.-]{0,79}$/.test(value)) },
  outcome: { type: String, required: true, immutable: true, enum: ['success', 'denied_or_failed'] },
  createdAt: { type: Date, required: true, immutable: true, default: Date.now },
}, { timestamps: false, versionKey: false, strict: 'throw' });

activityEventSchema.index({ createdAt: 1 }, { expireAfterSeconds: ACTIVITY_RETENTION_SECONDS });
activityEventSchema.index({ actorId: 1, createdAt: -1, _id: -1 });

export const ActivityEvent = mongoose.models.ActivityEvent || mongoose.model('ActivityEvent', activityEventSchema);
