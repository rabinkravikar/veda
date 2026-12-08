import { isMongoConnected } from '../config/db.js';
import { randomUUID } from 'node:crypto';
import { Article, User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { memoryStore } from '../utils/seedData.js';
import { canAccessContent, filterAccessibleContent } from '../services/access.service.js';
import { ADMIN_ROLES } from '../config/roles.js';
import { persistLocalStore } from '../utils/localStore.js';

const textValues = (value) => {
  if (typeof value === 'string') return [value];
  return value && typeof value === 'object' ? Object.values(value).filter((part) => typeof part === 'string') : [];
};
const sanitizeArticleForDelivery = (article) => {
  const output = article?.toObject?.() || { ...article };
  const details = output.knowledgeDetails || {};
  if (details.practiceClassification !== 'initiation_restricted') return output;
  output.subtitle = { en: '', ne: '', hi: '', sa: '' };
  output.summary = { en: '', ne: '', hi: '', sa: '' };
  output.body = { en: '', ne: '', hi: '', sa: '' };
  output.coverImage = '';
  output.knowledgeDetails = {
    historicalBackground: details.historicalBackground || {},
    philosophicalFoundations: details.philosophicalFoundations || {},
    scripturalSources: details.scripturalSources || [],
    references: details.references || [],
    practiceClassification: 'initiation_restricted',
    initiationNotice: details.initiationNotice || {},
  };
  return output;
};

export const getArticles = asyncHandler(async (req, res) => {
  const { moduleType, tag, q, section, subsection, category, subcategory, topic } = req.query;
  let items = isMongoConnected()
    ? await Article.find({ status: 'published', author: { $exists: true, $ne: null }, reviewedBy: { $exists: true, $ne: null } }).populate('author', 'fullName').populate('reviewedBy', 'fullName').sort({ createdAt: -1 }).limit(2000)
    : memoryStore.articles.filter((article) => article.status === 'published' && Boolean(article.author) && Boolean(article.reviewedBy));
  if (moduleType) items = items.filter((article) => article.moduleType === moduleType);
  if (tag) items = items.filter((article) => article.tags?.includes(tag));
  for (const [key, value] of Object.entries({ section, subsection, category, subcategory, topic })) {
    if (value) items = items.filter((article) => String(article.contentPath?.[key] || '').toLocaleLowerCase().includes(String(value).trim().toLocaleLowerCase()));
  }
  if (q) {
    const needle = String(q).trim().slice(0, 160).toLowerCase();
    items = items.filter((article) => {
      const restricted = article.knowledgeDetails?.practiceClassification === 'initiation_restricted';
      return [
      ...textValues(article.title),
      ...textValues(restricted ? '' : article.summary),
      ...textValues(restricted ? '' : article.body),
      article.categoryLabel,
      ...Object.values(article.contentPath || {}),
      ...(article.tags || []),
      ...textValues(article.knowledgeDetails?.historicalBackground),
      ...textValues(article.knowledgeDetails?.philosophicalFoundations),
      ...(article.knowledgeDetails?.scripturalSources || []),
      ...(article.knowledgeDetails?.references || []),
    ].some((value) => String(value || '').toLowerCase().includes(needle));
    });
  }
  const accessible = await filterAccessibleContent(items, req.user);
  return res.json(new ApiResponse(200, accessible.map(sanitizeArticleForDelivery)));
});

export const getArticleBySlug = asyncHandler(async (req, res) => {
  const { slug } = req.params;
  const article = isMongoConnected()
    ? await Article.findOne({ slug, status: 'published', author: { $exists: true, $ne: null }, reviewedBy: { $exists: true, $ne: null } }).populate('author', 'fullName').populate('reviewedBy', 'fullName')
    : memoryStore.articles.find((item) => item.slug === slug && item.status === 'published' && Boolean(item.author) && Boolean(item.reviewedBy));
  if (!article || !(await canAccessContent(article, req.user))) throw new ApiError(404, 'Article not found');
  return res.json(new ApiResponse(200, sanitizeArticleForDelivery(article)));
});

export const createArticle = asyncHandler(async (req, res) => {
  if (!ADMIN_ROLES.includes(req.user.role)) throw new ApiError(403, 'Only an administrator can create managed content.');
  const normalizedSlug = String(req.body.slug || '').trim().toLowerCase();
  const duplicate = isMongoConnected()
    ? await Article.exists({ slug: normalizedSlug })
    : memoryStore.articles.some((article) => String(article.slug).toLowerCase() === normalizedSlug);
  if (duplicate) throw new ApiError(409, 'That article slug is already in use.');
  const author = isMongoConnected()
    ? await User.findById(req.user.id)
    : memoryStore.users.find((user) => String(user._id) === String(req.user.id));
  if (!author) throw new ApiError(404, 'The administrator author account could not be found.');
  const payload = {
    ...req.body,
    slug: normalizedSlug,
    authorName: author.fullName,
    status: 'draft',
    isScholarVerified: false,
  };
  if (isMongoConnected()) {
    const created = await Article.create({ ...payload, author: author._id });
    return res.status(201).json(new ApiResponse(201, created, 'Draft saved for review; not published.'));
  }
  const created = {
    _id: `art_${randomUUID()}`,
    author: author._id,
    ...payload,
    isScholarVerified: false,
    createdAt: new Date().toISOString(),
  };
  memoryStore.articles.unshift(created);
  persistLocalStore();
  return res.status(201).json(new ApiResponse(201, created, 'Draft saved for review; not published.'));
});
