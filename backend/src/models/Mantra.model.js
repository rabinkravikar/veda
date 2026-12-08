import mongoose from 'mongoose';
import { createLocalizedTextSchema } from './plugins/localized.schema.js';

const mantraSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    title: { type: createLocalizedTextSchema(), required: true },
    deity: { type: String, required: true, index: true },
    rishi: { type: String, default: '' },
    chandas: { type: String, default: '' },
    tradition: {
      type: String,
      enum: ['Vedic', 'Puranic', 'Stotra', 'Agamic', 'Bija', 'Shanti'],
      default: 'Vedic',
    },
    sanskritText: { type: String, required: true },
    transliteration: { type: String, default: '' },
    meaning: { type: createLocalizedTextSchema(), required: true },
    benefits: { type: createLocalizedTextSchema({ requiredEn: false }) },
    chantingRules: { type: createLocalizedTextSchema({ requiredEn: false }) },
    recommendedCount: { type: Number, default: 108 },
    audioUrl: { type: String, default: '' },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category' },
  },
  { timestamps: true }
);

export const Mantra =
  mongoose.models.Mantra || mongoose.model('Mantra', mantraSchema);
