import mongoose from 'mongoose';
import { createLocalizedTextSchema } from './plugins/localized.schema.js';
import { createAccessPolicySchema } from './plugins/access-policy.schema.js';
import { JYOTISHA_KNOWLEDGE_TYPES } from '../config/jyotisha-knowledge.js';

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

const knowledgeLessonSchema = new mongoose.Schema({
  id: { type: String, trim: true, maxlength: 120 },
  title: { type: mongoose.Schema.Types.Mixed },
  summary: { type: mongoose.Schema.Types.Mixed, default: '' },
  durationMinutes: { type: Number, min: 0, max: 10000, default: 0 },
  videoUrl: { type: String, maxlength: 2000, default: '' },
  videoRights: { type: contentRightsSchema, default: () => ({}) },
  audioUrl: { type: String, maxlength: 2000, default: '' },
  audioRights: { type: contentRightsSchema, default: () => ({}) },
  references: [{ type: String, trim: true, maxlength: 2000 }],
}, { _id: false });
const knowledgeDetailsSchema = new mongoose.Schema({
  historicalBackground: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
  philosophicalFoundations: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
  scripturalSources: [{ type: String, trim: true, maxlength: 2000 }],
  deitySystems: [{ type: String, trim: true, maxlength: 1000 }],
  mantras: [{ type: String, trim: true, maxlength: 1000 }],
  yantras: [{ type: String, trim: true, maxlength: 1000 }],
  rituals: [{ type: String, trim: true, maxlength: 1000 }],
  upasana: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
  sampradaya: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
  guruShishya: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
  introduction: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
  detailedExplanation: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
  instructions: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
  benefits: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
  limitations: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
  precautions: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
  sanskritTerms: [{
    term: { type: String, trim: true, maxlength: 300 },
    transliterationIAST: { type: String, trim: true, maxlength: 300, default: '' },
    meaning: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
  }],
  references: [{ type: String, trim: true, maxlength: 2000 }],
  media: {
    imageUrl: { type: String, maxlength: 2000, default: '' },
    imageRights: { type: contentRightsSchema, default: () => ({}) },
    videoUrl: { type: String, maxlength: 2000, default: '' },
    videoRights: { type: contentRightsSchema, default: () => ({}) },
    audioUrl: { type: String, maxlength: 2000, default: '' },
    audioRights: { type: contentRightsSchema, default: () => ({}) },
    pdfUrl: { type: String, maxlength: 2000, default: '' },
    pdfRights: { type: contentRightsSchema, default: () => ({}) },
  },
  practiceClassification: { type: String, enum: ['scholarly', 'initiation_restricted', 'tradition_dependent'], default: 'scholarly' },
  initiationNotice: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
  course: {
    title: { type: mongoose.Schema.Types.Mixed, default: '' },
    format: { type: String, enum: ['none', 'course', 'guided_session', 'lesson'], default: 'none' },
    lessons: { type: [knowledgeLessonSchema], default: [] },
  },
}, { _id: false, strict: true });

const jyotishaDetailsSchema = new mongoose.Schema({
  systemName: { type: String, trim: true, maxlength: 120, default: '' },
  methodologyName: { type: String, trim: true, maxlength: 120, default: '' },
  subjectName: { type: String, trim: true, maxlength: 180, default: '' },
  houseNumber: { type: Number, min: 1, max: 12 },
  padaNumber: { type: Number, min: 1, max: 4 },
  vargaNumber: { type: Number, min: 1, max: 60 },
}, { _id: false, strict: true });

const jivanLifeEventSchema = new mongoose.Schema({
  date: { type: String, trim: true, maxlength: 120, default: '' },
  place: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
  sourceReferences: [{ type: String, trim: true, maxlength: 2000 }],
}, { _id: false, strict: true });

