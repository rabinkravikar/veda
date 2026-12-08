import mongoose from 'mongoose';

const numerologyConfigSchema = new mongoose.Schema(
  {
    configKey: { type: String, required: true, unique: true, default: 'default' },
    isVisible: { type: Boolean, default: true },
    advancedVisible: { type: Boolean, default: true },
    displayPrice: { type: Number, min: 0, default: null },
    currency: { type: String, enum: ['AED', 'USD', 'INR', 'NPR'], default: 'AED' },
    conventionId: { type: String, enum: ['fixed_chaldean_v1', 'admin_custom_v1'], default: 'fixed_chaldean_v1' },
    conventionLabel: { type: String, default: 'Fixed app-selected Chaldean-style Latin letter table' },
    letterValues: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
    numberContent: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true, minimize: false }
);

export const NumerologyConfig =
  mongoose.models.NumerologyConfig || mongoose.model('NumerologyConfig', numerologyConfigSchema);
