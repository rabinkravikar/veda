import { isMongoConnected } from '../config/db.js';
import {
  cloneDefaultNavigationStructure,
  DEFAULT_NAVIGATION_STRUCTURE,
  NAVIGATION_ORDER_IDS,
  isValidNavigationStructure,
  upgradeStoredNavigationStructure,
} from '../config/navigation-structure.js';
import { NavigationConfigRevision } from '../models/NavigationConfigRevision.model.js';
import { memoryStore } from '../utils/seedData.js';
import { persistLocalStore } from '../utils/localStore.js';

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

export const getAdminNavigationConfig = async () => ({
  structure: await getNavigationStructure(),
  history: await listNavigationConfigRevisions(),
});

export const saveNavigationStructure = async (structure, actor) => {
  if (!isValidNavigationStructure(structure)) {
    throw new Error('Navigation structure contains an invalid order, footer section, or unapproved internal link.');
  }
  const actorId = String(actor?.id ?? actor?._id ?? '').trim();
  const actorRole = String(actor?.role ?? '').trim();
  if (!actorId || actorRole !== 'super_admin') throw new Error('An authenticated Master Admin is required.');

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
  const currentStructure = upgradeStoredNavigationStructure(current?.structure);
  if (sameStructure(currentStructure, nextStructure) || (!current && sameStructure(DEFAULT_NAVIGATION_STRUCTURE, nextStructure))) {
    return { structure: cloneStructure(currentStructure || DEFAULT_NAVIGATION_STRUCTURE), revision: current || null };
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
