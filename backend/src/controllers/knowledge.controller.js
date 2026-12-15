import mongoose from 'mongoose';
import { isMongoConnected } from '../config/db.js';
import { randomUUID } from 'node:crypto';
import { JYOTISHA_KNOWLEDGE_TYPES } from '../config/jyotisha-knowledge.js';
import { Article, User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { memoryStore } from '../utils/seedData.js';
import { canAccessContent, filterAccessibleContent } from '../services/access.service.js';
import { EDITORIAL_ROLES } from '../config/roles.js';
import { assertAdminArticlePermission, hasAdminArticlePermission } from '../services/article-workspace-access.service.js';
import { persistLocalStore } from '../utils/localStore.js';
import { ensureArticleRevisionBaseline, recordArticleRevision } from '../services/article-revision.service.js';
import {
  buildTaxonomyPath,
  contentPathFromTaxonomy,
  getActiveArticleTaxonomyTopic,
  isAstrologyTaxonomyArticle,
  listContentTaxonomyNodes,
  localizedTaxonomyPath,
} from '../services/content-taxonomy.service.js';

const textValues = (value) => {
  if (typeof value === 'string') return [value];
  return value && typeof value === 'object' ? Object.values(value).filter((part) => typeof part === 'string') : [];
};
export const assertValidMongoArticleDraftId = (id) => {
  if (!mongoose.isValidObjectId(id)) throw new ApiError(400, 'Invalid article draft ID.');
};
const PUBLIC_LOCALES = ['en', 'ne', 'hi', 'sa'];
const PUBLIC_ACCESS_TAGS = new Set(['public', 'free', 'premium', 'sangha', 'restricted', 'individual_purchase']);
const NEWS_LANES = new Set(['religious_news', 'astrology_news']);
const safeLocalizedText = (value) => Object.fromEntries(PUBLIC_LOCALES.map((locale) => [locale, typeof value?.[locale] === 'string' ? value[locale] : '']));
const safeLocalizedOrLegacyText = (value) => typeof value === 'string'
  ? { en: value, ne: '', hi: '', sa: '' }
  : safeLocalizedText(value);
const safeStringList = (value) => Array.isArray(value) ? value.filter((entry) => typeof entry === 'string') : [];
const safeCanonicalPath = (value) => {
  const path = typeof value === 'string' ? value.trim() : '';
  if (!/^\/(?:[A-Za-z0-9._~-]+\/?)*$/.test(path) || path.split('/').some((segment) => segment === '.' || segment === '..')) return '';
  try {
    const parsed = new URL(path, 'https://veda-dharma.invalid');
    return parsed.origin === 'https://veda-dharma.invalid' ? parsed.pathname : '';
  } catch {
    return '';
  }
};
const safePublicMediaReference = (value) => {
  const reference = typeof value === 'string' ? value.trim() : '';
  if (!reference || reference.length > 2000 || /[\u0000-\u001f\u007f\\]/.test(reference)) return '';
  if (reference.startsWith('/')) return reference.startsWith('//') ? '' : reference;
  try {
    const url = new URL(reference);
    return url.protocol === 'https:' && !url.username && !url.password ? reference : '';
  } catch {
    return '';
  }
};
const parseJyotishaNumberFilter = (value, field, minimum, maximum) => {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || !/^\d+$/.test(value.trim())) throw new ApiError(400, `Invalid ${field} filter.`);
  const parsed = Number(value.trim());
  if (!Number.isSafeInteger(parsed) || parsed < minimum || parsed > maximum) throw new ApiError(400, `Invalid ${field} filter.`);
  return parsed;
};
const publicPublicationDate = (article) => {
  const value = typeof article?.publicationDate === 'string' ? article.publicationDate : '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split('-').map(Number);
    const parsed = new Date(0);
    parsed.setUTCHours(0, 0, 0, 0);
    parsed.setUTCFullYear(year, month - 1, day);
    if (year >= 1 && parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day) return value;
  }
  if (!NEWS_LANES.has(article?.newsLane) || !article?.publishedAt) return '';
  const publishedAt = new Date(article.publishedAt);
  return Number.isNaN(publishedAt.getTime()) ? '' : publishedAt.toISOString().slice(0, 10);
};
const PUBLIC_KNOWLEDGE_TEXT_FIELDS = ['historicalBackground', 'philosophicalFoundations', 'upasana', 'sampradaya', 'guruShishya', 'introduction', 'detailedExplanation', 'instructions', 'benefits', 'limitations', 'precautions'];
const PUBLIC_KNOWLEDGE_LIST_FIELDS = ['scripturalSources', 'deitySystems', 'mantras', 'yantras', 'rituals', 'references'];
const sanitizePublicKnowledgeDetails = (details = {}) => {
  const safeDetails = {};
  for (const key of PUBLIC_KNOWLEDGE_TEXT_FIELDS) safeDetails[key] = safeLocalizedText(details[key]);
  for (const key of PUBLIC_KNOWLEDGE_LIST_FIELDS) safeDetails[key] = safeStringList(details[key]);
  safeDetails.sanskritTerms = Array.isArray(details.sanskritTerms) ? details.sanskritTerms.map((term) => ({
    term: typeof term?.term === 'string' ? term.term : '',
    transliterationIAST: typeof term?.transliterationIAST === 'string' ? term.transliterationIAST : '',
    meaning: safeLocalizedText(term?.meaning),
  })) : [];
  safeDetails.practiceClassification = ['scholarly', 'tradition_dependent', 'initiation_restricted'].includes(details.practiceClassification) ? details.practiceClassification : 'scholarly';
  safeDetails.initiationNotice = safeLocalizedText(details.initiationNotice);
  const media = details.media || {};
  safeDetails.media = Object.fromEntries(['imageUrl', 'videoUrl', 'audioUrl', 'pdfUrl'].map((key) => [key, safePublicMediaReference(media[key])]));
  const course = details.course || {};
  safeDetails.course = {
    title: safeLocalizedOrLegacyText(course.title),
    format: ['none', 'course', 'guided_session', 'lesson'].includes(course.format) ? course.format : 'none',
    lessons: Array.isArray(course.lessons) ? course.lessons.map((lesson) => ({
      id: typeof lesson?.id === 'string' ? lesson.id : '',
      title: safeLocalizedOrLegacyText(lesson?.title),
      summary: safeLocalizedOrLegacyText(lesson?.summary),
      durationMinutes: Number.isFinite(Number(lesson?.durationMinutes)) ? Number(lesson.durationMinutes) : 0,
      videoUrl: typeof lesson?.videoUrl === 'string' ? lesson.videoUrl : '',
      audioUrl: typeof lesson?.audioUrl === 'string' ? lesson.audioUrl : '',
      references: safeStringList(lesson?.references),
    })) : [],
  };
  return safeDetails;
};

