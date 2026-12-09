import mongoose from 'mongoose';
import { createLocalizedTextSchema } from './plugins/localized.schema.js';
import { createAccessPolicySchema } from './plugins/access-policy.schema.js';
import { createRightsReviewSchema } from './plugins/rights-review.schema.js';
import { createContentPathSchema } from './plugins/content-path.schema.js';

const contentRightsSchema = new mongoose.Schema({
  basis: { type: String, enum: ['unknown', 'original', 'public_domain', 'licensed'], default: 'unknown' },
  translator: { type: String, trim: true, default: '' },
  rightsHolder: { type: String, trim: true, default: '' },
  sourceReference: { type: String, trim: true, default: '' },
  publicDomainBasis: { type: String, trim: true, default: '' },
  licenseName: { type: String, trim: true, default: '' },
  licenseUrl: { type: String, trim: true, default: '' },
  permissionReference: { type: String, trim: true, default: '' },
}, { _id: false });

const bhajanSchema = new mongoose.Schema({
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  title: { type: createLocalizedTextSchema(), required: true },
  taxonomyTopicId: { type: String, trim: true, maxlength: 128, default: '', index: true },
  contentPath: { type: createContentPathSchema(), default: undefined },
  subtitle: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
  subtitleRights: { type: contentRightsSchema, default: () => ({}) },
  description: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
  descriptionRights: { type: contentRightsSchema, default: () => ({}) },
  deity: { type: String, required: true, trim: true, index: true },
  // Deliberately admin-defined rather than a fixed enum (e.g. Aarti, Chalisa, Kirtan).
  bhajanType: { type: String, required: true, trim: true, index: true, maxlength: 120 },
  bhajanCategory: { type: String, trim: true, default: 'Other Bhajan', maxlength: 120, index: true },
  occasion: { type: String, trim: true, default: '', maxlength: 500 },
  singer: { type: String, trim: true, default: '', maxlength: 300 },
  composer: { type: String, trim: true, default: '', maxlength: 300 },
  contributor: { type: String, trim: true, default: '', maxlength: 300 },
  internalNotes: { type: String, trim: true, default: '', maxlength: 4000 },
  lyrics: { type: String, default: '' },
  lyricsRights: { type: contentRightsSchema, default: () => ({}) },
  transliterationIAST: { type: String, default: '' },
  transliterationRights: { type: contentRightsSchema, default: () => ({}) },
  meaning: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
  meaningRights: { type: contentRightsSchema, default: () => ({}) },
  sourceReferences: { type: [String], default: [] },
  audioUrl: { type: String, default: '' },
  audioRights: { type: contentRightsSchema, default: () => ({}) },
  videoUrl: { type: String, default: '' },
  videoRights: { type: contentRightsSchema, default: () => ({}) },
  coverImage: { type: String, default: '' },
  coverImageRights: { type: contentRightsSchema, default: () => ({}) },
  pdfUrl: { type: String, default: '' },
  pdfRights: { type: contentRightsSchema, default: () => ({}) },
  tags: { type: [String], default: [] },
  rightsReview: { type: createRightsReviewSchema(), default: () => ({}) },
  status: { type: String, enum: ['draft', 'published', 'archived'], default: 'draft', index: true },
  accessPolicy: { type: createAccessPolicySchema(), default: () => ({ anyOf: ['public'] }) },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  publishedAt: { type: Date, default: null },
}, { timestamps: true });

bhajanSchema.index({ status: 1, deity: 1, bhajanType: 1, updatedAt: -1 });

export const Bhajan = mongoose.models.Bhajan || mongoose.model('Bhajan', bhajanSchema);
