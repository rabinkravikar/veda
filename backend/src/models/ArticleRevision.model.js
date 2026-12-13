import mongoose from 'mongoose';

const articleRevisionSchema = new mongoose.Schema({
  articleId: { type: String, required: true, trim: true, maxlength: 200, immutable: true },
  revisionNumber: { type: Number, required: true, min: 1, immutable: true },
  action: {
    type: String,
    required: true,
    enum: ['created', 'baseline', 'edited', 'drafted', 'approved', 'scheduled', 'unscheduled', 'published', 'scheduled_published', 'unpublished', 'archived', 'deleted'],
    immutable: true,
  },
  actorId: { type: String, required: true, trim: true, maxlength: 200, immutable: true },
  actorRole: { type: String, required: true, trim: true, maxlength: 40, immutable: true },
  createdAt: { type: Date, required: true, default: Date.now, immutable: true },
  snapshot: { type: mongoose.Schema.Types.Mixed, required: true, immutable: true },
}, { timestamps: false, versionKey: false, strict: 'throw' });

articleRevisionSchema.index({ articleId: 1, revisionNumber: 1 }, { unique: true });

export const ArticleRevision = mongoose.models.ArticleRevision || mongoose.model('ArticleRevision', articleRevisionSchema);
