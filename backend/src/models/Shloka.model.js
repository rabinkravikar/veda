import mongoose from 'mongoose';
import { createLocalizedTextSchema } from './plugins/localized.schema.js';
import { createAccessPolicySchema } from './plugins/access-policy.schema.js';
import { createRightsReviewSchema } from './plugins/rights-review.schema.js';
import { scriptureItemSourceProvenanceSchema } from './scripture-import-provenance.schema.js';
import { createContentPathSchema } from './plugins/content-path.schema.js';

const rightsSchema = new mongoose.Schema(
  {
    basis: { type: String, enum: ['unknown', 'original', 'public_domain', 'licensed'], default: 'unknown' },
    translator: { type: String, trim: true, default: '' },
    rightsHolder: { type: String, trim: true, default: '' },
    sourceReference: { type: String, trim: true, default: '' },
    publicDomainBasis: { type: String, trim: true, default: '' },
    licenseName: { type: String, trim: true, default: '' },
    licenseUrl: { type: String, trim: true, default: '' },
    permissionReference: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const wordMeaningSchema = new mongoose.Schema(
  {
    word: { type: String, trim: true, default: '' },
    transliterationIAST: { type: String, trim: true, default: '' },
    meaning: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
    rights: { type: rightsSchema, default: () => ({}) },
  },
  { _id: false }
);

const traditionalCommentarySchema = new mongoose.Schema(
  {
    tradition: { type: String, trim: true, default: '' },
    commentator: { type: String, trim: true, default: '' },
    workTitle: { type: String, trim: true, default: '' },
    text: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
    sourceReference: { type: String, trim: true, default: '' },
    rights: { type: rightsSchema, default: () => ({}) },
  },
  { _id: false }
);

const shlokaSchema = new mongoose.Schema(
  {
    scripture: { type: mongoose.Schema.Types.ObjectId, ref: 'Scripture', index: true },
    scriptureSlug: { type: String, required: true, index: true },
    taxonomyTopicId: { type: String, trim: true, maxlength: 128, default: '', index: true },
    contentPath: { type: createContentPathSchema(), default: undefined },
    chapterNumber: { type: Number, required: true },
    verseNumber: { type: Number, required: true },
    contributor: { type: String, trim: true, default: '', maxlength: 300 },
    sanskritDevanagari: { type: String, default: '' },
    sanskritRights: { type: rightsSchema, default: () => ({}) },
    transliterationIAST: { type: String, default: '', trim: true },
    transliterationRights: { type: rightsSchema, default: () => ({}) },
    padachheda: { type: String, default: '' },
    padachhedaRights: { type: rightsSchema, default: () => ({}) },
    wordByWordMeaning: { type: [wordMeaningSchema], default: [] },
    translation: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
    translationRights: { type: rightsSchema, default: () => ({}) },
    bhavartha: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
    bhavarthaRights: { type: rightsSchema, default: () => ({}) },
    commentary: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
    commentaryRights: { type: rightsSchema, default: () => ({}) },
    traditionalCommentaries: { type: [traditionalCommentarySchema], default: [] },
    sourceReferences: [{ type: String, trim: true }],
    sourceOrder: { type: Number, default: undefined },
    sourceNumbering: { type: String, default: '' },
    sourceProvenance: { type: scriptureItemSourceProvenanceSchema, default: undefined },
    relatedVerses: [{ type: String, trim: true }],
    chandas: { type: String, default: '' },
    audioUrl: { type: String, default: '' },
    audioRights: { type: rightsSchema, default: () => ({}) },
    tags: [{ type: String }],
    isFeaturedDaily: { type: Boolean, default: false, index: true },
    rightsReview: { type: createRightsReviewSchema(), default: () => ({}) },
    status: { type: String, enum: ['draft', 'published', 'archived'], default: 'draft', index: true },
    accessPolicy: { type: createAccessPolicySchema(), default: () => ({ anyOf: ['public'] }) },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

shlokaSchema.index({ scriptureSlug: 1, chapterNumber: 1, verseNumber: 1 }, { unique: true });

export const Shloka =
  mongoose.models.Shloka || mongoose.model('Shloka', shlokaSchema);
