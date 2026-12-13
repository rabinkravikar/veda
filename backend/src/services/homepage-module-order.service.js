import { isMongoConnected } from '../config/db.js';
import { HOMEPAGE_MODULE_IDS, isValidHomepageModuleOrder, isValidHomepageModuleVisibility } from '../config/homepage-modules.js';
import { HomepageModuleOrderRevision } from '../models/HomepageModuleOrderRevision.model.js';
import { memoryStore } from '../utils/seedData.js';
import { persistLocalStore } from '../utils/localStore.js';

const HISTORY_LIMIT = 50;
const defaultOrder = () => [...HOMEPAGE_MODULE_IDS];
const defaultVisibility = () => [...HOMEPAGE_MODULE_IDS];
const plain = (revision) => revision?.toObject ? revision.toObject() : revision;
const sameOrder = (left, right) => Array.isArray(left) && left.length === right.length && left.every((id, index) => id === right[index]);
const sameVisibility = (left, right) => Array.isArray(left) && Array.isArray(right) &&
  left.length === right.length && left.every((id) => right.includes(id));
const visibilityForRevision = (revision) => isValidHomepageModuleVisibility(revision?.visibleModuleIds)
  ? revision.visibleModuleIds.slice()
  : defaultVisibility();
const configForRevision = (revision) => ({
  moduleOrder: revision?.moduleOrder?.slice() || defaultOrder(),
  visibleModuleIds: visibilityForRevision(revision),
});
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
    (revision.visibleModuleIds === undefined || isValidHomepageModuleVisibility(revision.visibleModuleIds)) &&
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

export const getHomepageModuleConfig = async () => {
  const history = await listHomepageModuleOrderRevisions();
  return configForRevision(history.at(-1));
};

export const getHomepageModuleOrder = async () => (await getHomepageModuleConfig()).moduleOrder;

export const getAdminHomepageModuleOrder = async () => {
  const history = await listHomepageModuleOrderRevisions();
  return {
    ...configForRevision(history.at(-1)),
    history: history.map((revision) => ({
      ...revision,
      visibleModuleIds: visibilityForRevision(revision),
    })),
  };
};

export const saveHomepageModuleOrder = async (moduleOrder, actor, visibleModuleIds) => {
  if (!isValidHomepageModuleOrder(moduleOrder)) {
    throw new Error('Homepage module order must contain every allowlisted module exactly once.');
  }
  if (visibleModuleIds !== undefined && !isValidHomepageModuleVisibility(visibleModuleIds)) {
    throw new Error('Visible homepage modules must be a unique subset of the allowlist.');
  }
  const actorId = String(actor?.id ?? actor?._id ?? '').trim();
  const actorRole = String(actor?.role ?? '').trim();
  if (!actorId || actorRole !== 'super_admin') throw new Error('An authenticated Master Admin is required.');

  if (isMongoConnected()) {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const revisions = await HomepageModuleOrderRevision.find({})
        .sort({ revisionNumber: -1 })
        .limit(HISTORY_LIMIT * 2)
        .select('revisionNumber moduleOrder visibleModuleIds actorId actorRole createdAt')
        .lean();
      const latest = revisions.find(isValidStoredRevision);
      const nextVisibility = visibleModuleIds === undefined ? visibilityForRevision(latest) : [...visibleModuleIds];
      if (sameOrder(latest?.moduleOrder || defaultOrder(), moduleOrder) &&
        sameVisibility(visibilityForRevision(latest), nextVisibility)) {
        const current = configForRevision(latest);
        return { ...current, revision: latest ? { ...plain(latest), visibleModuleIds: current.visibleModuleIds } : null };
      }
      const highestRevisionNumber = revisions.reduce((highest, item) => Math.max(highest, storedRevisionNumber(item)), 0);
      if (highestRevisionNumber >= Number.MAX_SAFE_INTEGER) throw new Error('Homepage module-order revision history is full.');
      try {
        const revision = await HomepageModuleOrderRevision.create({
          revisionNumber: highestRevisionNumber + 1,
          moduleOrder: [...moduleOrder],
          visibleModuleIds: [...nextVisibility],
          actorId,
          actorRole,
          createdAt: new Date(),
        });
        return { ...configForRevision(revision), revision: plain(revision) };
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
  const nextVisibility = visibleModuleIds === undefined ? visibilityForRevision(current) : [...visibleModuleIds];
  if (sameOrder(current?.moduleOrder || defaultOrder(), moduleOrder) &&
    sameVisibility(visibilityForRevision(current), nextVisibility)) {
    const config = configForRevision(current);
    return { ...config, revision: current ? { ...current, visibleModuleIds: config.visibleModuleIds } : null };
  }
  const highestRevisionNumber = revisions.reduce((highest, item) => Math.max(highest, storedRevisionNumber(item)), 0);
  if (highestRevisionNumber >= Number.MAX_SAFE_INTEGER) throw new Error('Homepage module-order revision history is full.');

  const revision = {
    revisionNumber: highestRevisionNumber + 1,
    moduleOrder: [...moduleOrder],
    visibleModuleIds: [...nextVisibility],
    actorId,
    actorRole,
    createdAt: new Date().toISOString(),
  };
  revisions.push(revision);
  persistLocalStore();
  return { ...configForRevision(revision), revision: JSON.parse(JSON.stringify(revision)) };
};
