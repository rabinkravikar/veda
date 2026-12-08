import mongoose from 'mongoose';

const jyotishaReportSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    input: { type: mongoose.Schema.Types.Mixed, required: true },
    chartLayout: { type: String, enum: ['north_indian', 'south_indian'], default: 'north_indian' },
    engine: { type: mongoose.Schema.Types.Mixed, required: true },
    featureData: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { timestamps: true }
);

jyotishaReportSchema.index({ user: 1, createdAt: -1 });

export const JyotishaReport =
  mongoose.models.JyotishaReport || mongoose.model('JyotishaReport', jyotishaReportSchema);
