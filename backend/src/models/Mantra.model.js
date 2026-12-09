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
    taxonomyTopicId: { type: String, trim: true, maxlength: 128, default: '', index: true },
    contentPath: { type: createContentPathSchema(), default: undefined },
    category: { type: String, trim: true, maxlength: 120, required: true, index: true },
    deity: { type: String, required: true, trim: true, index: true },
    contributor: { type: String, trim: true, default: '', maxlength: 300 },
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
    sanskritRights: { type: contentRightsSchema, default: () => ({}) },
    transliterationRights: { type: contentRightsSchema, default: () => ({}) },
    meaningRights: { type: contentRightsSchema, default: () => ({}) },
    viniyoga: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
    viniyogaRights: { type: contentRightsSchema, default: () => ({}) },
    nyasa: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
    nyasaRights: { type: contentRightsSchema, default: () => ({}) },
    traditionalReferences: { type: [String], default: [] },
    audioPronunciationUrl: { type: String, default: '' },
    audioPronunciationRights: { type: contentRightsSchema, default: () => ({}) },
    audioRecitationUrl: { type: String, default: '' },
    audioRecitationRights: { type: contentRightsSchema, default: () => ({}) },
    japaInstructions: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
    japaInstructionsRights: { type: contentRightsSchema, default: () => ({}) },
    relatedPractices: { type: [String], default: [] },
    recommendedCount: { type: Number, min: 1, default: 108 },
    initiationStatus: {
      type: String,
      enum: ['not_reviewed', 'required', 'not_required', 'tradition_dependent'],
      default: 'not_reviewed',
      index: true,
    },
    initiationNote: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
    initiationNoteRights: { type: contentRightsSchema, default: () => ({}) },
    rightsReview: { type: createRightsReviewSchema(), default: () => ({}) },
    status: { type: String, enum: ['draft', 'published', 'archived'], default: 'draft', index: true },
    accessPolicy: { type: createAccessPolicySchema(), default: () => ({ anyOf: ['public'] }) },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const Mantra =
  mongoose.models.Mantra || mongoose.model('Mantra', mantraSchema);
