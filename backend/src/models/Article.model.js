import mongoose from 'mongoose';
import { createLocalizedTextSchema } from './plugins/localized.schema.js';

const articleSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    title: { type: createLocalizedTextSchema(), required: true },
    summary: { type: createLocalizedTextSchema({ requiredEn: false }) },
    body: { type: createLocalizedTextSchema(), required: true },
    moduleType: {
      type: String,
      enum: ['vedic_knowledge', 'blog', 'tantra_agama', 'yoga_meditation'],
      default: 'blog',
      index: true,
    },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category' },
    categoryLabel: { type: String, default: 'Sanatana Dharma' },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    authorName: { type: String, default: 'Veda Dharma Scholarly Council' },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    isScholarVerified: { type: Boolean, default: true },
    coverImage: { type: String, default: '' },
    tags: [{ type: String, trim: true }],
    readingTimeMinutes: { type: Number, default: 6 },
    status: {
      type: String,
      enum: ['draft', 'published', 'archived'],
      default: 'published',
      index: true,
    },
    viewsCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

articleSchema.index({ moduleType: 1, status: 1, createdAt: -1 });

export const Article =
  mongoose.models.Article || mongoose.model('Article', articleSchema);
