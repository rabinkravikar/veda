import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { ALL_ROLES, ROLES } from '../config/roles.js';
import { SUPPORTED_LANGUAGES } from './plugins/localized.schema.js';

const adminAccessSchema = new mongoose.Schema({
  permissions: [{ type: String, maxlength: 80 }],
  workspaces: [{ type: String, maxlength: 80 }],
  assignmentTitle: { type: String, trim: true, maxlength: 80, default: '' },
  templateId: { type: String, trim: true, maxlength: 80, default: '' },
  assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  updatedAt: { type: Date, default: Date.now },
}, { _id: false });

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
    username: {
      type: String,
      lowercase: true,
      trim: true,
      minlength: 3,
      maxlength: 20,
      match: /^[a-z0-9][a-z0-9._-]{2,19}$/,
      unique: true,
      sparse: true,
    },
    passwordHash: { type: String, required: true, select: false },
    authVersion: { type: Number, default: 0, min: 0, validate: Number.isSafeInteger },
    phone: { type: String, trim: true, default: '' },
    avatarUrl: { type: String, default: '' },
    role: {
      type: String,
      enum: ALL_ROLES,
      default: ROLES.USER,
      index: true,
    },
    adminAccess: { type: adminAccessSchema, default: undefined },
    preferredLanguage: {
      type: String,
      enum: SUPPORTED_LANGUAGES,
      default: 'en',
    },
    birthDetails: {
      dateOfBirth: { type: String, default: '' },
      timeOfBirth: { type: String, default: '' },
      placeOfBirth: { type: String, default: '' },
      timezone: { type: String, default: '' },
      rashi: { type: String, default: '' },
      nakshatra: { type: String, default: '' },
      gotra: { type: String, default: '' },
    },
    bookmarks: {
      scriptures: [{ type: String }],
      shlokas: [{ type: String }],
      mantras: [{ type: String }],
      articles: [{ type: String }],
    },
    readingHistory: [
      {
        scriptureSlug: { type: String, required: true },
        chapterNumber: { type: Number, required: true, min: 1 },
        verseNumber: { type: Number, min: 1 },
        visitedAt: { type: Date, default: Date.now },
      },
    ],
    courseProgress: [{
      courseSlug: { type: String, required: true, maxlength: 160 },
      completedLessons: [{ type: String, maxlength: 120 }],
      updatedAt: { type: Date, default: Date.now },
    }],
    membership: {
      planSlug: { type: String, default: 'free' },
      status: { type: String, enum: ['active', 'cancelled', 'suspended', 'expired'], default: 'active' },
      startedAt: { type: Date, default: Date.now },
      expiresAt: { type: Date, default: null },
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
