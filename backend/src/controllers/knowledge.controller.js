import { isMongoConnected } from '../config/db.js';
import { Article } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { memoryStore } from '../utils/seedData.js';

export const getArticles = asyncHandler(async (req, res) => {
  const { moduleType, tag, q } = req.query;

  let items = isMongoConnected()
    ? await Article.find({ status: 'published' }).sort({ createdAt: -1 })
    : [...memoryStore.articles];
  if (items.length === 0) items = [...memoryStore.articles];

  if (moduleType) {
    items = items.filter((a) => a.moduleType === moduleType);
  }
  if (tag) {
    items = items.filter((a) => a.tags?.includes(tag));
  }
  if (q) {
    const needle = String(q).toLowerCase();
    items = items.filter(
      (a) =>
        a.title.en.toLowerCase().includes(needle) ||
        (a.summary?.en || '').toLowerCase().includes(needle) ||
        (a.categoryLabel || '').toLowerCase().includes(needle)
    );
  }

  return res.json(new ApiResponse(200, items));
});

export const getArticleBySlug = asyncHandler(async (req, res) => {
  const { slug } = req.params;
  const article = isMongoConnected()
    ? (await Article.findOne({ slug })) ||
      memoryStore.articles.find((a) => a.slug === slug)
    : memoryStore.articles.find((a) => a.slug === slug);

  if (!article) throw new ApiError(404, 'Article not found');
  return res.json(new ApiResponse(200, article));
});

export const createArticle = asyncHandler(async (req, res) => {
  const payload = {
    ...req.body,
    authorName: req.user.fullName,
    status: 'published',
  };

  if (isMongoConnected()) {
    const created = await Article.create({ ...payload, author: req.user.id });
    return res.status(201).json(new ApiResponse(201, created, 'Article published'));
  }

  const created = {
    _id: `art_${Date.now()}`,
    ...payload,
    isScholarVerified: true,
    createdAt: new Date().toISOString(),
  };
  memoryStore.articles.unshift(created);
  return res.status(201).json(new ApiResponse(201, created, 'Article published'));
});
