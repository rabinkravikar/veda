import mongoose from 'mongoose';

export const ACCESS_REQUIREMENTS = [
  'public',
  'individual_purchase',
  'sangha',
  'premium',
  'restricted',
];

export const createAccessPolicySchema = () =>
  new mongoose.Schema(
    {
      anyOf: {
        type: [String],
        enum: ACCESS_REQUIREMENTS,
        default: ['public'],
      },
      allowedUserIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      price: { type: Number, min: 0, default: null },
      currency: { type: String, enum: ['AED', 'USD', 'INR', 'NPR'], default: null },
    },
    { _id: false }
  );
