import mongoose from 'mongoose';

const jyotishaReportDownloadSchema = new mongoose.Schema({
  ownerType: { type: String, required: true, immutable: true, enum: ['user', 'guest'], default: 'user', index: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, immutable: true, index: true },
  guestSession: { type: mongoose.Schema.Types.ObjectId, ref: 'GuestSession', default: null, immutable: true, index: true },
  guestPublicId: { type: String, trim: true, maxlength: 64, default: null, immutable: true },
  recipientCategory: { type: String, enum: ['user', 'astrologer', 'guest'], default: 'user', immutable: true },
  report: { type: mongoose.Schema.Types.ObjectId, ref: 'JyotishaReport', required: true, immutable: true, index: true },
  templateVersion: { type: String, required: true, immutable: true, trim: true, maxlength: 80 },
  assignedTemplateId: { type: String, trim: true, maxlength: 80, default: null, immutable: true },
  assignedTemplateVersion: { type: Number, min: 1, default: null, immutable: true },
  language: { type: String, required: true, immutable: true, enum: ['en', 'ne', 'en_ne'] },
  includedFields: {
    type: [{ type: String, trim: true, maxlength: 80 }],
    required: true,
    immutable: true,
    validate: (values) => values.length <= 80,
  },
  status: { type: String, required: true, immutable: true, enum: ['success'], default: 'success' },
  downloadedAt: { type: Date, required: true, immutable: true, default: Date.now, index: true },
}, { timestamps: false, versionKey: false, strict: 'throw' });

jyotishaReportDownloadSchema.pre('validate', function validateOwner(next) {
  if (this.ownerType === 'user' && !this.user) this.invalidate('user', 'Account download audit records require an account owner.');
  if (this.ownerType === 'user' && (this.guestSession || this.guestPublicId)) this.invalidate('guestSession', 'Account download audit records cannot contain guest ownership.');
  if (this.ownerType === 'guest' && (!this.guestSession || !this.guestPublicId || this.user)) {
    this.invalidate('guestSession', 'Guest download audit records require only guest ownership.');
  }
  if (typeof next === 'function') next();
});

jyotishaReportDownloadSchema.index({ downloadedAt: -1, _id: -1 });
jyotishaReportDownloadSchema.index({ user: 1, downloadedAt: -1 });
jyotishaReportDownloadSchema.index({ guestSession: 1, downloadedAt: -1 });
jyotishaReportDownloadSchema.index({ report: 1, downloadedAt: -1 });

export const JyotishaReportDownload = mongoose.models.JyotishaReportDownload
  || mongoose.model('JyotishaReportDownload', jyotishaReportDownloadSchema);
