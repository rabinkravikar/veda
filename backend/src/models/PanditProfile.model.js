import mongoose from 'mongoose';
import { createLocalizedTextSchema } from './plugins/localized.schema.js';

const serviceOfferingSchema = new mongoose.Schema(
  {
    name: { type: createLocalizedTextSchema(), required: true },
    durationMinutes: { type: Number, default: 60 },
    baseDakshina: { type: Number, required: true },
    currency: { type: String, default: 'USD' },
  },
  { _id: false }
);

const panditProfileSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    displayName: { type: String, required: true, trim: true },
    practitionerType: {
      type: String,
      enum: ['pandit', 'acharya', 'astrologer', 'numerologist'],
      required: true,
      index: true,
    },
    title: { type: createLocalizedTextSchema(), required: true },
    bio: { type: createLocalizedTextSchema(), required: true },
    sampradaya: { type: String, default: 'Smarta / Vedic Vaidika' },
    experienceYears: { type: Number, default: 10 },
    languagesSpoken: [{ type: String }],
    specializations: [{ type: String }],
    servicesOffered: [serviceOfferingSchema],
    location: {
      city: { type: String, default: 'Kathmandu' },
      country: { type: String, default: 'Nepal' },
      timezone: { type: String, default: 'Asia/Kathmandu' },
      supportsOnline: { type: Boolean, default: true },
      supportsInPerson: { type: Boolean, default: true },
    },
    availabilitySlots: [
      {
        dayOfWeek: { type: String },
        startTime: { type: String },
        endTime: { type: String },
      },
    ],
    avatarUrl: { type: String, default: '' },
    verificationStatus: {
      type: String,
      enum: ['pending', 'verified', 'rejected'],
      default: 'verified',
      index: true,
    },
    ratingAverage: { type: Number, default: 4.9, min: 0, max: 5 },
    reviewsCount: { type: Number, default: 24 },
  },
  { timestamps: true }
);

export const PanditProfile =
  mongoose.models.PanditProfile ||
  mongoose.model('PanditProfile', panditProfileSchema);
