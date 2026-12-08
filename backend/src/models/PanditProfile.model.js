import mongoose from 'mongoose';
import { createLocalizedTextSchema } from './plugins/localized.schema.js';
import { isSupportedCurrency } from '../utils/currency.js';

const serviceOfferingSchema = new mongoose.Schema(
  {
    name: { type: createLocalizedTextSchema(), required: true },
    category: { type: String, enum: ['marriage', 'griha_pravesh', 'rudrabhishek', 'shraddha', 'sanskara', 'other'], default: 'other' },
    durationMinutes: { type: Number, required: true, min: 1, max: 1440 },
    baseDakshina: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, uppercase: true, validate: { validator: isSupportedCurrency, message: 'Unsupported ISO 4217 currency code.' } },
    active: { type: Boolean, default: true },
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
    qualification: { type: String, default: '' },
    educationalBackground: { type: String, default: '' },
    traditionalLearning: { type: String, default: '' },
    sampradaya: { type: String, default: '' },
    experienceYears: { type: Number, required: true, min: 0, max: 80 },
    languagesSpoken: [{ type: String }],
    specializations: [{ type: String }],
    servicesOffered: [serviceOfferingSchema],
    location: {
      city: { type: String, default: '' },
      stateProvince: { type: String, default: '' },
      localArea: { type: String, default: '' },
      address: { type: String, default: '' },
      country: { type: String, default: '' },
      timezone: { type: String, default: '' },
      supportsOnline: { type: Boolean, default: false },
      supportsInPerson: { type: Boolean, default: false },
    },
    availabilitySlots: [
      {
        dayOfWeek: { type: String },
        startTime: { type: String },
        endTime: { type: String },
      },
    ],
    acceptingBookings: { type: Boolean, default: false },
    avatarUrl: { type: String, default: '' },
    verificationStatus: {
      type: String,
      enum: ['pending', 'verified', 'rejected'],
      default: 'pending',
      index: true,
    },
    ratingAverage: { type: Number, default: 0, min: 0, max: 5 },
    reviewsCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const PanditProfile =
  mongoose.models.PanditProfile ||
  mongoose.model('PanditProfile', panditProfileSchema);
