import { isMongoConnected } from '../config/db.js';
import { HOMEPAGE_MODULE_IDS, isValidHomepageModuleOrder } from '../config/homepage-modules.js';
import { HomepageModuleOrderRevision } from '../models/HomepageModuleOrderRevision.model.js';
import { memoryStore } from '../utils/seedData.js';
import { persistLocalStore } from '../utils/localStore.js';

const HISTORY_LIMIT = 50;
const defaultOrder = () => [...HOMEPAGE_MODULE_IDS];
const plain = (revision) => revision?.toObject ? revision.toObject() : revision;
const sameOrder = (left, right) => Array.isArray(left) && left.length === right.length && left.every((id, index) => id === right[index]);
const storedRevisionNumber = (revision) => {
  const value = revision?.revisionNumber;
  const number = typeof value === 'number' ? value : typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : NaN;
  return Number.isSafeInteger(number) && number > 0 ? number : 0;
};
const isValidStoredRevision = (revision) => {
  const rawCreatedAt = revision?.createdAt;
  const createdAt = rawCreatedAt instanceof Date ? rawCreatedAt.getTime() : typeof rawCreatedAt === 'string' ? Date.parse(rawCreatedAt) : NaN;
  return Boolean(revision && typeof revision === 'object' &&
    Number.isSafeInteger(revision.revisionNumber) && revision.revisionNumber > 0 &&
    isValidHomepageModuleOrder(revision.moduleOrder) &&
    typeof revision.actorId === 'string' && revision.actorId.trim() &&
    revision.actorRole === 'super_admin' && Number.isFinite(createdAt));
};

export const listHomepageModuleOrderRevisions = async () => {
  if (isMongoConnected()) {
    const revisions = await HomepageModuleOrderRevision.find({})
      .sort({ revisionNumber: -1 })
      .limit(HISTORY_LIMIT * 2)
      .lean();
    return revisions.filter(isValidStoredRevision).slice(0, HISTORY_LIMIT).reverse();
  }
  const revisions = Array.isArray(memoryStore.homepageModuleOrderRevisions) ? memoryStore.homepageModuleOrderRevisions : [];
  return revisions
    .filter(isValidStoredRevision)
    .slice()
    .sort((left, right) => left.revisionNumber - right.revisionNumber)
    .slice(-HISTORY_LIMIT)
    .map((revision) => JSON.parse(JSON.stringify(revision)));
};

export const getHomepageModuleOrder = async () => {
  const history = await listHomepageModuleOrderRevisions();
  return history.at(-1)?.moduleOrder?.slice() || defaultOrder();
};

export const getAdminHomepageModuleOrder = async () => {
  const history = await listHomepageModuleOrderRevisions();
  return {
    moduleOrder: history.at(-1)?.moduleOrder?.slice() || defaultOrder(),
    history,
  };
};

export const saveHomepageModuleOrder = async (moduleOrder, actor) => {
  if (!isValidHomepageModuleOrder(moduleOrder)) {
    throw new Error('Homepage module order must contain every allowlisted module exactly once.');
  }
  const actorId = String(actor?.id ?? actor?._id ?? '').trim();
  const actorRole = String(actor?.role ?? '').trim();
  if (!actorId || actorRole !== 'super_admin') throw new Error('An authenticated Master Admin is required.');

  if (isMongoConnected()) {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const revisions = await HomepageModuleOrderRevision.find({})
        .sort({ revisionNumber: -1 })
        .limit(HISTORY_LIMIT * 2)
        .select('revisionNumber moduleOrder actorId actorRole createdAt')
        .lean();
      const latest = revisions.find(isValidStoredRevision);
      if (sameOrder(latest?.moduleOrder, moduleOrder) || (!latest && sameOrder(defaultOrder(), moduleOrder))) {
        return { moduleOrder: latest?.moduleOrder?.slice() || defaultOrder(), revision: latest || null };
      }
      const highestRevisionNumber = revisions.reduce((highest, item) => Math.max(highest, storedRevisionNumber(item)), 0);
      if (highestRevisionNumber >= Number.MAX_SAFE_INTEGER) throw new Error('Homepage module-order revision history is full.');
      try {
        const revision = await HomepageModuleOrderRevision.create({
          revisionNumber: highestRevisionNumber + 1,
          moduleOrder: [...moduleOrder],
          actorId,
          actorRole,
          createdAt: new Date(),
        });
        return { moduleOrder: revision.moduleOrder.slice(), revision: plain(revision) };
      } catch (error) {
        if (error?.code !== 11000 || attempt === 4) throw error;
      }
    }
    throw new Error('Could not allocate a unique homepage module-order revision.');
  }

  if (memoryStore.homepageModuleOrderRevisions == null) memoryStore.homepageModuleOrderRevisions = [];
  if (!Array.isArray(memoryStore.homepageModuleOrderRevisions)) throw new Error('Homepage module-order revision history is unavailable.');
  const revisions = memoryStore.homepageModuleOrderRevisions;
  const current = revisions
    .filter(isValidStoredRevision)
    .sort((left, right) => left.revisionNumber - right.revisionNumber)
    .at(-1);
  if (sameOrder(current?.moduleOrder, moduleOrder) || (!current && sameOrder(defaultOrder(), moduleOrder))) {
    return { moduleOrder: current?.moduleOrder?.slice() || defaultOrder(), revision: current || null };
  }
  const highestRevisionNumber = revisions.reduce((highest, item) => Math.max(highest, storedRevisionNumber(item)), 0);
  if (highestRevisionNumber >= Number.MAX_SAFE_INTEGER) throw new Error('Homepage module-order revision history is full.');

  const revision = {
    revisionNumber: highestRevisionNumber + 1,
    moduleOrder: [...moduleOrder],
    actorId,
    actorRole,
    createdAt: new Date().toISOString(),
  };
  revisions.push(revision);
  persistLocalStore();
  return { moduleOrder: [...revision.moduleOrder], revision: JSON.parse(JSON.stringify(revision)) };
};
