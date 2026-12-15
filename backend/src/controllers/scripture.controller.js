import { isMongoConnected } from '../config/db.js';
import { Bhajan, Scripture, Shloka, Mantra } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { memoryStore } from '../utils/seedData.js';
import { canAccessContent, filterAccessibleContent, filterAccessibleShlokas } from '../services/access.service.js';
import { isReviewedAndPublished, isReviewedBhajan, isReviewedScripture, isReviewedShloka } from '../services/publication.service.js';
import { projectPublicMantra, projectPublicScripture, projectPublicShloka } from '../services/public-sacred-content-projection.service.js';
import { buildBhajanCategoryOptionList, listContentTaxonomyNodes } from '../services/content-taxonomy.service.js';

export const getScriptures = asyncHandler(async (req, res) => {
  const { tradition, classification } = req.query;
  let items;
  if (isMongoConnected()) {
    const filter = {};
    if (tradition) filter.tradition = tradition;
    if (classification) filter.classification = classification;
    const databaseItems = await Scripture.find(filter).sort({ createdAt: 1 });
    items = databaseItems.length
      ? databaseItems.filter(isReviewedScripture)
      : !tradition && !classification ? memoryStore.scriptures.filter(isReviewedScripture) : [];
  } else {
    items = memoryStore.scriptures.filter(isReviewedScripture);
    if (tradition) items = items.filter((scripture) => scripture.tradition === tradition);
    if (classification) items = items.filter((scripture) => scripture.classification === classification);
  }
  const accessible = await filterAccessibleContent(items, req.user, { contentType: 'scripture' });
  return res.json(new ApiResponse(200, accessible.map(projectPublicScripture)));
});

export const getScriptureBySlug = asyncHandler(async (req, res) => {
  const { slug } = req.params;
  let scripture;
  let shlokas;
  if (isMongoConnected()) {
    scripture = (await Scripture.findOne({ slug })) || memoryStore.scriptures.find((item) => item.slug === slug);
    if (!scripture || !isReviewedScripture(scripture) || !(await canAccessContent(scripture, req.user, 'scripture'))) throw new ApiError(404, 'Scripture not found');
    shlokas = (await Shloka.find({ scriptureSlug: slug, status: 'published' }).sort({ chapterNumber: 1, verseNumber: 1 }).lean()).filter(isReviewedShloka);
  } else {
    scripture = memoryStore.scriptures.find((item) => item.slug === slug);
    if (!scripture || !isReviewedScripture(scripture) || !(await canAccessContent(scripture, req.user, 'scripture'))) throw new ApiError(404, 'Scripture not found');
    shlokas = memoryStore.shlokas.filter((item) => item.scriptureSlug === slug && isReviewedShloka(item));
  }
  const accessibleShlokas = await filterAccessibleShlokas(shlokas, req.user);
  return res.json(new ApiResponse(200, {
    scripture: projectPublicScripture(scripture),
    shlokas: accessibleShlokas.map(projectPublicShloka),
  }));
});

export const getDailyShloka = asyncHandler(async (req, res) => {
  const databaseItems = isMongoConnected()
    ? await Shloka.find({ status: 'published' }).sort({ isFeaturedDaily: -1, createdAt: 1 }).limit(200).lean()
    : [];
  const items = databaseItems.length
    ? databaseItems.filter(isReviewedShloka)
    : memoryStore.shlokas.filter(isReviewedShloka);
  const accessible = await filterAccessibleShlokas(items, req.user);
  const selected = accessible.find((item) => item.isFeaturedDaily) || accessible[0] || null;
  return res.json(new ApiResponse(200, selected ? projectPublicShloka(selected) : null));
});

export const getAllShlokas = asyncHandler(async (req, res) => {
  const { scriptureSlug, tag } = req.query;
  const databaseItems = isMongoConnected()
    ? await Shloka.find({ ...(scriptureSlug ? { scriptureSlug } : {}), status: 'published' }).sort({ chapterNumber: 1, verseNumber: 1 }).limit(2000).lean()
    : [];
  let items = databaseItems.length
    ? databaseItems.filter(isReviewedShloka)
    : memoryStore.shlokas.filter(isReviewedShloka);
  if (scriptureSlug) items = items.filter((item) => item.scriptureSlug === scriptureSlug);
  if (tag) items = items.filter((item) => item.tags?.includes(tag));
  const accessible = await filterAccessibleShlokas(items, req.user);
  return res.json(new ApiResponse(200, accessible.map(projectPublicShloka)));
});

