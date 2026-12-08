import mongoose from 'mongoose';
import { isMongoConnected } from '../config/db.js';
import { Bhajan, Mantra, PujaProcedure, Scripture, Shloka } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { memoryStore } from '../utils/seedData.js';
import { listContentRevisions } from '../services/content-revision.service.js';

const COLLECTIONS = {
  scriptures: { type: 'scripture', Model: Scripture, store: 'scriptures', label: 'Scripture' },
  shlokas: { type: 'shloka', Model: Shloka, store: 'shlokas', label: 'Shloka' },
  mantras: { type: 'mantra', Model: Mantra, store: 'mantras', label: 'Mantra' },
  bhajans: { type: 'bhajan', Model: Bhajan, store: 'bhajans', label: 'Bhajan' },
  'puja-procedures': { type: 'puja', Model: PujaProcedure, store: 'pujas', label: 'Puja procedure' },
};

export const getAdminContentRevisionHistory = asyncHandler(async (req, res) => {
  const collection = COLLECTIONS[String(req.params.collection || '')];
  const contentId = String(req.params.id || '').trim();
  if (!collection || !/^[a-zA-Z0-9._-]{1,200}$/.test(contentId)) {
    throw new ApiError(400, 'A valid sacred-content collection and record ID are required.');
  }
  if (isMongoConnected() && !mongoose.isValidObjectId(contentId)) throw new ApiError(400, 'Invalid content ID.');

  const revisions = await listContentRevisions(collection.type, contentId);
  if (!revisions.length) {
    const exists = isMongoConnected()
      ? await collection.Model.exists({ _id: contentId })
      : (memoryStore[collection.store] || []).some((item) => String(item._id) === contentId);
    if (!exists) throw new ApiError(404, `${collection.label} and revision history were not found.`);
  }

  return res.json(new ApiResponse(200, revisions, 'Read-only sacred-content revision history. Restoring a revision is not available.'));
});
