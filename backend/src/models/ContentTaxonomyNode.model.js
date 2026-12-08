import mongoose from 'mongoose';
import { createLocalizedTextSchema } from './plugins/localized.schema.js';

export const CONTENT_TAXONOMY_LEVELS = Object.freeze([
  'section',
  'subsection',
  'category',
  'subcategory',
  'topic',
]);

const contentTaxonomyNodeSchema = new mongoose.Schema({
  slug: { type: String, required: true, lowercase: true, trim: true, maxlength: 160 },
  level: { type: String, enum: CONTENT_TAXONOMY_LEVELS, required: true, index: true },
  name: { type: createLocalizedTextSchema(), required: true },
  description: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
  parentId: { type: String, default: null, index: true },
  order: { type: Number, min: 0, default: 0 },
  isActive: { type: Boolean, default: true, index: true },
}, { timestamps: true });

contentTaxonomyNodeSchema.index({ parentId: 1, slug: 1 }, { unique: true });
contentTaxonomyNodeSchema.index({ level: 1, parentId: 1, order: 1 });

export const ContentTaxonomyNode = mongoose.models.ContentTaxonomyNode ||
  mongoose.model('ContentTaxonomyNode', contentTaxonomyNodeSchema);
