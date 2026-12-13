import mongoose from 'mongoose';

const jyotishaReportSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    quotaSlot: { type: Number, min: 0, max: 99 },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    input: { type: mongoose.Schema.Types.Mixed, required: true },
    chartLayout: { type: String, enum: ['north_indian', 'south_indian'], default: 'north_indian' },
    engine: { type: mongoose.Schema.Types.Mixed, required: true },
    calculationManifest: { type: mongoose.Schema.Types.Mixed },
    featureData: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { timestamps: true }
);

jyotishaReportSchema.index({ user: 1, createdAt: -1 });
jyotishaReportSchema.index({ user: 1, quotaSlot: 1 }, { unique: true, partialFilterExpression: { quotaSlot: { $exists: true } }, name: 'unique_jyotisha_report_quota_slot' });

export const JyotishaReport =
  mongoose.models.JyotishaReport || mongoose.model('JyotishaReport', jyotishaReportSchema);