const sanitizeJivanLifeEvent = (event = {}) => ({
  date: typeof event.date === 'string' ? event.date.slice(0, 120) : '',
  place: safeLocalizedText(event.place),
  sourceReferences: safeStringList(event.sourceReferences),
});

const sanitizeJivanDarshanProfile = (profile = {}) => ({
  displayName: safeLocalizedText(profile.displayName),
  alternateNames: safeLocalizedText(profile.alternateNames),
  biography: safeLocalizedText(profile.biography),
  tradition: safeLocalizedText(profile.tradition),
  lineage: safeLocalizedText(profile.lineage),
  birth: sanitizeJivanLifeEvent(profile.birth),
  death: sanitizeJivanLifeEvent(profile.death),
});

const jivanDarshanSearchValues = (profile = {}) => [
  ...textValues(profile.displayName),
  ...textValues(profile.alternateNames),
  ...textValues(profile.biography),
  ...textValues(profile.tradition),
  ...textValues(profile.lineage),
  profile.birth?.date,
  ...textValues(profile.birth?.place),
  ...(profile.birth?.sourceReferences || []),
  profile.death?.date,
  ...textValues(profile.death?.place),
  ...(profile.death?.sourceReferences || []),
];

const safeTaxonomyPath = (path) => Array.isArray(path) ? path.map((node) => ({
  level: typeof node?.level === 'string' ? node.level : '',
  name: safeLocalizedText(node?.name),
})) : [];

