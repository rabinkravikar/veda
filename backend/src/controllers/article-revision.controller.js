import mongoose from 'mongoose';
import { isMongoConnected } from '../config/db.js';
import { Article } from '../models/Article.model.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { memoryStore } from '../utils/seedData.js';
import { listArticleRevisions } from '../services/article-revision.service.js';
import { assertAdminArticlePermission } from '../services/article-workspace-access.service.js';

export const getAdminArticleRevisionHistory = asyncHandler(async (req, res) => {
  const articleId = String(req.params.id || '').trim();
  if (!/^[a-zA-Z0-9._-]{1,200}$/.test(articleId)) throw new ApiError(400, 'A valid article ID is required.');
  if (isMongoConnected() && !mongoose.isValidObjectId(articleId)) throw new ApiError(400, 'Invalid article ID.');

  const article = isMongoConnected() ? await Article.findById(articleId).lean() : memoryStore.articles.find((item) => String(item._id) === articleId);
  const revisions = await listArticleRevisions(articleId);
  if (article) assertAdminArticlePermission(req.user, article, 'read');
  else if (req.user?.role !== 'super_admin' || !revisions.length) throw new ApiError(404, 'Article and revision history were not found.');
  if (!revisions.length) throw new ApiError(404, 'Article and revision history were not found.');

  return res.json(new ApiResponse(200, revisions, 'Read-only article revision history. Restoring a revision is not available.'));
});
