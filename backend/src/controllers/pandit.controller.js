import { isMongoConnected } from '../config/db.js';
import { PanditProfile } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { memoryStore } from '../utils/seedData.js';

export const getPandits = asyncHandler(async (req, res) => {
  const { type, language, mode, includePending } = req.query;

  let items = isMongoConnected()
    ? await PanditProfile.find({})
    : [...memoryStore.pandits];
  if (items.length === 0) items = [...memoryStore.pandits];

  if (includePending !== 'true') {
    items = items.filter((p) => p.verificationStatus === 'verified');
  }
  if (type) {
    items = items.filter((p) => p.practitionerType === type);
  }
  if (language) {
    const langLower = String(language).toLowerCase();
    items = items.filter((p) =>
      p.languagesSpoken?.some((l) => l.toLowerCase().includes(langLower))
    );
  }
  if (mode === 'online') {
    items = items.filter((p) => p.location?.supportsOnline);
  } else if (mode === 'in_person') {
    items = items.filter((p) => p.location?.supportsInPerson);
  }

  return res.json(new ApiResponse(200, items));
});

export const getPanditById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  let item = null;
  if (isMongoConnected() && id.match(/^[0-9a-fA-F]{24}$/)) {
    item = await PanditProfile.findById(id);
  }
  if (!item) {
    item = memoryStore.pandits.find((p) => String(p._id) === String(id));
  }
  if (!item) throw new ApiError(404, 'Practitioner profile not found');
  return res.json(new ApiResponse(200, item));
});
