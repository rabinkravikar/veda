import { isMongoConnected } from '../config/db.js';
import {
  cloneDefaultNavigationStructure,
  DEFAULT_NAVIGATION_STRUCTURE,
  NAVIGATION_ORDER_IDS,
  isWebsitePageNavigationId,
  isWebsitePageSlug,
  websitePageNavigationId,
  isValidNavigationStructure,
  upgradeStoredNavigationStructure,
} from '../config/navigation-structure.js';
import { Article } from '../models/Article.model.js';
import { NavigationConfigRevision } from '../models/NavigationConfigRevision.model.js';
import { ApiError } from '../utils/ApiError.js';
import { memoryStore } from '../utils/seedData.js';
import { persistLocalStore } from '../utils/localStore.js';
import { filterAccessibleContent } from './access.service.js';

const HISTORY_LIMIT = 50;
const plain = (revision) => revision?.toObject ? revision.toObject() : revision;
const cloneStructure = (structure) => ({
  ...Object.fromEntries(Object.keys(NAVIGATION_ORDER_IDS).map((key) => [key, [...structure[key]]])),
  footerSections: structure.footerSections.map((section) => ({ ...section, title: { ...section.title }, itemIds: [...section.itemIds] })),
});
const sameStructure = (left, right) => isValidNavigationStructure(left) && isValidNavigationStructure(right) &&
  JSON.stringify(left) === JSON.stringify(right);
const storedRevisionNumber = (revision) => {
  const value = revision?.revisionNumber;
  return Number.isSafeInteger(value) && value > 0 ? value : 0;
};
const isValidStoredRevision = (revision) => {
  const rawCreatedAt = revision?.createdAt;
  const createdAt = rawCreatedAt instanceof Date ? rawCreatedAt.getTime() : typeof rawCreatedAt === 'string' ? Date.parse(rawCreatedAt) : NaN;
  return Boolean(revision && typeof revision === 'object' &&
    storedRevisionNumber(revision) > 0 &&
    Boolean(upgradeStoredNavigationStructure(revision.structure)) &&
    typeof revision.actorId === 'string' && revision.actorId.trim() &&
    revision.actorRole === 'super_admin' && Number.isFinite(createdAt));
};

export const listNavigationConfigRevisions = async () => {
  if (isMongoConnected()) {
    const revisions = await NavigationConfigRevision.find({})
      .sort({ revisionNumber: -1 })
      .limit(HISTORY_LIMIT * 2)
      .lean();
    return revisions.filter(isValidStoredRevision).slice(0, HISTORY_LIMIT).reverse();
  }
  const revisions = Array.isArray(memoryStore.navigationConfigRevisions) ? memoryStore.navigationConfigRevisions : [];
  return revisions
    .filter(isValidStoredRevision)
    .slice()
    .sort((left, right) => left.revisionNumber - right.revisionNumber)
    .slice(-HISTORY_LIMIT)
    .map((revision) => JSON.parse(JSON.stringify(revision)));
};

export const getNavigationStructure = async () => {
  const history = await listNavigationConfigRevisions();
  const structure = history.length ? upgradeStoredNavigationStructure(history.at(-1).structure) : null;
  return structure || cloneDefaultNavigationStructure();
};

const safeWebsitePageTitle = (title) => Object.fromEntries(['en', 'ne', 'hi', 'sa'].map((locale) => [
  locale,
  typeof title?.[locale] === 'string' ? title[locale].slice(0, 200) : '',
]));

export const listPublicWebsitePageMenuItems = async () => {
  const candidates = isMongoConnected()
    ? await Article.find({ moduleType: 'website_page', status: 'published', author: { $exists: true, $ne: null }, reviewedBy: { $exists: true, $ne: null } })
      .select('slug title accessPolicy').sort({ slug: 1 }).limit(2000).lean()
    : memoryStore.articles.filter((article) => article.moduleType === 'website_page' && article.status === 'published' && Boolean(article.author) && Boolean(article.reviewedBy));
  const safeCandidates = candidates.filter((page) => isWebsitePageSlug(page.slug));
  const publicPages = await filterAccessibleContent(safeCandidates, null, { contentType: 'article' });
  return publicPages.map((page) => ({ id: websitePageNavigationId(page.slug), slug: page.slug, title: safeWebsitePageTitle(page.title) }));
};