const jivanDarshanProfileSchema = new mongoose.Schema({
  displayName: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
  alternateNames: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
  biography: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
  tradition: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
  lineage: { type: createLocalizedTextSchema({ requiredEn: false }), default: () => ({}) },
  birth: { type: jivanLifeEventSchema, default: () => ({}) },
  death: { type: jivanLifeEventSchema, default: () => ({}) },
}, { _id: false, strict: true });

const articleSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    title: { type: createLocalizedTextSchema(), required: true },
    subtitle: { type: createLocalizedTextSchema({ requiredEn: false }) },
    description: { type: createLocalizedTextSchema({ requiredEn: false }) },
    summary: { type: createLocalizedTextSchema({ requiredEn: false }) },
    body: { type: createLocalizedTextSchema(), required: true },
    bodyFormat: { type: String, enum: ['plain_text', 'markdown'], default: 'plain_text' },
    notes: { type: String, trim: true, maxlength: 4000, default: '' },
    moduleType: {
      type: String,
      enum: ['vedic_knowledge', 'blog', 'tantra_agama', 'yoga_meditation', 'astrology_knowledge', 'jivan_darshan', 'website_page'],
      default: 'blog',
      index: true,
    },
    jyotishaType: { type: String, enum: ['', ...JYOTISHA_KNOWLEDGE_TYPES], default: '', index: true },
    jyotishaDetails: { type: jyotishaDetailsSchema, default: () => ({}) },
    jivanDarshanProfile: { type: jivanDarshanProfileSchema, default: undefined },
    newsLane: { type: String, enum: ['religious_news', 'astrology_news'], default: null, index: true },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category' },
    categoryLabel: { type: String, default: 'Sanatana Dharma' },
    taxonomyTopicId: { type: String, trim: true, default: '' },
    contentPath: {
      section: { type: String, trim: true, maxlength: 120, default: '' },
      subsection: { type: String, trim: true, maxlength: 120, default: '' },
      category: { type: String, trim: true, maxlength: 120, default: '' },
      subcategory: { type: String, trim: true, maxlength: 120, default: '' },
      topic: { type: String, trim: true, maxlength: 120, default: '' },
    },
    knowledgeDetails: { type: knowledgeDetailsSchema, default: () => ({}) },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    authorName: { type: String, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', immutable: true },
    editedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    sourceReferences: { type: [String], default: [] },
    contentRights: { type: contentRightsSchema, default: () => ({}) },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    approvedAt: { type: Date },
    publishedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    publishedAt: { type: Date },
    scheduledPublishAt: { type: Date, index: true },
    scheduledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    scheduleBlockedReason: { type: String, trim: true, maxlength: 1000, default: '' },
    publicationDate: { type: String, trim: true, default: '', match: /^\d{4}-\d{2}-\d{2}$/ },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    isScholarVerified: { type: Boolean, default: false },
    coverImage: { type: String, default: '' },
    coverImageRights: { type: contentRightsSchema, default: () => ({}) },
    tags: [{ type: String, trim: true }],
    readingTimeMinutes: { type: Number, default: 6 },
    status: {
      type: String,
      enum: ['draft', 'approved', 'scheduled', 'published', 'archived'],
      default: 'draft',
      index: true,
    },
    viewsCount: { type: Number, default: 0 },
    accessPolicy: { type: createAccessPolicySchema(), default: () => ({ anyOf: ['public'] }) },
    seo: {
      title: { type: String, trim: true, maxlength: 160, default: '' },
      description: { type: String, trim: true, maxlength: 320, default: '' },
      keywords: [{ type: String, trim: true }],
      canonicalPath: { type: String, trim: true, maxlength: 512, default: '' },
      indexable: { type: Boolean, default: true },
    },
  },
  { timestamps: true }
);

articleSchema.index({ moduleType: 1, status: 1, createdAt: -1 });
articleSchema.index({ newsLane: 1, status: 1, createdAt: -1 });
articleSchema.index({ status: 1, scheduledPublishAt: 1 });

export const Article =
  mongoose.models.Article || mongoose.model('Article', articleSchema);
