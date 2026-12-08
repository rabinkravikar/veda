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
    ritualName: { type: String, required: true },
    scheduledDate: { type: String, required: true },
    timeSlot: { type: String, default: '08:00 AM - 10:00 AM' },
    mode: { type: String, enum: ['online', 'in_person'], default: 'online' },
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
    amount: { type: Number, default: 51 },
    currency: { type: String, default: 'USD' },
    payment: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment' },
    meetingLink: { type: String, default: '' },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

export const Booking =
  mongoose.models.Booking || mongoose.model('Booking', bookingSchema);