export const getRelatedShlokas = asyncHandler(async (req, res) => {
  const slug = String(req.query.slug || '');
  const match = slug.match(/^([a-z0-9-]{1,120}):(\d{1,5}):(\d{1,6})$/i);
  if (!match) throw new ApiError(400, 'Provide a verse key in scripture-slug:chapter:verse format.');
  const [, scriptureSlug, chapterText, verseText] = match;
  const chapterNumber = Number(chapterText);
  const verseNumber = Number(verseText);
  const source = isMongoConnected()
    ? await Shloka.findOne({ scriptureSlug, chapterNumber, verseNumber }).lean()
    : memoryStore.shlokas.find((item) => item.scriptureSlug === scriptureSlug && Number(item.chapterNumber) === chapterNumber && Number(item.verseNumber) === verseNumber);
  if (!source || !isReviewedShloka(source) || !(await filterAccessibleShlokas([source], req.user)).length) {
    throw new ApiError(404, 'Verse not found.');
  }
  const references = (source.relatedVerses || []).filter((reference) => reference !== slug);
  const related = [];
  for (const reference of references) {
    const [relatedSlug, relatedChapter, relatedVerse] = String(reference).split(':');
    const item = isMongoConnected()
      ? await Shloka.findOne({ scriptureSlug: relatedSlug, chapterNumber: Number(relatedChapter), verseNumber: Number(relatedVerse) }).lean()
      : memoryStore.shlokas.find((verse) => verse.scriptureSlug === relatedSlug && Number(verse.chapterNumber) === Number(relatedChapter) && Number(verse.verseNumber) === Number(relatedVerse));
    if (item) related.push(item);
  }
  const accessible = await filterAccessibleShlokas(related, req.user);
  return res.json(new ApiResponse(200, accessible.map(projectPublicShloka)));
});

const localizedValues = (value) => {
  if (typeof value === 'string') return [value];
  if (!value || typeof value !== 'object') return [];
  return Object.values(value).filter((item) => typeof item === 'string');
};

const publicBhajanProjection = (item) => {
  const source = typeof item?.toObject === 'function'
    ? item.toObject({ depopulate: true, getters: false, virtuals: false })
    : item || {};
  return {
    _id: source._id,
    slug: typeof source.slug === 'string' ? source.slug : '',
    title: source.title,
    subtitle: source.subtitle,
    description: source.description,
    deity: source.deity,
    bhajanType: source.bhajanType,
    bhajanCategory: typeof source.bhajanCategory === 'string' ? source.bhajanCategory : 'Other Bhajan',
    occasion: source.occasion,
    singer: source.singer,
    composer: source.composer,
    contributor: source.contributor,
    lyrics: source.lyrics,
    transliterationIAST: source.transliterationIAST,
    meaning: source.meaning,
    sourceReferences: Array.isArray(source.sourceReferences) ? source.sourceReferences.filter((value) => typeof value === 'string') : [],
    audioUrl: source.audioUrl,
    videoUrl: source.videoUrl,
    coverImage: source.coverImage,
    pdfUrl: source.pdfUrl,
    tags: Array.isArray(source.tags) ? source.tags.filter((value) => typeof value === 'string') : [],
  };
};

export const getPublicBhajanCategories = asyncHandler(async (_req, res) => {
  const categories = buildBhajanCategoryOptionList(await listContentTaxonomyNodes())
    .map(({ value, label }) => ({ value, label }));
  return res.json(new ApiResponse(200, categories, 'Bhajan categories loaded.'));
});

export const getMantras = asyncHandler(async (req, res) => {
  const { category, tradition, deity, q } = req.query;
  let items = isMongoConnected()
    ? (await Mantra.find({ status: 'published' }).sort({ updatedAt: -1 }).lean()).filter(isReviewedAndPublished)
    : memoryStore.mantras.filter(isReviewedAndPublished);
  if (category) items = items.filter((mantra) => mantra.category === category);
  if (tradition) items = items.filter((mantra) => mantra.tradition === tradition);
  if (deity) items = items.filter((mantra) => String(mantra.deity || '').toLowerCase().includes(String(deity).toLowerCase()));
  if (q) {
    const needle = String(q).toLowerCase();
    items = items.filter((mantra) => [
      ...localizedValues(mantra.title),
      ...localizedValues(mantra.meaning),
      mantra.deity,
      mantra.sanskritText,
      mantra.transliteration,
    ].some((value) => String(value || '').toLowerCase().includes(needle)));
  }
  const accessible = await filterAccessibleContent(items, req.user, { contentType: 'mantra' });
  return res.json(new ApiResponse(200, accessible.map(projectPublicMantra)));
});

export const getBhajans = asyncHandler(async (req, res) => {
  const { bhajanType, bhajanCategory, deity, q } = req.query;
  let items = isMongoConnected()
    ? (await Bhajan.find({ status: 'published' }).sort({ updatedAt: -1 }).limit(2000).lean()).filter(isReviewedBhajan)
    : memoryStore.bhajans.filter(isReviewedBhajan);
  if (bhajanType) items = items.filter((item) => String(item.bhajanType || '').toLowerCase() === String(bhajanType).toLowerCase());
  if (bhajanCategory) items = items.filter((item) => String(item.bhajanCategory || 'Other Bhajan').toLowerCase() === String(bhajanCategory).toLowerCase());
  if (deity) items = items.filter((item) => String(item.deity || '').toLowerCase().includes(String(deity).toLowerCase()));
  if (q) {
    const needle = String(q).toLowerCase();
    items = items.filter((item) => [
      ...localizedValues(item.title), ...localizedValues(item.meaning),
      item.deity, item.bhajanType, item.bhajanCategory, item.occasion, item.singer, item.composer, item.lyrics,
      ...localizedValues(item.subtitle), ...localizedValues(item.description),
      item.transliterationIAST, ...(item.tags || []), ...(item.sourceReferences || []),
    ].some((value) => String(value || '').toLowerCase().includes(needle)));
  }
  const accessible = await filterAccessibleContent(items, req.user, { contentType: 'bhajan' });
  return res.json(new ApiResponse(200, accessible.map(publicBhajanProjection)));
});
