import mongoose from 'mongoose';

const jyotishaReportSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: false, index: true },
    guestSession: { type: mongoose.Schema.Types.ObjectId, ref: 'GuestSession', required: false, index: true },
    quotaSlot: { type: Number, min: 0, max: 99 },
    guestQuotaSlot: { type: Number, min: 0, max: 99 },
    originGuestId: { type: String, trim: true, maxlength: 64 },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    input: { type: mongoose.Schema.Types.Mixed, required: true },
    chartLayout: { type: String, enum: ['north_indian', 'south_indian'], default: 'north_indian' },
    engine: { type: mongoose.Schema.Types.Mixed, required: true },
    calculationManifest: { type: mongoose.Schema.Types.Mixed },
    reportCapabilitySnapshot: { type: mongoose.Schema.Types.Mixed },
    featureData: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { timestamps: true }
);

jyotishaReportSchema.pre('validate', function validateOwner(next) {
  if (Boolean(this.user) === Boolean(this.guestSession)) {
    this.invalidate('user', 'A saved Kundali must have exactly one active owner: an account or a guest session.');
  }
  next();
});

jyotishaReportSchema.index({ user: 1, createdAt: -1 });
jyotishaReportSchema.index({ user: 1, quotaSlot: 1 }, { unique: true, partialFilterExpression: { quotaSlot: { $exists: true } }, name: 'unique_jyotisha_report_quota_slot' });
jyotishaReportSchema.index({ guestSession: 1, guestQuotaSlot: 1 }, { unique: true, partialFilterExpression: { guestQuotaSlot: { $exists: true } }, name: 'unique_guest_jyotisha_report_quota_slot' });
jyotishaReportSchema.index({ guestSession: 1, createdAt: -1 });

export const JyotishaReport =
  mongoose.models.JyotishaReport || mongoose.model('JyotishaReport', jyotishaReportSchema);
