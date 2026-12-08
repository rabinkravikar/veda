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
    category: {
      type: String,
      enum: ['birth_chart_analysis', 'career', 'finance', 'marriage', 'dasha_transit', 'muhurta', 'numerology', 'vastu', 'general_jyotisha'],
      index: true,
    },
    question: { type: String, default: '', maxlength: 4000 },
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
    privateNotes: { type: String, default: '', maxlength: 10000 },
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
