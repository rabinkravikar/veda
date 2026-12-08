import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { ALL_ROLES, ROLES } from '../config/roles.js';
import { SUPPORTED_LANGUAGES } from './plugins/localized.schema.js';

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 120 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: { type: String, required: true, select: false },
    phone: { type: String, trim: true, default: '' },
    avatarUrl: { type: String, default: '' },
    role: {
      type: String,
      enum: ALL_ROLES,
      default: ROLES.USER,
      index: true,
    },
    preferredLanguage: {
      type: String,
      enum: SUPPORTED_LANGUAGES,
      default: 'en',
    },
    birthDetails: {
      dateOfBirth: { type: String, default: '' },
      timeOfBirth: { type: String, default: '' },
      placeOfBirth: { type: String, default: '' },
      timezone: { type: String, default: 'Asia/Kathmandu' },
      rashi: { type: String, default: '' },
      nakshatra: { type: String, default: '' },
      gotra: { type: String, default: '' },
    },
    bookmarks: {
      scriptures: [{ type: String }],
      mantras: [{ type: String }],
      articles: [{ type: String }],
    },
    isVerified: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    lastLoginAt: { type: Date },
  },
  { timestamps: true }
);

userSchema.methods.comparePassword = async function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.passwordHash);
};

export const User = mongoose.models.User || mongoose.model('User', userSchema);
