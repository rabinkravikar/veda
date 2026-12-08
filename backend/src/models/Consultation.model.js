import mongoose from 'mongoose';

const consultationSchema = new mongoose.Schema(
  {
    consultationCode: { type: String, required: true, unique: true, index: true },
    seeker: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    seekerName: { type: String, required: true },
    seekerEmail: { type: String, required: true },
    practitioner: { type: mongoose.Schema.Types.ObjectId, ref: 'PanditProfile', index: true },
    practitionerId: { type: String, required: true },
    practitionerName: { type: String, default: '' },
    domain: {
      type: String,
      enum: ['jyotisha', 'numerology', 'vastu', 'kundali_matching'],
      default: 'jyotisha',
    },
    birthData: {
      fullName: { type: String, required: true },
      dateOfBirth: { type: String, required: true },
      timeOfBirth: { type: String, default: '' },
      placeOfBirth: { type: String, required: true },
      timezone: { type: String, default: 'Asia/Kathmandu' },
      questionFocus: { type: String, default: '' },
    },
    scheduledAt: { type: String, required: true },
    durationMinutes: { type: Number, default: 45 },
    status: {
      type: String,
      enum: ['requested', 'scheduled', 'completed', 'cancelled'],
      default: 'requested',
      index: true,
    },
    summaryReport: { type: String, default: '' },
    chartAttachmentUrl: { type: String, default: '' },
    amount: { type: Number, default: 45 },
    currency: { type: String, default: 'USD' },
    payment: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment' },
  },
  { timestamps: true }
);

export const Consultation =
  mongoose.models.Consultation ||
  mongoose.model('Consultation', consultationSchema);
