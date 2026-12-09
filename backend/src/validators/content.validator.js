import { z } from 'zod';
import { ACCESS_REQUIREMENTS } from '../models/plugins/access-policy.schema.js';
import { rightsSchema } from './sacred-content.validator.js';

const slugSchema = z.string().trim().toLowerCase().min(3).max(160).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug may contain lowercase letters, numbers, and single hyphens only');
const localizedTextSchema = z.object({
  en: z.string().min(1, 'English text is required'),
  ne: z.string().optional().default(''),
  hi: z.string().optional().default(''),
  sa: z.string().optional().default(''),
});
const accessPolicySchema = z.object({
  anyOf: z.array(z.enum(ACCESS_REQUIREMENTS)).min(1).max(5),
  allowedUserIds: z.array(z.string().min(1).max(120)).max(500).optional(),
  price: z.number().min(0).nullable().optional(),
  currency: z.enum(['AED', 'USD', 'INR', 'NPR']).nullable().optional(),
});
const contentPathSchema = z.object({
  section: z.string().max(120).optional(),
  subsection: z.string().max(120).optional(),
  category: z.string().max(120).optional(),
  subcategory: z.string().max(120).optional(),
  topic: z.string().max(120).optional(),
}).strict();
const coverImageSchema = z.string().max(2000).refine(
  (value) => !value || (value.startsWith('/') && !value.startsWith('//')) || /^https:\/\//i.test(value),
  'Cover image must use HTTPS or a local absolute path'
);
const isValidDateOnly = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  if (year < 1) return false;
  const parsed = new Date(0);
  parsed.setUTCHours(0, 0, 0, 0);
  parsed.setUTCFullYear(year, month - 1, day);
  return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day;
};
const publicationDateSchema = z.string().trim().refine((value) => value === '' || isValidDateOnly(value), 'Use a real calendar date in YYYY-MM-DD format.');
const seoSchema = z.object({
  title: z.string().max(160).optional(),
  description: z.string().max(320).optional(),
  keywords: z.array(z.string().max(80)).max(30).optional(),
});
const knowledgeLocalizedSchema = z.object({
  en: z.string().max(20000).optional().default(''),
  ne: z.string().max(20000).optional().default(''),
  hi: z.string().max(20000).optional().default(''),
  sa: z.string().max(20000).optional().default(''),
}).strict();
const knowledgeLocalizedMetadataSchema = knowledgeLocalizedSchema.refine((value) => Object.values(value).some((part) => part.trim()), 'Provide text in at least one supported language.');
const knowledgeListSchema = z.array(z.string().trim().min(1).max(2000)).max(200).optional().default([]);
const knowledgeMediaUrl = z.string().max(2000).refine(
  (value) => !value || (value.startsWith('/') && !value.startsWith('//')) || /^https:\/\//i.test(value),
  'Use an HTTPS URL or a local absolute path.'
).optional().default('');
const knowledgeDetailsSchema = z.object({
  historicalBackground: knowledgeLocalizedSchema.optional().default({}),
  philosophicalFoundations: knowledgeLocalizedSchema.optional().default({}),
  scripturalSources: knowledgeListSchema,
  deitySystems: knowledgeListSchema,
  mantras: knowledgeListSchema,
  yantras: knowledgeListSchema,
  rituals: knowledgeListSchema,
  upasana: knowledgeLocalizedSchema.optional().default({}),
  sampradaya: knowledgeLocalizedSchema.optional().default({}),
  guruShishya: knowledgeLocalizedSchema.optional().default({}),
  introduction: knowledgeLocalizedSchema.optional().default({}),
  detailedExplanation: knowledgeLocalizedSchema.optional().default({}),
  instructions: knowledgeLocalizedSchema.optional().default({}),
  benefits: knowledgeLocalizedSchema.optional().default({}),
  limitations: knowledgeLocalizedSchema.optional().default({}),
  precautions: knowledgeLocalizedSchema.optional().default({}),
  sanskritTerms: z.array(z.object({
    term: z.string().trim().min(1).max(300),
    transliterationIAST: z.string().max(300).optional().default(''),
    meaning: knowledgeLocalizedSchema.optional().default({}),
  }).strict()).max(300).optional().default([]),
  references: knowledgeListSchema,
  media: z.object({
    imageUrl: knowledgeMediaUrl,
    imageRights: rightsSchema.optional().default({}),
    videoUrl: knowledgeMediaUrl,
    videoRights: rightsSchema.optional().default({}),
    audioUrl: knowledgeMediaUrl,
    audioRights: rightsSchema.optional().default({}),
  }).strict().optional().default({}),
  practiceClassification: z.enum(['scholarly', 'initiation_restricted', 'tradition_dependent']).optional().default('scholarly'),
  initiationNotice: knowledgeLocalizedSchema.optional().default({}),
  course: z.object({
    title: z.union([z.string().max(300), knowledgeLocalizedMetadataSchema]).optional().default(''),
    format: z.enum(['none', 'course', 'guided_session', 'lesson']).optional().default('none'),
    lessons: z.array(z.object({
      id: z.string().trim().min(1).max(120),
      title: z.union([z.string().trim().min(1).max(300), knowledgeLocalizedMetadataSchema]),
      summary: z.union([z.string().max(4000), knowledgeLocalizedSchema]).optional().default(''),
      durationMinutes: z.number().int().min(0).max(10000).optional().default(0),
      videoUrl: knowledgeMediaUrl,
      videoRights: rightsSchema.optional().default({}),
      audioUrl: knowledgeMediaUrl,
      audioRights: rightsSchema.optional().default({}),
      references: knowledgeListSchema,
    }).strict()).max(200).optional().default([]),
  }).strict().optional().default({}),
}).strict();

