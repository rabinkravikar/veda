import mongoose from 'mongoose';
import { createLocalizedTextSchema } from './plugins/localized.schema.js';
import { createAccessPolicySchema } from './plugins/access-policy.schema.js';
import { createRightsReviewSchema } from './plugins/rights-review.schema.js';
import { scriptureImportProvenanceSchema, scriptureItemSourceProvenanceSchema } from './scripture-import-provenance.schema.js';
import { createContentPathSchema } from './plugins/content-path.schema.js';

const chapterSummarySchema = new mongoose.Schema(
  {
    number: { type: Number, required: true },
    title: { type: createLocalizedTextSchema(), required: true },
    summary: { type: createLocalizedTextSchema({ requiredEn: false }) },
    versesCount: { type: Number, default: 0 },
    sourceProvenance: { type: scriptureItemSourceProvenanceSchema, default: undefined },
  },
  { _id: false }
);

const scriptureSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    title: { type: createLocalizedTextSchema(), required: true },
    taxonomyTopicId: { type: String, trim: true, maxlength: 128, default: '', index: true },
    contentPath: { type: createContentPathSchema(), default: undefined },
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
        'Ramayana',
        'Mahabharata',
        'Purana',
        'DharmaShastra',
        'Itihasa',
        'Smriti',
        'Agama',
        'Darshana',
        'Other',
      ],
      required: true,
      index: true,
    },
    description: { type: createLocalizedTextSchema(), required: true },
    sageCompiler: { type: String, default: 'Maharshi Veda Vyasa' },
    contributor: { type: String, trim: true, default: '', maxlength: 300 },
    totalChapters: { type: Number, default: 0 },
    totalVerses: { type: Number, default: 0 },
    chapters: [chapterSummarySchema],
    sourceReferences: [{ type: String, trim: true }],
    importProvenance: { type: scriptureImportProvenanceSchema, default: undefined },
    coverImage: { type: String, default: '' },
    isFeatured: { type: Boolean, default: false },
    rightsReview: { type: createRightsReviewSchema(), default: () => ({}) },
    status: { type: String, enum: ['draft', 'published', 'archived'], default: 'draft', index: true },
    accessPolicy: { type: createAccessPolicySchema(), default: () => ({ anyOf: ['public'] }) },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const Scripture =
  mongoose.models.Scripture || mongoose.model('Scripture', scriptureSchema);
