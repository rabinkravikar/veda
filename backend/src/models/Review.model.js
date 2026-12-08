import mongoose from 'mongoose';

const reviewSchema = new mongoose.Schema(
  {
    reviewer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reviewerName: { type: String, required: true },
    practitionerProfile: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PanditProfile',
      required: true,
      index: true,
    },
    referenceType: { type: String, enum: ['Booking', 'Consultation'], default: 'Booking' },
    referenceId: { type: mongoose.Schema.Types.ObjectId },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, trim: true, maxlength: 1000, default: '' },
    isVerifiedService: { type: Boolean, default: true },
    moderationStatus: {
      type: String,
      enum: ['approved', 'flagged'],
      default: 'approved',
    },
  },
  { timestamps: true }
);

export const Review =
  mongoose.models.Review || mongoose.model('Review', reviewSchema);
