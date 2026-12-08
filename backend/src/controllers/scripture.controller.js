import { isMongoConnected } from '../config/db.js';
import { Scripture, Shloka, Mantra } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { memoryStore } from '../utils/seedData.js';

export const getScriptures = asyncHandler(async (req, res) => {
  const { tradition, classification } = req.query;

  if (isMongoConnected()) {
    const filter = {};
    if (tradition) filter.tradition = tradition;
    if (classification) filter.classification = classification;
    let items = await Scripture.find(filter).sort({ createdAt: 1 });
    if (items.length === 0 && !tradition && !classification) {
      items = memoryStore.scriptures;
    }
    return res.json(new ApiResponse(200, items));
  }

  let items = [...memoryStore.scriptures];
  if (tradition) items = items.filter((s) => s.tradition === tradition);
  if (classification) items = items.filter((s) => s.classification === classification);
  return res.json(new ApiResponse(200, items));
});

export const getScriptureBySlug = asyncHandler(async (req, res) => {
  const { slug } = req.params;

  if (isMongoConnected()) {
    const scripture =
      (await Scripture.findOne({ slug })) ||
      memoryStore.scriptures.find((s) => s.slug === slug);
    if (!scripture) throw new ApiError(404, 'Scripture not found');
    const dbShlokas = await Shloka.find({ scriptureSlug: slug }).sort({
      chapterNumber: 1,
      verseNumber: 1,
    });
    const shlokas =
      dbShlokas.length > 0
        ? dbShlokas
        : memoryStore.shlokas.filter((sh) => sh.scriptureSlug === slug);
    return res.json(new ApiResponse(200, { scripture, shlokas }));
  }

  const scripture = memoryStore.scriptures.find((s) => s.slug === slug);
  if (!scripture) throw new ApiError(404, 'Scripture not found');
  const shlokas = memoryStore.shlokas.filter((sh) => sh.scriptureSlug === slug);
  return res.json(new ApiResponse(200, { scripture, shlokas }));
});

export const getDailyShloka = asyncHandler(async (_req, res) => {
  if (isMongoConnected()) {
    const featured = await Shloka.findOne({ isFeaturedDaily: true });
    if (featured) return res.json(new ApiResponse(200, featured));
  }
  const shloka =
    memoryStore.shlokas.find((s) => s.isFeaturedDaily) || memoryStore.shlokas[0];
  return res.json(new ApiResponse(200, shloka));
});

export const getAllShlokas = asyncHandler(async (req, res) => {
  const { scriptureSlug, tag } = req.query;
  let items = isMongoConnected()
    ? await Shloka.find(scriptureSlug ? { scriptureSlug } : {})
    : [...memoryStore.shlokas];
  if (items.length === 0) items = [...memoryStore.shlokas];
  if (scriptureSlug) items = items.filter((s) => s.scriptureSlug === scriptureSlug);
  if (tag) items = items.filter((s) => s.tags?.includes(tag));
  return res.json(new ApiResponse(200, items));
});

export const getMantras = asyncHandler(async (req, res) => {
  const { tradition, deity, q } = req.query;
  let items = isMongoConnected() ? await Mantra.find({}) : [...memoryStore.mantras];
  if (items.length === 0) items = [...memoryStore.mantras];

  if (tradition) items = items.filter((m) => m.tradition === tradition);
  if (deity) {
    items = items.filter((m) =>
      m.deity.toLowerCase().includes(String(deity).toLowerCase())
    );
  }
  if (q) {
    const needle = String(q).toLowerCase();
    items = items.filter(
      (m) =>
        m.title.en.toLowerCase().includes(needle) ||
        m.deity.toLowerCase().includes(needle) ||
        m.sanskritText.includes(needle) ||
        m.transliteration.toLowerCase().includes(needle)
    );
  }
  return res.json(new ApiResponse(200, items));
});
