import mongoose from 'mongoose';

const associatedBirthDetailsSchema = new mongoose.Schema({
  dateOfBirth: { type: String, trim: true, maxlength: 10, default: '' },
  birthDateCalendar: { type: String, enum: ['ad', 'bs'], default: 'ad' },
  gregorianDate: { type: String, trim: true, maxlength: 10, default: '' },
  bikramSambatDate: { type: String, trim: true, maxlength: 10, default: '' },
  conversionStatus: { type: String, enum: ['not_provided', 'converted', 'bs_conversion_out_of_supported_range'], default: 'not_provided' },
  dateConverter: { type: String, trim: true, maxlength: 160, default: '' },
  exactBirthTime: { type: String, trim: true, maxlength: 8, default: '' },
  birthCountry: { type: String, trim: true, maxlength: 80, default: '' },
  birthCountryCode: { type: String, trim: true, uppercase: true, maxlength: 2, default: '' },
  birthCity: { type: String, trim: true, maxlength: 100, default: '' },
  birthRegion: { type: String, trim: true, maxlength: 120, default: '' },
  birthSubregion: { type: String, trim: true, maxlength: 120, default: '' },
  latitude: { type: Number, min: -90, max: 90, default: null },
  longitude: { type: Number, min: -180, max: 180, default: null },
  elevationMeters: { type: Number, min: -500, max: 9000, default: null },
  timeZone: { type: String, trim: true, maxlength: 100, default: '' },
  chartLayout: { type: String, enum: ['north_indian', 'south_indian'], default: 'north_indian' },
  locationVerified: { type: Boolean, default: false },
}, { _id: false });

const associatedPersonSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true, trim: true, minlength: 1, maxlength: 120 },
  relationship: { type: String, required: true, enum: ['parent', 'spouse', 'child', 'sibling', 'relative', 'other'] },
  gender: { type: String, required: true, enum: ['female', 'male', 'non_binary', 'another_identity', 'prefer_not_to_say'] },
  birthDetails: { type: associatedBirthDetailsSchema, default: () => ({}) },
  version: { type: Number, required: true, min: 1, default: 1, validate: Number.isSafeInteger },
  isDeleted: { type: Boolean, default: false, index: true },
  deletedAt: { type: Date, default: null },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });

associatedPersonSchema.index({ owner: 1, isDeleted: 1, updatedAt: -1 });

export const AssociatedPerson = mongoose.models.AssociatedPerson || mongoose.model('AssociatedPerson', associatedPersonSchema);
