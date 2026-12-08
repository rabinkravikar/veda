import mongoose from 'mongoose';
import { createLocalizedTextSchema } from './plugins/localized.schema.js';

const chapterSummarySchema = new mongoose.Schema(
  {
    number: { type: Number, required: true },
    title: { type: createLocalizedTextSchema(), required: true },
    summary: { type: createLocalizedTextSchema({ requiredEn: false }) },
    versesCount: { type: Number, default: 0 },
  },
  { _id: false }
);

const scriptureSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    title: { type: createLocalizedTextSchema(), required: true },
    tradition: {
      type: String,
      enum: ['Shruti', 'Smriti', 'Itihasa', 'Purana', 'Agama', 'Darshana'],
      required: true,
      index: true,
    },
    classification: {
      type: String,
      enum: [
        'Rigveda',
        'Yajurveda',
        'Samaveda',
        'Atharvaveda',
        'Upanishad',
        'BhagavadGita',
        'Purana',
        'Agama',
        'Other',
      ],
      required: true,
      index: true,
    },
    description: { type: createLocalizedTextSchema(), required: true },
    sageCompiler: { type: String, default: 'Maharshi Veda Vyasa' },
    totalChapters: { type: Number, default: 1 },
    totalVerses: { type: Number, default: 0 },
    chapters: [chapterSummarySchema],
    coverImage: { type: String, default: '' },
    isFeatured: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const Scripture =
  mongoose.models.Scripture || mongoose.model('Scripture', scriptureSchema);
