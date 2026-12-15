import { z } from 'zod';
import { ACCESS_REQUIREMENTS } from '../models/plugins/access-policy.schema.js';
import { JYOTISHA_KNOWLEDGE_TYPES } from '../config/jyotisha-knowledge.js';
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
  canonicalPath: z.string().trim().max(512).refine((value) => !value || (
    /^\/(?:[A-Za-z0-9._~-]+\/?)*$/.test(value) && !value.split('/').some((segment) => segment === '.' || segment === '..')
  ), 'Canonical path must be a safe path on this site.').optional(),
  indexable: z.boolean().optional(),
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
    pdfUrl: knowledgeMediaUrl,
    pdfRights: rightsSchema.optional().default({}),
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

const jivanLifeEventSchema = z.object({
  date: z.string().trim().max(120).optional().default(''),
  place: knowledgeLocalizedSchema.optional().default({}),
  sourceReferences: knowledgeListSchema,
}).strict().superRefine((event, context) => {
  const hasPlace = Object.values(event.place || {}).some((value) => value.trim());
  if ((event.date || hasPlace) && event.sourceReferences.length === 0) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['sourceReferences'], message: 'Cite each supplied birth or death date/place.' });
  }
});

const jivanDarshanProfileSchema = z.object({
  displayName: knowledgeLocalizedSchema.optional().default({}),
  alternateNames: knowledgeLocalizedSchema.optional().default({}),
  biography: knowledgeLocalizedSchema.optional().default({}),
  tradition: knowledgeLocalizedSchema.optional().default({}),
  lineage: knowledgeLocalizedSchema.optional().default({}),
  birth: jivanLifeEventSchema.optional().default({}),
  death: jivanLifeEventSchema.optional().default({}),
}).strict();

const jyotishaDetailsSchema = z.object({
  systemName: z.string().trim().max(120).optional().default(''),
  methodologyName: z.string().trim().max(120).optional().default(''),
  subjectName: z.string().trim().max(180).optional().default(''),
  houseNumber: z.number().int().min(1).max(12).optional(),
  padaNumber: z.number().int().min(1).max(4).optional(),
  vargaNumber: z.number().int().min(1).max(60).optional(),
}).strict();

const addJyotishaTypeIssues = (type, details = {}, context) => {
  const required = {
    system: ['systemName'],
    methodology: ['systemName', 'methodologyName'],
    planet: ['subjectName'],
    rashi: ['subjectName'],
    house: ['houseNumber'],
    nakshatra: ['subjectName'],
    pada: ['subjectName', 'padaNumber'],
    divisional_chart: ['vargaNumber'],
    yoga: ['subjectName'],
    dosha: ['subjectName'],
    other: ['subjectName'],
  }[type] || [];
  for (const field of required) {
    const value = details?.[field];
    const present = typeof value === 'number' || (typeof value === 'string' && value.trim().length > 0);
    if (!present) context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['jyotishaDetails', field],
      message: `Provide ${field} for the selected Jyotisha record type.`,
    });
  }
};

export const createArticleSchema = z.object({
  slug: slugSchema,
  title: localizedTextSchema,
  subtitle: localizedTextSchema.optional(),
  description: localizedTextSchema.optional(),
  summary: localizedTextSchema.optional(),
  body: localizedTextSchema,
  bodyFormat: z.enum(['plain_text', 'markdown']).optional().default('plain_text'),
  notes: z.string().trim().max(4000).optional().default(''),
  moduleType: z.enum(['vedic_knowledge', 'blog', 'tantra_agama', 'yoga_meditation', 'astrology_knowledge', 'jivan_darshan', 'website_page']).default('blog'),
  jyotishaType: z.enum(JYOTISHA_KNOWLEDGE_TYPES).optional(),
  jyotishaDetails: jyotishaDetailsSchema.optional().default({}),
  newsLane: z.enum(['religious_news', 'astrology_news']).nullable().optional().default(null),
  categoryLabel: z.string().max(120).optional().default('Sanatana Dharma'),
  taxonomyTopicId: z.string().trim().min(1).max(120).nullable().optional(),
  contentPath: contentPathSchema.optional().default({}),
  knowledgeDetails: knowledgeDetailsSchema.optional().default({}),
  jivanDarshanProfile: jivanDarshanProfileSchema.optional(),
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
  if (article.jivanDarshanProfile && article.moduleType !== 'jivan_darshan') {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['jivanDarshanProfile'], message: 'Saint profile fields are only supported in the Jivan Darshan module.' });
  }
  if (article.moduleType === 'astrology_knowledge') {
    if (!article.jyotishaType) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['jyotishaType'], message: 'Select a typed Jyotisha Knowledge record type.' });
    } else addJyotishaTypeIssues(article.jyotishaType, article.jyotishaDetails, context);
  } else if (article.jyotishaType || Object.values(article.jyotishaDetails || {}).some((value) => value !== '' && value !== undefined)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['jyotishaType'], message: 'Jyotisha fields are only supported in the Astrology Knowledge module.' });
  }
});

export const updateArticleSchema = z.object({
  slug: slugSchema.optional(),
  title: localizedTextSchema.optional(),
  subtitle: localizedTextSchema.optional(),
  description: localizedTextSchema.optional(),
  summary: localizedTextSchema.optional(),
  body: localizedTextSchema.optional(),
  bodyFormat: z.enum(['plain_text', 'markdown']).optional(),
  notes: z.string().trim().max(4000).optional(),
  moduleType: z.enum(['vedic_knowledge', 'blog', 'tantra_agama', 'yoga_meditation', 'astrology_knowledge', 'jivan_darshan', 'website_page']).optional(),
  jyotishaType: z.enum(JYOTISHA_KNOWLEDGE_TYPES).optional(),
  jyotishaDetails: jyotishaDetailsSchema.optional(),
  categoryLabel: z.string().max(120).optional(),
  taxonomyTopicId: z.string().trim().max(120).nullable().optional(),
  contentPath: contentPathSchema.optional(),
  knowledgeDetails: knowledgeDetailsSchema.optional(),
  jivanDarshanProfile: jivanDarshanProfileSchema.optional(),
  sourceReferences: z.array(z.string().trim().min(1).max(2000)).max(200).optional(),
  contentRights: rightsSchema.optional(),
  tags: z.array(z.string().max(80)).max(50).optional(),
  readingTimeMinutes: z.number().int().min(1).max(120).optional(),
  publicationDate: publicationDateSchema.optional(),
  coverImage: coverImageSchema.optional(),
  coverImageRights: rightsSchema.optional(),
  accessPolicy: accessPolicySchema.optional(),
  seo: seoSchema.optional(),
}).strict().superRefine((article, context) => {
  if (article.moduleType && article.moduleType !== 'astrology_knowledge' && article.jyotishaType) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['jyotishaType'], message: 'Jyotisha types are only supported in the Astrology Knowledge module.' });
  }
  if (article.jivanDarshanProfile && article.moduleType && article.moduleType !== 'jivan_darshan') {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['jivanDarshanProfile'], message: 'Saint profile fields are only supported in the Jivan Darshan module.' });
  }
  if (article.jyotishaType) addJyotishaTypeIssues(article.jyotishaType, article.jyotishaDetails, context);
});

export const scheduleArticleSchema = z.object({
  scheduledPublishAt: z.string().datetime({ offset: true }),
}).strict();

export const courseProgressUpdateSchema = z.object({
  completedLessons: z.array(z.string().trim().min(1).max(120)).max(200),
}).strict();
