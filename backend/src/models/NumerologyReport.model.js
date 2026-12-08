import mongoose from 'mongoose';

const numerologyReportSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    reportType: { type: String, enum: ['basic', 'advanced'], required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    input: { type: mongoose.Schema.Types.Mixed, required: true },
    basic: { type: mongoose.Schema.Types.Mixed, required: true },
    advanced: { type: mongoose.Schema.Types.Mixed, default: null },
    conventionId: { type: String, required: true },
    conventionLabel: { type: String, required: true },
  },
  { timestamps: true, minimize: false }
);

numerologyReportSchema.index({ user: 1, createdAt: -1 });

export const NumerologyReport =
  mongoose.models.NumerologyReport || mongoose.model('NumerologyReport', numerologyReportSchema);