const sanitizeJyotishaDetails = (details) => {
  const safe = {
    systemName: typeof details?.systemName === 'string' ? details.systemName.slice(0, 120) : '',
    methodologyName: typeof details?.methodologyName === 'string' ? details.methodologyName.slice(0, 120) : '',
    subjectName: typeof details?.subjectName === 'string' ? details.subjectName.slice(0, 180) : '',
  };
  for (const [field, minimum, maximum] of [['houseNumber', 1, 12], ['padaNumber', 1, 4], ['vargaNumber', 1, 60]]) {
    const value = Number(details?.[field]);
    if (Number.isInteger(value) && value >= minimum && value <= maximum) safe[field] = value;
  }
  return safe;
};

const sanitizePublicArticle = (output) => {
  const authorName = typeof output.authorName === 'string' && output.authorName ? output.authorName : (typeof output.author?.fullName === 'string' ? output.author.fullName : '');
  const accessTags = safeStringList(output.accessPolicy?.anyOf).filter((tag) => PUBLIC_ACCESS_TAGS.has(tag));
  const rawAccessTags = Array.isArray(output.accessPolicy?.anyOf)
    ? output.accessPolicy.anyOf
    : Array.isArray(output.accessPolicy?.requirements) ? output.accessPolicy.requirements : ['public'];
  const isPubliclyAccessible = !output.accessPolicy || rawAccessTags.some((tag) => ['public', 'free'].includes(String(tag).toLowerCase()));
  const article = {
    _id: output._id,
    slug: typeof output.slug === 'string' ? output.slug : '',
    title: safeLocalizedText(output.title),
    subtitle: safeLocalizedText(output.subtitle),
    description: safeLocalizedText(output.description),
    summary: safeLocalizedText(output.summary),
    body: safeLocalizedText(output.body),
    bodyFormat: output.bodyFormat === 'markdown' ? 'markdown' : 'plain_text',
    moduleType: typeof output.moduleType === 'string' ? output.moduleType : '',
    jyotishaType: JYOTISHA_KNOWLEDGE_TYPES.includes(output.jyotishaType) ? output.jyotishaType : '',
    jyotishaDetails: sanitizeJyotishaDetails(output.jyotishaDetails),
    newsLane: NEWS_LANES.has(output.newsLane) ? output.newsLane : null,
    categoryLabel: typeof output.categoryLabel === 'string' ? output.categoryLabel : '',
    taxonomyTopicId: typeof output.taxonomyTopicId === 'string' ? output.taxonomyTopicId : '',
    taxonomyPath: safeTaxonomyPath(output.taxonomyPath),
    contentPath: Object.fromEntries(['section', 'subsection', 'category', 'subcategory', 'topic']
      .map((key) => [key, typeof output.contentPath?.[key] === 'string' ? output.contentPath[key] : ''])),
    knowledgeDetails: sanitizePublicKnowledgeDetails(output.knowledgeDetails),
    sourceReferences: safeStringList(output.sourceReferences),
    tags: safeStringList(output.tags),
    readingTimeMinutes: Number.isFinite(Number(output.readingTimeMinutes)) ? Number(output.readingTimeMinutes) : 6,
    publicationDate: publicPublicationDate(output),
    coverImage: typeof output.coverImage === 'string' ? output.coverImage : '',
    seo: {
      title: typeof output.seo?.title === 'string' ? output.seo.title.slice(0, 160) : '',
      description: typeof output.seo?.description === 'string' ? output.seo.description.slice(0, 320) : '',
      keywords: safeStringList(output.seo?.keywords).map((keyword) => keyword.slice(0, 80)).slice(0, 30),
      canonicalPath: safeCanonicalPath(output.seo?.canonicalPath),
      indexable: output.seo?.indexable !== false && isPubliclyAccessible,
    },
    authorName,
    reviewedBy: Boolean(output.reviewedBy),
    accessPolicy: { anyOf: accessTags.length ? accessTags : ['public'] },
  };
  if (output.moduleType === 'jivan_darshan' && output.jivanDarshanProfile && typeof output.jivanDarshanProfile === 'object') {
    article.jivanDarshanProfile = sanitizeJivanDarshanProfile(output.jivanDarshanProfile);
  }
  if (typeof output.author?.fullName === 'string') article.author = { fullName: output.author.fullName };
  return article;
};

