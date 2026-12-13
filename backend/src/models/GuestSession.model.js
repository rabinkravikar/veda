import mongoose from 'mongoose';

const guestSessionSchema = new mongoose.Schema({
  publicId: { type: String, required: true, unique: true, index: true, maxlength: 64 },
  credentialHash: { type: String, required: true, unique: true, select: false, maxlength: 64 },
  status: { type: String, enum: ['active', 'converting', 'converted'], default: 'active', index: true },
  expiresAt: { type: Date, required: true, index: true },
  lastActiveAt: { type: Date, default: Date.now },
  writeLockToken: { type: String, default: null, select: false },
  writeLockUntil: { type: Date, default: null, select: false },
  convertedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  convertedAt: { type: Date, default: null },
}, { timestamps: true });

guestSessionSchema.index({ status: 1, expiresAt: 1 });

export const GuestSession = mongoose.models.GuestSession || mongoose.model('GuestSession', guestSessionSchema);
