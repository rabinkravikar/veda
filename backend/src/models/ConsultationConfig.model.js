import mongoose from 'mongoose';

export const CONSULTATION_CATEGORIES = Object.freeze([
  'birth_chart_analysis', 'career', 'finance', 'marriage', 'dasha_transit',
  'muhurta', 'numerology', 'vastu', 'general_jyotisha',
]);

const categorySchema = new mongoose.Schema({
  key: { type: String, enum: CONSULTATION_CATEGORIES, required: true },
  amount: { type: Number, min: 0, default: null },
  currency: { type: String, enum: ['AED', 'USD', 'INR', 'NPR'], default: 'AED' },
  durationMinutes: { type: Number, min: 1, max: 240, default: null },
  acceptingRequests: { type: Boolean, default: false },
  eligiblePractitioners: [{ type: mongoose.Schema.Types.ObjectId, ref: 'PanditProfile' }],
}, { _id: false });

const consultationConfigSchema = new mongoose.Schema({
  configKey: { type: String, unique: true, default: 'default' },
  categories: { type: [categorySchema], default: [] },
  checkoutEnabled: { type: Boolean, default: false, immutable: true },
}, { timestamps: true });

export const ConsultationConfig = mongoose.models.ConsultationConfig || mongoose.model('ConsultationConfig', consultationConfigSchema);
