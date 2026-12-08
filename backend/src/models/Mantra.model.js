import mongoose from 'mongoose';
import { createLocalizedTextSchema } from './plugins/localized.schema.js';
import { createAccessPolicySchema } from './plugins/access-policy.schema.js';

export const MANTRA_CATEGORIES = [
  'Vedic Mantras',
  'Shaiva Mantras',
  'Shakta Mantras',
  'Vaishnava Mantras',
  'Ganapatya Mantras',
  'Surya Mantras',
  'Navagraha Mantras',
  'Stotras',
  'Kavachas',
  'Suktas',
  'Beej Mantras',
];

const mantraSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    title: { type: createLocalizedTextSchema(), required: true },
    category: { type: String, enum: MANTRA_CATEGORIES, required: true, index: true },
    deity: { type: String, required: true, trim: true, index: true },
    rishi: { type: String, default: '' },
    chandas: { type: String, default: '' },
    tradition: {
      type: String,
      enum: ['Vedic', 'Puranic', 'Stotra', 'Agamic', 'Bija', 'Shanti', 'Shaiva', 'Shakta', 'Vaishnava', 'Ganapatya', 'Surya', 'Navagraha', 'Kavacha', 'Sukta'],
      default: 'Vedic',
    },
    sanskritText: { type: String, default: '' },
    transliterationIAST: { type: String, default: '' },
    transliteration: { type: String, default: '' },
    meaning: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
    viniyoga: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
    nyasa: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
    traditionalReferences: { type: [String], default: [] },
    audioPronunciationUrl: { type: String, default: '' },
    audioRecitationUrl: { type: String, default: '' },
    japaInstructions: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
    relatedPractices: { type: [String], default: [] },
    recommendedCount: { type: Number, min: 1, default: 108 },
    initiationStatus: {
      type: String,
      enum: ['not_reviewed', 'required', 'not_required', 'tradition_dependent'],
      default: 'not_reviewed',
      index: true,
    },
    initiationNote: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
    status: { type: String, enum: ['draft', 'published', 'archived'], default: 'draft', index: true },
    accessPolicy: { type: createAccessPolicySchema(), default: () => ({ anyOf: ['public'] }) },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const Mantra =
  mongoose.models.Mantra || mongoose.model('Mantra', mantraSchema);
