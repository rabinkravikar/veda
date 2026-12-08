import { isMongoConnected } from '../config/db.js';
import { Article, Mantra, PujaProcedure, Scripture, Shloka } from '../models/index.js';
import { CONTENT_ENTITLEMENT_TYPES } from '../models/ContentEntitlement.model.js';
import { memoryStore } from '../utils/seedData.js';
import { isReviewedAndPublished, isReviewedScripture, isReviewedShloka } from './publication.service.js';

const TARGETS = {
  article: { Model: Article, collection: 'articles' },
  scripture: { Model: Scripture, collection: 'scriptures' },
  shloka: { Model: Shloka, collection: 'shlokas' },
  mantra: { Model: Mantra, collection: 'mantras' },
  puja: { Model: PujaProcedure, collection: 'pujas' },
};

const idOf = (value) => String(value?._id ?? value?.id ?? value ?? '');
const hasIndividualPurchasePolicy = (item) =>
  (item?.accessPolicy?.anyOf || []).some((requirement) => String(requirement).toLowerCase() === 'individual_purchase');

const isGrantable = (type, item) => {
  if (!item || !hasIndividualPurchasePolicy(item)) return false;
  if (type === 'article') return item.status === 'published' && Boolean(item.author) && Boolean(item.reviewedBy);
  if (type === 'scripture') return isReviewedScripture(item);
  if (type === 'shloka' || type === 'mantra' || type === 'puja') return isReviewedAndPublished(item) && (type !== 'shloka' || isReviewedShloka(item));
  return false;
};

export const contentItemLabel = (type, item) => {
  if (type === 'shloka') {
    return `${item.scriptureSlug || 'Scripture'} · ${item.chapterNumber || '?'}:${item.verseNumber || '?'}`;
  }
  return String(item.title?.en || item.title || item.slug || idOf(item)).trim();
};

const loadCandidates = async (type) => {
  const target = TARGETS[type];
  if (!target) return [];
  return isMongoConnected()
    ? target.Model.find({ status: 'published' }).limit(5000).lean()
    : memoryStore[target.collection] || [];
};

export const listGrantableContentItems = async (type) => {
  if (!CONTENT_ENTITLEMENT_TYPES.includes(type)) return null;
  let candidates = await loadCandidates(type);
  if (type === 'shloka') {
    const scriptures = await loadCandidates('scripture');
    const reviewedSlugs = new Set(scriptures.filter(isReviewedScripture).map((scripture) => String(scripture.slug)));
    candidates = candidates.filter((item) => reviewedSlugs.has(String(item.scriptureSlug)));
  }
  return candidates.filter((item) => isGrantable(type, item)).map((item) => ({
    contentId: idOf(item),
    contentType: type,
    label: contentItemLabel(type, item),
    slug: String(item.slug || ''),
  }));
};

export const findGrantableContentItem = async (type, contentId) => {
  if (!CONTENT_ENTITLEMENT_TYPES.includes(type)) return null;
  const target = TARGETS[type];
  let item = null;
  if (isMongoConnected()) {
    if (!/^[0-9a-fA-F]{24}$/.test(String(contentId))) return null;
    item = await target.Model.findById(contentId);
  } else {
    item = (memoryStore[target.collection] || []).find((candidate) => idOf(candidate) === String(contentId)) || null;
  }
  if (!isGrantable(type, item)) return null;
  if (type === 'shloka') {
    const scripture = isMongoConnected()
      ? await Scripture.findOne({ slug: item.scriptureSlug }).lean()
      : memoryStore.scriptures.find((candidate) => candidate.slug === item.scriptureSlug);
    if (!isReviewedScripture(scripture)) return null;
  }
  return item;
};
