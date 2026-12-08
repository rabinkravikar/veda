import mongoose from 'mongoose';

const membershipPlanSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    description: { type: String, default: '', maxlength: 1000 },
    planType: { type: String, enum: ['free', 'sangha', 'individual'], required: true },
    billingInterval: { type: String, enum: ['none', 'monthly', 'annual'], default: 'none' },
    amount: { type: Number, min: 0, default: null },
    currency: { type: String, enum: ['AED', 'USD', 'INR', 'NPR'], default: 'USD' },
    isActive: { type: Boolean, default: false },
    checkoutEnabled: { type: Boolean, default: false },
    benefits: [{ type: String }],
    accessTags: [{ type: String }],
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const MembershipPlan =
  mongoose.models.MembershipPlan || mongoose.model('MembershipPlan', membershipPlanSchema);
