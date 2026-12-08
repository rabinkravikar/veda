import mongoose from 'mongoose';

const membershipSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    planSlug: { type: String, required: true, index: true },
    status: {
      type: String,
      enum: ['active', 'past_due', 'cancelled', 'suspended', 'expired'],
      default: 'active',
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: ['not_required', 'pending', 'paid', 'failed', 'refunded'],
      default: 'not_required',
      index: true,
    },
    entitlementSource: { type: String, enum: ['verified_payment', 'admin_grant', 'system_free'], default: 'verified_payment', index: true },
    grantedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    grantedAt: { type: Date, default: null },
    startedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    cancelAtPeriodEnd: { type: Boolean, default: false },
    autoRenew: { type: Boolean, default: false, immutable: true },
    renewalStatus: { type: String, enum: ['not_configured', 'not_applicable', 'cancel_at_period_end', 'cancelled'], default: 'not_configured' },
    amount: { type: Number, min: 0, default: 0 },
    currency: { type: String, enum: ['AED', 'USD', 'INR', 'NPR'], default: 'USD' },
    paymentProvider: { type: String, default: '' },
    providerTransactionId: { type: String, default: '' },
  },
  { timestamps: true }
);

export const Membership =
  mongoose.models.Membership || mongoose.model('Membership', membershipSchema);