const applyTaxonomyPath = (article, taxonomyNodes) => {
  const output = article?.toObject?.() || { ...article };
  const path = buildTaxonomyPath(output.taxonomyTopicId, taxonomyNodes);
  if (!path) return output;
  output.contentPath = {
    ...(output.contentPath?.toObject?.() || output.contentPath || {}),
    ...contentPathFromTaxonomy(path),
  };
  output.taxonomyPath = localizedTaxonomyPath(path);
  return output;
};

const sanitizeArticleForDelivery = (article, taxonomyNodes = []) => {
  const output = applyTaxonomyPath(article, taxonomyNodes);
  const details = output.knowledgeDetails || {};
  if (details.practiceClassification !== 'initiation_restricted') return sanitizePublicArticle(output);
  const contentPath = output.contentPath || {};
  const accessTags = safeStringList(output.accessPolicy?.anyOf).filter((tag) => PUBLIC_ACCESS_TAGS.has(tag));
  return {
    _id: output._id,
    slug: typeof output.slug === 'string' ? output.slug : '',
    title: safeLocalizedText(output.title),
    subtitle: safeLocalizedText(null),
    description: safeLocalizedText(null),
    summary: safeLocalizedText(null),
    body: safeLocalizedText(null),
    moduleType: typeof output.moduleType === 'string' ? output.moduleType : '',
    jyotishaType: JYOTISHA_KNOWLEDGE_TYPES.includes(output.jyotishaType) ? output.jyotishaType : '',
    newsLane: NEWS_LANES.has(output.newsLane) ? output.newsLane : null,
    categoryLabel: typeof output.categoryLabel === 'string' ? output.categoryLabel : '',
    taxonomyTopicId: typeof output.taxonomyTopicId === 'string' ? output.taxonomyTopicId : '',
    taxonomyPath: safeTaxonomyPath(output.taxonomyPath),
    contentPath: Object.fromEntries(['section', 'subsection', 'category', 'subcategory', 'topic']
      .map((key) => [key, typeof contentPath[key] === 'string' ? contentPath[key] : ''])),
    knowledgeDetails: {
      historicalBackground: safeLocalizedText(details.historicalBackground),
      philosophicalFoundations: safeLocalizedText(details.philosophicalFoundations),
      scripturalSources: safeStringList(details.scripturalSources),
      references: safeStringList(details.references),
      practiceClassification: 'initiation_restricted',
      initiationNotice: safeLocalizedText(details.initiationNotice),
    },
    authorName: typeof output.authorName === 'string' ? output.authorName : (typeof output.author?.fullName === 'string' ? output.author.fullName : ''),
    reviewedBy: Boolean(output.reviewedBy),
    publicationDate: publicPublicationDate(output),
    readingTimeMinutes: Number.isFinite(Number(output.readingTimeMinutes)) ? Number(output.readingTimeMinutes) : 6,
    accessPolicy: { anyOf: accessTags.length ? accessTags : ['public'] },
  };
};

