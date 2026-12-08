import mongoose from 'mongoose';
import { createLocalizedTextSchema } from './plugins/localized.schema.js';

const categorySchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: createLocalizedTextSchema(), required: true },
    description: { type: createLocalizedTextSchema({ requiredEn: false }) },
    domain: {
      type: String,
      enum: ['scripture', 'mantra', 'puja', 'article', 'tantra', 'yoga', 'astrology'],
      required: true,
      index: true,
    },
    parentCategory: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
    icon: { type: String, default: 'BookOpen' },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Category =
  mongoose.models.Category || mongoose.model('Category', categorySchema);
