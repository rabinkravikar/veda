import mongoose from 'mongoose';

export const SACRED_CONTENT_TYPES = ['scripture', 'shloka', 'mantra', 'bhajan', 'puja'];
export const CONTENT_REVISION_ACTIONS = ['created', 'baseline', 'edited', 'drafted', 'rights-reviewed', 'published', 'archived', 'deleted'];

const contentRevisionSchema = new mongoose.Schema({
  contentType: { type: String, required: true, enum: SACRED_CONTENT_TYPES, immutable: true },
  contentId: { type: String, required: true, trim: true, maxlength: 200, immutable: true },
  revisionNumber: { type: Number, required: true, min: 1, immutable: true },
  action: { type: String, required: true, enum: CONTENT_REVISION_ACTIONS, immutable: true },
  actorId: { type: String, required: true, trim: true, maxlength: 200, immutable: true },
  actorRole: { type: String, required: true, trim: true, maxlength: 40, immutable: true },
  createdAt: { type: Date, required: true, default: Date.now, immutable: true },
  snapshot: { type: mongoose.Schema.Types.Mixed, required: true, immutable: true },
}, { timestamps: false, versionKey: false, strict: 'throw' });

contentRevisionSchema.index({ contentType: 1, contentId: 1, revisionNumber: 1 }, { unique: true });

export const ContentRevision = mongoose.models.ContentRevision || mongoose.model('ContentRevision', contentRevisionSchema);