export const getArticles = asyncHandler(async (req, res) => {
  const { moduleType, newsLane, tag, q, section, subsection, category, subcategory, topic, taxonomyTopicId, jyotishaType } = req.query;
  const requestedNewsLane = typeof newsLane === 'string' ? newsLane.trim() : '';
  if (requestedNewsLane && !NEWS_LANES.has(requestedNewsLane)) throw new ApiError(400, 'Unsupported news lane.');
  const requestedJyotishaType = typeof jyotishaType === 'string' ? jyotishaType.trim() : '';
  if (requestedJyotishaType && !JYOTISHA_KNOWLEDGE_TYPES.includes(requestedJyotishaType)) throw new ApiError(400, 'Unsupported Jyotisha record type.');
  const hasJyotishaSubjectFilter = Object.hasOwn(req.query, 'jyotishaSubjectName');
  const requestedJyotishaSubject = hasJyotishaSubjectFilter && typeof req.query.jyotishaSubjectName === 'string'
    ? req.query.jyotishaSubjectName.trim()
    : '';
  if (hasJyotishaSubjectFilter && (!requestedJyotishaSubject || requestedJyotishaSubject.length > 180)) throw new ApiError(400, 'Invalid Jyotisha subject filter.');
  const requestedJyotishaHouse = parseJyotishaNumberFilter(req.query.jyotishaHouseNumber, 'Jyotisha house number', 1, 12);
  const requestedJyotishaPada = parseJyotishaNumberFilter(req.query.jyotishaPadaNumber, 'Jyotisha Pada number', 1, 4);
  const requestedJyotishaVarga = parseJyotishaNumberFilter(req.query.jyotishaVargaNumber, 'Jyotisha Varga number', 1, 60);
  const hasExactJyotishaFilters = hasJyotishaSubjectFilter
    || requestedJyotishaHouse !== undefined
    || requestedJyotishaPada !== undefined
    || requestedJyotishaVarga !== undefined;
  if (hasExactJyotishaFilters && (moduleType !== 'astrology_knowledge' || !requestedJyotishaType)) {
    throw new ApiError(400, 'Exact Jyotisha filters require the Astrology Knowledge module and a record type.');
  }
  if ((hasJyotishaSubjectFilter && !['planet', 'rashi', 'nakshatra', 'pada', 'yoga', 'dosha', 'other'].includes(requestedJyotishaType))
    || (requestedJyotishaHouse !== undefined && requestedJyotishaType !== 'house')
    || (requestedJyotishaPada !== undefined && requestedJyotishaType !== 'pada')
    || (requestedJyotishaVarga !== undefined && requestedJyotishaType !== 'divisional_chart')) {
    throw new ApiError(400, 'The exact Jyotisha filter does not match the selected record type.');
  }
  if (moduleType === 'website_page') throw new ApiError(404, 'Website pages are delivered by their dedicated URL.');
  let items = isMongoConnected()
    ? await Article.find({ status: 'published', author: { $exists: true, $ne: null }, reviewedBy: { $exists: true, $ne: null } }).populate('author', 'fullName').populate('reviewedBy', 'fullName').sort({ createdAt: -1 }).limit(2000)
    : memoryStore.articles.filter((article) => article.status === 'published' && Boolean(article.author) && Boolean(article.reviewedBy));
  const taxonomyNodes = await listContentTaxonomyNodes();
  items = items.map((article) => applyTaxonomyPath(article, taxonomyNodes));
  items = items.filter((article) => article.moduleType !== 'website_page');
  items = items.filter((article) => requestedNewsLane ? article.newsLane === requestedNewsLane : !article.newsLane);
  if (moduleType) items = items.filter((article) => article.moduleType === moduleType);
  if (requestedJyotishaType) items = items.filter((article) => article.moduleType === 'astrology_knowledge' && article.jyotishaType === requestedJyotishaType);
  if (hasJyotishaSubjectFilter) items = items.filter((article) => String(article.jyotishaDetails?.subjectName || '').trim().toLowerCase() === requestedJyotishaSubject.toLowerCase());
  if (requestedJyotishaHouse !== undefined) items = items.filter((article) => Number(article.jyotishaDetails?.houseNumber) === requestedJyotishaHouse);
  if (requestedJyotishaPada !== undefined) items = items.filter((article) => Number(article.jyotishaDetails?.padaNumber) === requestedJyotishaPada);
  if (requestedJyotishaVarga !== undefined) items = items.filter((article) => Number(article.jyotishaDetails?.vargaNumber) === requestedJyotishaVarga);
  if (taxonomyTopicId) items = items.filter((article) => String(article.taxonomyTopicId || '') === String(taxonomyTopicId));
  if (tag) items = items.filter((article) => article.knowledgeDetails?.practiceClassification !== 'initiation_restricted' && article.tags?.includes(tag));
  for (const [key, value] of Object.entries({ section, subsection, category, subcategory, topic })) {
    if (value) items = items.filter((article) => String(article.contentPath?.[key] || '').toLocaleLowerCase().includes(String(value).trim().toLocaleLowerCase()));
  }
  if (q) {
    const needle = String(q).trim().slice(0, 160).toLowerCase();
    items = items.filter((article) => {
      const restricted = article.knowledgeDetails?.practiceClassification === 'initiation_restricted';
      return [
        ...textValues(article.title),
        ...textValues(restricted ? '' : article.description),
        ...textValues(restricted ? '' : article.summary),
        ...textValues(restricted ? '' : article.body),
        article.categoryLabel,
        ...Object.values(article.contentPath || {}),
        ...(restricted ? [] : (article.tags || [])),
        ...textValues(article.knowledgeDetails?.historicalBackground),
        ...textValues(article.knowledgeDetails?.philosophicalFoundations),
        ...(article.knowledgeDetails?.scripturalSources || []),
        ...(article.knowledgeDetails?.references || []),
        ...(!restricted && article.moduleType === 'jivan_darshan' ? jivanDarshanSearchValues(article.jivanDarshanProfile) : []),
        ...(restricted ? [] : [article.jyotishaType, article.jyotishaDetails?.systemName, article.jyotishaDetails?.methodologyName, article.jyotishaDetails?.subjectName]),
      ].some((value) => String(value || '').toLowerCase().includes(needle));
    });
  }
  const accessible = await filterAccessibleContent(items, req.user, { contentType: 'article' });
  return res.json(new ApiResponse(200, accessible.map((article) => sanitizeArticleForDelivery(article, taxonomyNodes))));
});

