import mongoose from 'mongoose';

const jyotishaReportDownloadSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true, index: true },
  report: { type: mongoose.Schema.Types.ObjectId, ref: 'JyotishaReport', required: true, immutable: true, index: true },
  templateVersion: { type: String, required: true, immutable: true, trim: true, maxlength: 80 },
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

jyotishaReportDownloadSchema.index({ downloadedAt: -1, _id: -1 });
jyotishaReportDownloadSchema.index({ user: 1, downloadedAt: -1 });
jyotishaReportDownloadSchema.index({ report: 1, downloadedAt: -1 });

export const JyotishaReportDownload = mongoose.models.JyotishaReportDownload
  || mongoose.model('JyotishaReportDownload', jyotishaReportDownloadSchema);
