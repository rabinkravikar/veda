import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema(
  {
    payer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    payeeProfile: { type: mongoose.Schema.Types.ObjectId, ref: 'PanditProfile' },
    referenceType: {
      type: String,
      enum: ['Booking', 'Consultation'],
      required: true,
    },
    referenceId: { type: mongoose.Schema.Types.ObjectId, required: true },
    gateway: {
      type: String,
      enum: ['stripe', 'razorpay', 'esewa', 'khalti', 'dakshina_demo'],
      default: 'dakshina_demo',
    },
    gatewayTransactionId: { type: String, default: '' },
    amount: { type: Number, required: true },
    currency: { type: String, default: 'USD' },
    status: {
      type: String,
      enum: ['pending', 'succeeded', 'failed', 'refunded'],
      default: 'pending',
      index: true,
    },
    paidAt: { type: Date },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export const Payment =
  mongoose.models.Payment || mongoose.model('Payment', paymentSchema);
