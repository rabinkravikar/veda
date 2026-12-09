import { z } from 'zod';
import { MANTRA_CATEGORIES } from '../models/Mantra.model.js';
import { PUJA_CATEGORIES } from '../models/PujaProcedure.model.js';

const slugSchema = z.string().trim().toLowerCase().min(3).max(160).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const localizedSchema = z.object({
  en: z.string().max(20000).optional().default(''),
  ne: z.string().max(20000).optional().default(''),
  hi: z.string().max(20000).optional().default(''),
  sa: z.string().max(20000).optional().default(''),
}).strict();
const titleSchema = z.object({
  en: z.string().trim().min(1).max(300),
  ne: z.string().max(300).optional().default(''),
  hi: z.string().max(300).optional().default(''),
  sa: z.string().max(300).optional().default(''),
}).strict();
const taxonomyTopicIdSchema = z.string().trim().max(128).optional();
const optionalText = (max = 20000) => z.string().max(max).optional().default('');
const optionalName = () => z.string().trim().max(300).optional().default('');
const stringList = (maxItems = 100) => z.array(z.string().trim().min(1).max(2000)).max(maxItems).optional().default([]);
const accessPolicySchema = z.object({
  anyOf: z.array(z.enum(['public', 'premium', 'sangha', 'individual_purchase', 'restricted'])).min(1).max(5).default(['public']),
  allowedUserIds: z.array(z.string().trim().min(1).max(128)).max(1000).optional().default([]),
  price: z.number().min(0).nullable().optional(),
  currency: z.enum(['AED', 'USD', 'INR', 'NPR']).nullable().optional(),
}).strict().superRefine((policy, context) => {
  if (policy.anyOf.includes('restricted') && (policy.anyOf.length !== 1 || !policy.allowedUserIds.length)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['allowedUserIds'], message: 'Restricted content must use only the restricted policy and name at least one allowed account.' });
  }
  if (!policy.anyOf.includes('restricted') && policy.allowedUserIds.length) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['allowedUserIds'], message: 'allowedUserIds can be used only with the restricted policy.' });
  }
});
const requiredLocalizedTextSchema = localizedSchema.extend({ en: z.string().trim().min(1).max(20000) });
const safeMediaUrl = z.string().max(2000).refine(
  (value) => !value || (value.startsWith('/') && !value.startsWith('//')) || /^https:\/\//i.test(value),
  'Use an HTTPS URL or a local absolute path.'
).optional().default('');
export const rightsSchema = z.object({
  basis: z.enum(['unknown', 'original', 'public_domain', 'licensed']).optional().default('unknown'),
  translator: optionalText(300),
  rightsHolder: optionalText(300),
  sourceReference: optionalText(2000),
  publicDomainBasis: optionalText(2000),
  licenseName: optionalText(300),
  licenseUrl: safeMediaUrl,
  permissionReference: optionalText(1000),
}).strict().superRefine((rights, context) => {
  if (rights.basis === 'original' && !rights.translator.trim()) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['translator'], message: 'Name the author/translator of original work.' });
  }
  if (rights.basis === 'public_domain' && (!rights.sourceReference.trim() || !rights.publicDomainBasis.trim())) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['publicDomainBasis'], message: 'Record the source and the basis for the public-domain determination.' });
  }
  if (rights.basis === 'licensed' && (!rights.rightsHolder.trim() || !rights.licenseName.trim() || (!rights.licenseUrl.trim() && !rights.permissionReference.trim()))) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['licenseName'], message: 'Record the rights holder, license, and a license URL or permission reference.' });
  }
});
const initiationSchema = z.enum(['not_reviewed', 'required', 'not_required', 'tradition_dependent']).optional().default('not_reviewed');

const mantraSchema = z.object({
  slug: slugSchema,
  title: titleSchema,
  taxonomyTopicId: taxonomyTopicIdSchema,
  category: z.enum(MANTRA_CATEGORIES),
  deity: z.string().trim().min(1).max(300),
  contributor: optionalName(),
  rishi: optionalText(300),
  chandas: optionalText(300),
  tradition: z.enum(['Vedic', 'Puranic', 'Stotra', 'Agamic', 'Bija', 'Shanti', 'Shaiva', 'Shakta', 'Vaishnava', 'Ganapatya', 'Surya', 'Navagraha', 'Kavacha', 'Sukta']).optional().default('Vedic'),
  sanskritText: optionalText(),
  transliterationIAST: optionalText(),
  sanskritRights: rightsSchema.optional().default({}),
  transliterationRights: rightsSchema.optional().default({}),
  meaning: localizedSchema.optional().default({}),
  meaningRights: rightsSchema.optional().default({}),
  viniyoga: localizedSchema.optional().default({}),
  viniyogaRights: rightsSchema.optional().default({}),
  nyasa: localizedSchema.optional().default({}),
  nyasaRights: rightsSchema.optional().default({}),
  traditionalReferences: stringList(),
  audioPronunciationUrl: safeMediaUrl,
  audioPronunciationRights: rightsSchema.optional().default({}),
  audioRecitationUrl: safeMediaUrl,
  audioRecitationRights: rightsSchema.optional().default({}),
  japaInstructions: localizedSchema.optional().default({}),
  japaInstructionsRights: rightsSchema.optional().default({}),
  relatedPractices: stringList(),
  recommendedCount: z.number().int().min(1).max(100000).optional().default(108),
  initiationStatus: initiationSchema,
  initiationNote: localizedSchema.optional().default({}),
  initiationNoteRights: rightsSchema.optional().default({}),
  accessPolicy: accessPolicySchema.optional().default({ anyOf: ['public'] }),
}).strict();

