import { isMongoConnected } from '../config/db.js';
import { PujaProcedure } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { memoryStore } from '../utils/seedData.js';
import { canAccessContent, filterAccessibleContent } from '../services/access.service.js';
import { isReviewedAndPublished } from '../services/publication.service.js';
import { projectPublicPuja } from '../services/public-sacred-content-projection.service.js';

export const getPujas = asyncHandler(async (req, res) => {
  const { category, difficulty } = req.query;
  let items = isMongoConnected()
    ? (await PujaProcedure.find({ status: 'published' }).sort({ updatedAt: -1 }).lean()).filter(isReviewedAndPublished)
    : memoryStore.pujas.filter(isReviewedAndPublished);
  if (category) items = items.filter((item) => item.category === category);
  if (difficulty) items = items.filter((item) => item.difficultyLevel === difficulty);
  const accessible = await filterAccessibleContent(items, req.user, { contentType: 'puja' });
  return res.json(new ApiResponse(200, accessible.map(projectPublicPuja)));
});

export const getPujaBySlug = asyncHandler(async (req, res) => {
  const { slug } = req.params;
  const item = isMongoConnected()
    ? await PujaProcedure.findOne({ slug }).lean()
    : memoryStore.pujas.find((puja) => puja.slug === slug);
  if (!isReviewedAndPublished(item) || !(await canAccessContent(item, req.user, 'puja'))) throw new ApiError(404, 'Puja procedure not found');
  return res.json(new ApiResponse(200, projectPublicPuja(item)));
});
