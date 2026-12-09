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

export const PUJA_CATEGORIES = [
  'Panchopachara',
  'Shodashopachara',
  'Vedic Puja',
  'Daily Puja',
  'Devata Puja',
  'Festival Puja',
  'Griha Puja',
  'Sanskara',
  'Vrata',
  'Special rituals',
];

const samagriItemSchema = new mongoose.Schema(
  {
    item: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
    quantity: { type: String, default: 'As needed' },
    isOptional: { type: Boolean, default: false },
  },
  { _id: false }
);

const pujaStepSchema = new mongoose.Schema(
  {
    stepNumber: { type: Number, required: true },
    title: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
    sanskritMantra: { type: String, default: '' },
    mantraRights: { type: contentRightsSchema, default: () => ({}) },
    instruction: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
  },
  { _id: false }
);

const mantraItemSchema = new mongoose.Schema(
  {
    title: { type: String, default: '' },
    sanskritText: { type: String, default: '' },
    transliterationIAST: { type: String, default: '' },
    reference: { type: String, default: '' },
    rights: {
      basis: { type: String, enum: ['unknown', 'original', 'public_domain', 'licensed'], default: 'unknown' },
      translator: { type: String, trim: true, default: '' }, rightsHolder: { type: String, trim: true, default: '' },
      sourceReference: { type: String, trim: true, default: '' }, publicDomainBasis: { type: String, trim: true, default: '' },
      licenseName: { type: String, trim: true, default: '' }, licenseUrl: { type: String, trim: true, default: '' }, permissionReference: { type: String, trim: true, default: '' },
    },
  },
  { _id: false }
);

const shlokaItemSchema = new mongoose.Schema(
  {
    title: { type: String, default: '' },
    sanskritDevanagari: { type: String, default: '' },
    transliterationIAST: { type: String, default: '' },
    meaning: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
    reference: { type: String, default: '' },
    rights: {
      basis: { type: String, enum: ['unknown', 'original', 'public_domain', 'licensed'], default: 'unknown' },
      translator: { type: String, trim: true, default: '' }, rightsHolder: { type: String, trim: true, default: '' },
      sourceReference: { type: String, trim: true, default: '' }, publicDomainBasis: { type: String, trim: true, default: '' },
      licenseName: { type: String, trim: true, default: '' }, licenseUrl: { type: String, trim: true, default: '' }, permissionReference: { type: String, trim: true, default: '' },
    },
  },
  { _id: false }
);

const pujaProcedureSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    title: { type: createLocalizedTextSchema(), required: true },
    taxonomyTopicId: { type: String, trim: true, maxlength: 128, default: '', index: true },
    contentPath: { type: createContentPathSchema(), default: undefined },
    category: { type: String, trim: true, maxlength: 120, required: true, index: true },
    deity: { type: String, required: true, index: true },
    contributor: { type: String, trim: true, default: '', maxlength: 300 },
    occasion: { type: String, default: '' },
    durationMinutes: { type: Number, min: 0, default: 0 },
    difficultyLevel: {
      type: String,
      enum: ['Beginner', 'Intermediate', 'Elaborate Vedic'],
      default: 'Beginner',
    },
    overview: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
    samagriList: { type: [samagriItemSchema], default: [] },
    preparation: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
    sankalpa: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
    mantras: { type: [mantraItemSchema], default: [] },
    steps: { type: [pujaStepSchema], default: [] },
    relevantShlokas: { type: [shlokaItemSchema], default: [] },
    closingProcedures: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
    scripturalReferences: { type: [String], default: [] },
    procedureRights: {
      basis: { type: String, enum: ['unknown', 'original', 'public_domain', 'licensed'], default: 'unknown' },
      translator: { type: String, trim: true, default: '' }, rightsHolder: { type: String, trim: true, default: '' },
      sourceReference: { type: String, trim: true, default: '' }, publicDomainBasis: { type: String, trim: true, default: '' },
      licenseName: { type: String, trim: true, default: '' }, licenseUrl: { type: String, trim: true, default: '' }, permissionReference: { type: String, trim: true, default: '' },
    },
    pdfUrl: { type: String, default: '' },
    pdfRights: { type: contentRightsSchema, default: () => ({}) },
    vidhiNotes: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
    initiationStatus: {
      type: String,
      enum: ['not_reviewed', 'required', 'not_required', 'tradition_dependent'],
      default: 'not_reviewed',
      index: true,
    },
    initiationNote: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
    rightsReview: { type: createRightsReviewSchema(), default: () => ({}) },
    status: { type: String, enum: ['draft', 'published', 'archived'], default: 'draft', index: true },
    accessPolicy: { type: createAccessPolicySchema(), default: () => ({ anyOf: ['public'] }) },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const PujaProcedure =
  mongoose.models.PujaProcedure ||
  mongoose.model('PujaProcedure', pujaProcedureSchema);