const samagriItemSchema = z.object({
  item: localizedSchema.optional().default({}),
  quantity: optionalText(200),
  isOptional: z.boolean().optional().default(false),
}).strict();
const stepSchema = z.object({
  stepNumber: z.number().int().min(1).max(1000),
  title: localizedSchema.optional().default({}),
  sanskritMantra: optionalText(),
  mantraRights: rightsSchema.optional().default({}),
  instruction: localizedSchema.optional().default({}),
}).strict();
const mantraItemSchema = z.object({
  title: optionalText(300),
  sanskritText: optionalText(),
  transliterationIAST: optionalText(),
  reference: optionalText(2000),
  rights: rightsSchema.optional().default({}),
}).strict();
const shlokaItemSchema = z.object({
  title: optionalText(300),
  sanskritDevanagari: optionalText(),
  transliterationIAST: optionalText(),
  meaning: localizedSchema.optional().default({}),
  reference: optionalText(2000),
  rights: rightsSchema.optional().default({}),
}).strict();
const pujaSchema = z.object({
  slug: slugSchema,
  title: titleSchema,
  taxonomyTopicId: taxonomyTopicIdSchema,
  category: z.enum(PUJA_CATEGORIES),
  deity: z.string().trim().min(1).max(300),
  contributor: optionalName(),
  occasion: optionalText(500),
  durationMinutes: z.number().int().min(0).max(10000).optional().default(0),
  difficultyLevel: z.enum(['Beginner', 'Intermediate', 'Elaborate Vedic']).optional().default('Beginner'),
  overview: localizedSchema.optional().default({}),
  samagriList: z.array(samagriItemSchema).max(1000).optional().default([]),
  preparation: localizedSchema.optional().default({}),
  sankalpa: localizedSchema.optional().default({}),
  mantras: z.array(mantraItemSchema).max(1000).optional().default([]),
  steps: z.array(stepSchema).max(1000).optional().default([]),
  relevantShlokas: z.array(shlokaItemSchema).max(1000).optional().default([]),
  closingProcedures: localizedSchema.optional().default({}),
  scripturalReferences: stringList(),
  procedureRights: rightsSchema.optional().default({}),
  pdfUrl: safeMediaUrl,
  pdfRights: rightsSchema.optional().default({}),
  vidhiNotes: localizedSchema.optional().default({}),
  initiationStatus: initiationSchema,
  initiationNote: localizedSchema.optional().default({}),
  accessPolicy: accessPolicySchema.optional().default({ anyOf: ['public'] }),
}).strict();

const bhajanSchema = z.object({
  slug: slugSchema,
  title: titleSchema,
  taxonomyTopicId: taxonomyTopicIdSchema,
  subtitle: localizedSchema.optional().default({}),
  subtitleRights: rightsSchema.optional().default({}),
  description: localizedSchema.optional().default({}),
  descriptionRights: rightsSchema.optional().default({}),
  deity: z.string().trim().min(1).max(300),
  // Free-form but bounded so Master Admin can add new devotional forms without a code release.
  bhajanType: z.string().trim().min(1).max(120),
  bhajanCategory: z.string().trim().min(1).max(120).optional().default('Other Bhajan'),
  occasion: optionalText(500),
  singer: optionalText(300),
  composer: optionalText(300),
  contributor: optionalName(),
  internalNotes: z.string().trim().max(4000).optional().default(''),
  lyrics: optionalText(),
  lyricsRights: rightsSchema.optional().default({}),
  transliterationIAST: optionalText(),
  transliterationRights: rightsSchema.optional().default({}),
  meaning: localizedSchema.optional().default({}),
  meaningRights: rightsSchema.optional().default({}),
  sourceReferences: stringList(200),
  audioUrl: safeMediaUrl,
  audioRights: rightsSchema.optional().default({}),
  videoUrl: safeMediaUrl,
  videoRights: rightsSchema.optional().default({}),
  coverImage: safeMediaUrl,
  coverImageRights: rightsSchema.optional().default({}),
  pdfUrl: safeMediaUrl,
  pdfRights: rightsSchema.optional().default({}),
  tags: stringList(200),
  accessPolicy: accessPolicySchema.optional().default({ anyOf: ['public'] }),
}).strict();