export const getArticleBySlug = asyncHandler(async (req, res) => {
  const { slug } = req.params;
  const article = isMongoConnected()
    ? await Article.findOne({ slug, moduleType: { $ne: 'website_page' }, status: 'published', author: { $exists: true, $ne: null }, reviewedBy: { $exists: true, $ne: null } }).populate('author', 'fullName').populate('reviewedBy', 'fullName')
    : memoryStore.articles.find((item) => item.slug === slug && item.moduleType !== 'website_page' && item.status === 'published' && Boolean(item.author) && Boolean(item.reviewedBy));
  if (!article || !(await canAccessContent(article, req.user, 'article'))) throw new ApiError(404, 'Article not found');
  const taxonomyNodes = await listContentTaxonomyNodes();
  return res.json(new ApiResponse(200, sanitizeArticleForDelivery(article, taxonomyNodes)));
});

export const getWebsitePageBySlug = asyncHandler(async (req, res) => {
  const { slug } = req.params;
  const article = isMongoConnected()
    ? await Article.findOne({ slug, moduleType: 'website_page', status: 'published', author: { $exists: true, $ne: null }, reviewedBy: { $exists: true, $ne: null } }).populate('author', 'fullName').populate('reviewedBy', 'fullName')
    : memoryStore.articles.find((item) => item.slug === slug && item.moduleType === 'website_page' && item.status === 'published' && Boolean(item.author) && Boolean(item.reviewedBy));
  if (!article || !(await canAccessContent(article, req.user, 'article'))) throw new ApiError(404, 'Page not found');
  const taxonomyNodes = await listContentTaxonomyNodes();
  return res.json(new ApiResponse(200, sanitizeArticleForDelivery(article, taxonomyNodes)));
});