export const createArticleSchema = z.object({
  slug: slugSchema,
  title: localizedTextSchema,
  subtitle: localizedTextSchema.optional(),
  description: localizedTextSchema.optional(),
  summary: localizedTextSchema.optional(),
  body: localizedTextSchema,
  notes: z.string().trim().max(4000).optional().default(''),
  moduleType: z.enum(['vedic_knowledge', 'blog', 'tantra_agama', 'yoga_meditation', 'astrology_knowledge']).default('blog'),
  newsLane: z.enum(['religious_news', 'astrology_news']).nullable().optional().default(null),
  categoryLabel: z.string().max(120).optional().default('Sanatana Dharma'),
  taxonomyTopicId: z.string().trim().min(1).max(120).nullable().optional(),
  contentPath: contentPathSchema.optional().default({}),
  knowledgeDetails: knowledgeDetailsSchema.optional().default({}),
  sourceReferences: z.array(z.string().trim().min(1).max(2000)).max(200).optional().default([]),
  contentRights: rightsSchema.optional().default({}),
  tags: z.array(z.string().max(80)).max(50).optional().default([]),
  readingTimeMinutes: z.number().int().min(1).max(120).optional().default(6),
  publicationDate: publicationDateSchema.optional().default(''),
  coverImage: coverImageSchema.optional().default(''),
  coverImageRights: rightsSchema.optional().default({}),
  accessPolicy: accessPolicySchema.optional().default({ anyOf: ['public'] }),
  seo: seoSchema.optional(),
}).superRefine((article, context) => {
  if (article.newsLane && article.moduleType !== 'blog') {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['moduleType'],
      message: 'News-lane articles must use the blog base module.',
    });
  }
});

export const updateArticleSchema = z.object({
  slug: slugSchema.optional(),
  title: localizedTextSchema.optional(),
  subtitle: localizedTextSchema.optional(),
  description: localizedTextSchema.optional(),
  summary: localizedTextSchema.optional(),
  body: localizedTextSchema.optional(),
  notes: z.string().trim().max(4000).optional(),
  moduleType: z.enum(['vedic_knowledge', 'blog', 'tantra_agama', 'yoga_meditation', 'astrology_knowledge']).optional(),
  categoryLabel: z.string().max(120).optional(),
  taxonomyTopicId: z.string().trim().min(1).max(120).nullable().optional(),
  contentPath: contentPathSchema.optional(),
  knowledgeDetails: knowledgeDetailsSchema.optional(),
  sourceReferences: z.array(z.string().trim().min(1).max(2000)).max(200).optional(),
  contentRights: rightsSchema.optional(),
  tags: z.array(z.string().max(80)).max(50).optional(),
  readingTimeMinutes: z.number().int().min(1).max(120).optional(),
  publicationDate: publicationDateSchema.optional(),
  coverImage: coverImageSchema.optional(),
  coverImageRights: rightsSchema.optional(),
  accessPolicy: accessPolicySchema.optional(),
  seo: seoSchema.optional(),
}).strict();

export const courseProgressUpdateSchema = z.object({
  completedLessons: z.array(z.string().trim().min(1).max(120)).max(200),
}).strict();