const shlokaSchema = z.object({
  scriptureSlug: z.string().trim().min(1).max(160).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  taxonomyTopicId: taxonomyTopicIdSchema,
  chapterNumber: z.number().int().min(1).max(10000),
  verseNumber: z.number().int().min(1).max(100000),
  contributor: optionalName(),
  sanskritDevanagari: optionalText(),
  sanskritRights: rightsSchema.optional().default({}),
  transliterationIAST: optionalText(),
  transliterationRights: rightsSchema.optional().default({}),
  padachheda: optionalText(),
  padachhedaRights: rightsSchema.optional().default({}),
  wordByWordMeaning: z.array(z.object({
    word: z.string().trim().min(1).max(300),
    transliterationIAST: optionalText(300),
    meaning: localizedSchema.optional().default({}),
    rights: rightsSchema.optional().default({}),
  }).strict()).max(500).optional().default([]),
  translation: localizedSchema.optional().default({}),
  translationRights: rightsSchema.optional().default({}),
  bhavartha: localizedSchema.optional().default({}),
  bhavarthaRights: rightsSchema.optional().default({}),
  commentary: localizedSchema.optional().default({}),
  commentaryRights: rightsSchema.optional().default({}),
  traditionalCommentaries: z.array(z.object({
    tradition: optionalText(300),
    commentator: optionalText(300),
    workTitle: optionalText(500),
    text: localizedSchema.optional().default({}),
    sourceReference: optionalText(2000),
    rights: rightsSchema.optional().default({}),
  }).strict()).max(100).optional().default([]),
  sourceReferences: stringList(200),
  relatedVerses: z.array(z.string().trim().regex(/^[a-z0-9-]{1,120}:\d{1,5}:\d{1,6}$/i)).max(200).optional().default([]),
  chandas: optionalText(300),
  audioUrl: safeMediaUrl,
  audioRights: rightsSchema.optional().default({}),
  tags: stringList(200),
  isFeaturedDaily: z.boolean().optional().default(false),
  accessPolicy: accessPolicySchema.optional().default({ anyOf: ['public'] }),
}).strict();

const chapterSchema = z.object({
  number: z.number().int().min(1).max(10000),
  title: titleSchema,
  summary: localizedSchema.optional().default({}),
  versesCount: z.number().int().min(0).max(1000000).optional().default(0),
}).strict();
const scriptureSchema = z.object({
  slug: slugSchema,
  title: titleSchema,
  taxonomyTopicId: taxonomyTopicIdSchema,
  tradition: z.enum(['Shruti', 'Smriti', 'Itihasa', 'Purana', 'Agama', 'Darshana']),
  classification: z.enum(['Rigveda', 'Yajurveda', 'Samaveda', 'Atharvaveda', 'Upanishad', 'BhagavadGita', 'Ramayana', 'Mahabharata', 'Purana', 'DharmaShastra', 'Itihasa', 'Smriti', 'Agama', 'Darshana', 'Other']),
  description: requiredLocalizedTextSchema,
  sageCompiler: optionalText(300),
  contributor: optionalName(),
  totalChapters: z.number().int().min(0).max(10000).optional().default(0),
  totalVerses: z.number().int().min(0).max(10000000).optional().default(0),
  chapters: z.array(chapterSchema).max(10000).optional().default([]).superRefine((chapters, context) => {
    const numbers = chapters.map((chapter) => chapter.number);
    if (new Set(numbers).size !== numbers.length) context.addIssue({ code: z.ZodIssueCode.custom, message: 'Chapter numbers must be unique.' });
  }),
  sourceReferences: stringList(200),
  coverImage: safeMediaUrl,
  isFeatured: z.boolean().optional().default(false),
  accessPolicy: accessPolicySchema.optional().default({ anyOf: ['public'] }),
}).strict();

const makeUpdateSchema = (schema) => schema.partial().strict().refine((value) => Object.keys(value).length > 0, 'Provide at least one editable field.');
const reviewSchema = z.object({ status: z.enum(['draft', 'published', 'archived']) }).strict();
const reviewNoteSchema = z.string().trim().min(10).max(4000);
export const rightsReviewDecisionSchema = z.discriminatedUnion('status', [
  z.object({
    status: z.literal('reviewed'),
    sourceEdition: z.string().trim().min(3).max(1000),
    licenseBasis: z.string().trim().min(10).max(3000),
    note: reviewNoteSchema,
  }).strict(),
  z.object({
    status: z.literal('rejected'),
    sourceEdition: optionalText(1000),
    licenseBasis: optionalText(3000),
    note: reviewNoteSchema,
  }).strict(),
  z.object({ status: z.literal('pending'), note: reviewNoteSchema }).strict(),
]);

export const createMantraSchema = mantraSchema;
export const updateMantraSchema = makeUpdateSchema(mantraSchema);
export const createPujaProcedureSchema = pujaSchema;
export const updatePujaProcedureSchema = makeUpdateSchema(pujaSchema);
export const createBhajanSchema = bhajanSchema;
export const updateBhajanSchema = makeUpdateSchema(bhajanSchema);
export const createShlokaSchema = shlokaSchema;
export const updateShlokaSchema = makeUpdateSchema(shlokaSchema);
export const createScriptureSchema = scriptureSchema;
export const updateScriptureSchema = makeUpdateSchema(scriptureSchema);
export const sacredReviewSchema = reviewSchema;
