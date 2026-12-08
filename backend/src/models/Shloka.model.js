import mongoose from 'mongoose';
import { createLocalizedTextSchema } from './plugins/localized.schema.js';

const shlokaSchema = new mongoose.Schema(
  {
    scripture: { type: mongoose.Schema.Types.ObjectId, ref: 'Scripture', index: true },
    scriptureSlug: { type: String, required: true, index: true },
    chapterNumber: { type: Number, required: true },
    verseNumber: { type: Number, required: true },
    sanskritDevanagari: { type: String, required: true, trim: true },
    transliterationIAST: { type: String, default: '', trim: true },
    padachheda: { type: String, default: '' },
    translation: { type: createLocalizedTextSchema(), required: true },
    commentary: { type: createLocalizedTextSchema({ requiredEn: false }) },
    chandas: { type: String, default: 'Anushtubh' },
    audioUrl: { type: String, default: '' },
    tags: [{ type: String }],
    isFeaturedDaily: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

shlokaSchema.index({ scriptureSlug: 1, chapterNumber: 1, verseNumber: 1 }, { unique: true });

export const Shloka =
  mongoose.models.Shloka || mongoose.model('Shloka', shlokaSchema);
