import mongoose from 'mongoose';

const bookingSchema = new mongoose.Schema(
  {
    bookingCode: { type: String, required: true, unique: true, index: true },
    seeker: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    seekerName: { type: String, required: true },
    seekerEmail: { type: String, required: true },
    panditProfile: { type: mongoose.Schema.Types.ObjectId, ref: 'PanditProfile', index: true },
    panditId: { type: String, required: true },
    panditName: { type: String, default: '' },
    pujaProcedure: { type: mongoose.Schema.Types.ObjectId, ref: 'PujaProcedure' },
    serviceName: { type: String, default: '' },
    serviceCategory: { type: String, enum: ['marriage', 'griha_pravesh', 'rudrabhishek', 'shraddha', 'sanskara', 'other'], default: 'other' },
    ritualName: { type: String, required: true },
    scheduledDate: { type: String, required: true },
    timeSlot: { type: String, required: true, trim: true },
    durationMinutes: { type: Number, min: 1, max: 1440 },
    timezone: { type: String, default: '' },
    mode: { type: String, enum: ['online', 'in_person'], required: true },
    venueAddress: { type: String, default: '' },
    sankalpaDetails: {
      gotra: { type: String, default: '' },
      nakshatra: { type: String, default: '' },
      rashi: { type: String, default: '' },
      familyNames: { type: String, default: '' },
    },
    status: {
      type: String,
      enum: ['requested', 'confirmed', 'in_progress', 'completed', 'cancelled'],
      default: 'requested',
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: ['not_configured', 'pending', 'paid', 'failed', 'refunded'],
      default: 'not_configured',
      index: true,
    },
    amount: { type: Number, min: 0, default: 0 },
    currency: { type: String, default: '' },
    payment: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment' },
    meetingLink: { type: String, default: '' },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

export const Booking =
  mongoose.models.Booking || mongoose.model('Booking', bookingSchema);