export const getPublicNavigationConfigData = async () => {
  const [structure, websitePages] = await Promise.all([getNavigationStructure(), listPublicWebsitePageMenuItems()]);
  const availablePageIds = new Set(websitePages.map((page) => page.id));
  const publicStructure = cloneStructure(structure);
  publicStructure.footerSections = publicStructure.footerSections
    .map((section) => ({ ...section, itemIds: section.itemIds.filter((id) => !isWebsitePageNavigationId(id) || availablePageIds.has(id)) }))
    .filter((section) => section.itemIds.length > 0);
  if (!publicStructure.footerSections.length) publicStructure.footerSections = cloneDefaultNavigationStructure().footerSections;
  return { structure: publicStructure, websitePages };
};

export const getAdminNavigationConfig = async () => ({
  structure: await getNavigationStructure(),
  history: await listNavigationConfigRevisions(),
  websitePages: await listPublicWebsitePageMenuItems(),
});

export const saveNavigationStructure = async (structure, actor) => {
  if (!isValidNavigationStructure(structure)) {
    throw new Error('Navigation structure contains an invalid order, footer section, or unapproved internal link.');
  }
  const actorId = String(actor?.id ?? actor?._id ?? '').trim();
  const actorRole = String(actor?.role ?? '').trim();
  if (!actorId || actorRole !== 'super_admin') throw new Error('An authenticated Master Admin is required.');

  const currentStructure = await getNavigationStructure();
  const existingPageIds = new Set(currentStructure.footerSections.flatMap((section) => section.itemIds).filter(isWebsitePageNavigationId));
  const requestedNewPageIds = [...new Set(structure.footerSections.flatMap((section) => section.itemIds)
    .filter((id) => isWebsitePageNavigationId(id) && !existingPageIds.has(id)))];
  if (requestedNewPageIds.length) {
    const availablePageIds = new Set((await listPublicWebsitePageMenuItems()).map((page) => page.id));
    if (requestedNewPageIds.some((id) => !availablePageIds.has(id))) {
      throw new ApiError(400, 'Only currently published, publicly accessible Website Pages can be added to public navigation.');
    }
  }

  const nextStructure = cloneStructure(structure);
  if (isMongoConnected()) {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const revisions = await NavigationConfigRevision.find({})
        .sort({ revisionNumber: -1 })
        .limit(HISTORY_LIMIT * 2)
        .select('revisionNumber structure actorId actorRole createdAt')
        .lean();
      const latest = revisions.find(isValidStoredRevision);
      const latestStructure = upgradeStoredNavigationStructure(latest?.structure);
      if (sameStructure(latestStructure, nextStructure) || (!latest && sameStructure(DEFAULT_NAVIGATION_STRUCTURE, nextStructure))) {
        return { structure: cloneStructure(latestStructure || DEFAULT_NAVIGATION_STRUCTURE), revision: latest || null };
      }
      const highestRevisionNumber = revisions.reduce((highest, item) => Math.max(highest, storedRevisionNumber(item)), 0);
      if (highestRevisionNumber >= Number.MAX_SAFE_INTEGER) throw new Error('Navigation revision history is full.');
      try {
        const revision = await NavigationConfigRevision.create({
          revisionNumber: highestRevisionNumber + 1,
          structure: nextStructure,
          actorId,
          actorRole,
          createdAt: new Date(),
        });
        return { structure: cloneStructure(revision.structure), revision: plain(revision) };
      } catch (error) {
        if (error?.code !== 11000 || attempt === 4) throw error;
      }
    }
    throw new Error('Could not allocate a unique navigation revision.');
  }

  if (memoryStore.navigationConfigRevisions == null) memoryStore.navigationConfigRevisions = [];
  if (!Array.isArray(memoryStore.navigationConfigRevisions)) throw new Error('Navigation revision history is unavailable.');
  const revisions = memoryStore.navigationConfigRevisions;
  const current = revisions
    .filter(isValidStoredRevision)
    .sort((left, right) => left.revisionNumber - right.revisionNumber)
    .at(-1);
  const latestStructure = upgradeStoredNavigationStructure(current?.structure);
  if (sameStructure(latestStructure, nextStructure) || (!current && sameStructure(DEFAULT_NAVIGATION_STRUCTURE, nextStructure))) {
    return { structure: cloneStructure(latestStructure || DEFAULT_NAVIGATION_STRUCTURE), revision: current || null };
  }
  const highestRevisionNumber = revisions.reduce((highest, item) => Math.max(highest, storedRevisionNumber(item)), 0);
  if (highestRevisionNumber >= Number.MAX_SAFE_INTEGER) throw new Error('Navigation revision history is full.');

  const revision = {
    revisionNumber: highestRevisionNumber + 1,
    structure: nextStructure,
    actorId,
    actorRole,
    createdAt: new Date().toISOString(),
  };
  revisions.push(revision);
  persistLocalStore();
  return { structure: cloneStructure(revision.structure), revision: JSON.parse(JSON.stringify(revision)) };
};
