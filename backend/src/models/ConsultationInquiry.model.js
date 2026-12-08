import mongoose from 'mongoose';

const inquiryReviewSchema = new mongoose.Schema(
  {
    reviewerId: { type: String, required: true },
    reviewerName: { type: String, required: true },
    reviewedAt: { type: Date, required: true },
    note: { type: String, required: true, maxlength: 2000 },
  },
  { _id: false }
);

const consultationInquirySchema = new mongoose.Schema(
  {
    requestCode: { type: String, required: true, unique: true, index: true },
    seeker: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    seekerId: { type: String, required: true, index: true },
    seekerName: { type: String, required: true, maxlength: 120 },
    seekerEmail: { type: String, required: true, maxlength: 254 },
    privacyAcknowledgedAt: { type: Date, required: true },
    privacyNoticeVersion: { type: String, required: true, enum: ['consultation-inquiry-v1'] },
    birthInformation: {
      fullName: { type: String, required: true, maxlength: 120 },
      dateOfBirth: { type: String, required: true },
      exactBirthTime: { type: String, default: '' },
      placeOfBirth: { type: String, required: true, maxlength: 160 },
      timeZone: { type: String, default: '', maxlength: 80 },
    },
    topics: [{ type: String, enum: ['birth_chart_analysis', 'career', 'finance', 'marriage', 'dasha_transit', 'muhurta', 'numerology', 'vastu', 'general_jyotisha'] }],
    concerns: { type: String, required: true, maxlength: 4000 },
    questions: [{ type: String, required: true, maxlength: 1200 }],
    expectations: { type: String, default: '', maxlength: 2000 },
    preferences: {
      language: { type: String, enum: ['en', 'ne', 'hi', 'sa'], required: true },
      preferredTimeWindow: { type: String, default: '', maxlength: 160 },
    },
    workflowStatus: { type: String, enum: ['pending'], default: 'pending', immutable: true, index: true },
    paymentStatus: { type: String, enum: ['awaiting_payment'], default: 'awaiting_payment', immutable: true },
    paymentProviderStatus: { type: String, enum: ['not_configured'], default: 'not_configured', immutable: true },
    assignmentStatus: { type: String, enum: ['unassigned'], default: 'unassigned', immutable: true },
    appointmentConfirmed: { type: Boolean, default: false, immutable: true },
    reviewHistory: { type: [inquiryReviewSchema], default: [] },
  },
  { timestamps: true, versionKey: false, strict: 'throw' }
);

consultationInquirySchema.index({ seekerId: 1, createdAt: -1 });

export const ConsultationInquiry =
  mongoose.models.ConsultationInquiry ||
  mongoose.model('ConsultationInquiry', consultationInquirySchema);
