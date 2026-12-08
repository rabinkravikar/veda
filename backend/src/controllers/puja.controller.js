import { isMongoConnected } from '../config/db.js';
import { PujaProcedure } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { memoryStore } from '../utils/seedData.js';

export const getPujas = asyncHandler(async (req, res) => {
  const { difficulty } = req.query;
  let items = isMongoConnected()
    ? await PujaProcedure.find({})
    : [...memoryStore.pujas];
  if (items.length === 0) items = [...memoryStore.pujas];

  if (difficulty) {
    items = items.filter((p) => p.difficultyLevel === difficulty);
  }
  return res.json(new ApiResponse(200, items));
});

export const getPujaBySlug = asyncHandler(async (req, res) => {
  const { slug } = req.params;
  const item = isMongoConnected()
    ? (await PujaProcedure.findOne({ slug })) ||
      memoryStore.pujas.find((p) => p.slug === slug)
    : memoryStore.pujas.find((p) => p.slug === slug);

  if (!item) throw new ApiError(404, 'Puja procedure not found');
  return res.json(new ApiResponse(200, item));
});