export const createArticle = asyncHandler(async (req, res) => {
  if (req.user.role !== 'super_admin' && !EDITORIAL_ROLES.includes(req.user.role) && req.user.role !== 'astrologer') {
    throw new ApiError(403, 'Only an authorized editorial account with the required workspace permission can create article drafts.');
  }
  if (req.body.moduleType === 'website_page' && req.user.role !== 'super_admin') {
    throw new ApiError(403, 'Only the Super Admin can create website pages.');
  }
  assertAdminArticlePermission(req.user, {
    newsLane: req.body.newsLane || null,
    moduleType: req.body.moduleType || 'blog',
  }, 'create');
  const normalizedSlug = String(req.body.slug || '').trim().toLowerCase();
  const duplicate = isMongoConnected()
    ? await Article.exists({ slug: normalizedSlug })
    : memoryStore.articles.some((article) => String(article.slug).toLowerCase() === normalizedSlug);
  if (duplicate) throw new ApiError(409, 'That article slug is already in use.');
  const author = isMongoConnected()
    ? await User.findById(req.user.id)
    : memoryStore.users.find((user) => String(user._id) === String(req.user.id));
  if (!author) throw new ApiError(404, 'The administrator author account could not be found.');
  const taxonomy = req.body.taxonomyTopicId ? await getActiveArticleTaxonomyTopic(req.body.taxonomyTopicId, {
    moduleType: req.body.moduleType || 'blog',
    newsLane: req.body.newsLane || null,
  }) : null;
  if (req.body.taxonomyTopicId && !taxonomy) throw new ApiError(400, 'Choose an active topic with a complete section-to-topic hierarchy.');
  const payload = {
    ...req.body,
    newsLane: req.body.newsLane || null,
    taxonomyTopicId: req.body.taxonomyTopicId || '',
    ...(taxonomy ? { contentPath: { ...(req.body.contentPath || {}), ...taxonomy.contentPath } } : {}),
    slug: normalizedSlug,
    authorName: author.fullName,
    status: 'draft',
    isScholarVerified: false,
  };
  if (isMongoConnected()) {
    const created = await Article.create({ ...payload, author: author._id, createdBy: req.user.id, editedBy: req.user.id });
    await recordArticleRevision({ article: created, actor: req.user, action: 'created' });
    return res.status(201).json(new ApiResponse(201, created, 'Draft saved for review; not published.'));
  }
  const created = {
    _id: `art_${randomUUID()}`,
    author: author._id,
    ...payload,
    createdBy: req.user.id,
    editedBy: req.user.id,
    isScholarVerified: false,
    createdAt: new Date().toISOString(),
  };
  memoryStore.articles.unshift(created);
  await recordArticleRevision({ article: created, actor: req.user, action: 'created' });
  return res.status(201).json(new ApiResponse(201, created, 'Draft saved for review; not published.'));
});

export const getMyArticleDrafts = asyncHandler(async (req, res) => {
  const items = isMongoConnected()
    ? await Article.find({ author: req.user.id, status: 'draft' }).sort({ updatedAt: -1 }).limit(200).lean()
    : memoryStore.articles.filter((article) => String(article.author) === String(req.user.id) && article.status === 'draft');
  const visibleItems = items.filter((article) => hasAdminArticlePermission(req.user, article, 'read'));
  return res.json(new ApiResponse(200, visibleItems));
});

export const updateMyArticleDraft = asyncHandler(async (req, res) => {
  const allowedFields = ['slug', 'title', 'subtitle', 'description', 'summary', 'body', 'bodyFormat', 'notes', 'moduleType', 'jyotishaType', 'jyotishaDetails', 'jivanDarshanProfile', 'categoryLabel', 'taxonomyTopicId', 'contentPath', 'knowledgeDetails', 'sourceReferences', 'contentRights', 'tags', 'readingTimeMinutes', 'publicationDate', 'coverImage', 'coverImageRights', 'accessPolicy', 'seo'];
  const updates = Object.fromEntries(allowedFields.filter((key) => req.body[key] !== undefined).map((key) => [key, req.body[key]]));
  if (!Object.keys(updates).length) throw new ApiError(400, 'No editable article fields were supplied.');
  if (isMongoConnected()) assertValidMongoArticleDraftId(req.params.id);
  const article = isMongoConnected()
    ? await Article.findOne({ _id: req.params.id, author: req.user.id })
    : memoryStore.articles.find((item) => String(item._id) === String(req.params.id) && String(item.author) === String(req.user.id));
  if (!article) throw new ApiError(404, 'Your article draft was not found.');
  if (article.status !== 'draft') throw new ApiError(409, 'Only unpublished drafts can be edited by their author; ask an administrator to return this article to draft.');
  const nextModuleType = updates.moduleType || article.moduleType;
  if (Object.hasOwn(updates, 'jivanDarshanProfile') && nextModuleType !== 'jivan_darshan') {
    throw new ApiError(400, 'Saint profile fields are only supported in the Jivan Darshan module.');
  }
  if (Object.hasOwn(updates, 'moduleType') && nextModuleType !== 'jivan_darshan') updates.jivanDarshanProfile = undefined;
  if (nextModuleType !== 'astrology_knowledge' && (Object.hasOwn(updates, 'jyotishaType') || Object.hasOwn(updates, 'jyotishaDetails'))) {
    throw new ApiError(400, 'Jyotisha fields are only supported in the Astrology Knowledge module.');
  }
  if (Object.hasOwn(updates, 'moduleType') && nextModuleType !== 'astrology_knowledge') {
    updates.jyotishaType = '';
    updates.jyotishaDetails = {};
  }
  assertAdminArticlePermission(req.user, article, 'edit');
  if (article.newsLane && Object.hasOwn(updates, 'moduleType') && updates.moduleType !== 'blog') {
    throw new ApiError(409, 'News-lane articles must remain in the blog base module.');
  }
  const currentArticle = article.toObject?.() || article;
  const nextArticle = { ...currentArticle, ...updates };
  const taxonomyTopicChanged = Object.hasOwn(updates, 'taxonomyTopicId');
  const entersAstrologyScope = isAstrologyTaxonomyArticle(nextArticle) && !isAstrologyTaxonomyArticle(currentArticle);
  if (taxonomyTopicChanged || entersAstrologyScope) {
    const topicId = taxonomyTopicChanged ? updates.taxonomyTopicId : article.taxonomyTopicId;
    if (!topicId) {
      if (taxonomyTopicChanged) {
        updates.taxonomyTopicId = '';
        updates.contentPath = undefined;
      }
    } else {
      const taxonomy = await getActiveArticleTaxonomyTopic(topicId, nextArticle);
      if (!taxonomy) throw new ApiError(400, 'Choose an active topic with a complete section-to-topic hierarchy.');
      if (taxonomyTopicChanged) updates.taxonomyTopicId = String(topicId);
      updates.contentPath = {
        ...(currentArticle.contentPath?.toObject?.() || currentArticle.contentPath || {}),
        ...(updates.contentPath || {}),
        ...taxonomy.contentPath,
      };
    }
  }
  const nextSlug = updates.slug || article.slug;
  const duplicate = isMongoConnected()
    ? await Article.exists({ slug: nextSlug, _id: { $ne: article._id } })
    : memoryStore.articles.some((item) => item.slug === nextSlug && String(item._id) !== String(article._id));
  if (duplicate) throw new ApiError(409, 'That article slug is already in use.');
  if (updates.contentPath) updates.contentPath = { ...(article.contentPath?.toObject?.() || article.contentPath || {}), ...updates.contentPath };
  assertAdminArticlePermission(req.user, { ...(article.toObject?.() || article), ...updates }, 'edit');
  await ensureArticleRevisionBaseline(article, req.user);
  Object.assign(article, updates);
  article.editedBy = req.user.id;
  article.reviewedBy = null;
  article.isScholarVerified = false;
  article.verifiedBy = null;
  if (isMongoConnected()) await article.save();
  else article.updatedAt = new Date().toISOString();
  await recordArticleRevision({ article, actor: req.user, action: 'edited' });
  return res.json(new ApiResponse(200, article, 'Draft updated. It remains private until administrator review and publication.'));
});
