import { isMongoConnected } from '../config/db.js';
import { ContentRevision, SACRED_CONTENT_TYPES } from '../models/ContentRevision.model.js';
import { memoryStore } from '../utils/seedData.js';
import { persistLocalStore } from '../utils/localStore.js';

const cloneJson = (value) => JSON.parse(JSON.stringify(value));
const validType = (value) => SACRED_CONTENT_TYPES.includes(String(value || ''));

export const createContentSnapshot = (item) => {
  const source = item?.toObject
    ? item.toObject({ depopulate: true, getters: false, virtuals: false, minimize: false })
    : item || {};
  const snapshot = { ...source };
  delete snapshot._id;
  delete snapshot.__v;
  return cloneJson(snapshot);
};

export const listContentRevisions = async (contentType, contentId) => {
  const type = String(contentType || '');
  const id = String(contentId || '');
  if (!validType(type) || !id) return [];
  if (isMongoConnected()) {
    return ContentRevision.find({ contentType: type, contentId: id })
      .sort({ revisionNumber: 1 })
      .lean();
  }
  return (memoryStore.contentRevisions || [])
    .filter((revision) => revision.contentType === type && String(revision.contentId) === id)
    .sort((left, right) => left.revisionNumber - right.revisionNumber)
    .map(cloneJson);
};

export const recordContentRevision = async ({ contentType, item, actor, action }) => {
  const type = String(contentType || '');
  const contentId = String(item?._id ?? '').trim();
  const actorId = String(actor?.id ?? actor?._id ?? '').trim();
  const actorRole = String(actor?.role ?? '').trim();
  if (!validType(type) || !contentId || !actorId || !actorRole) {
    throw new Error('A valid sacred-content record and authenticated actor are required.');
  }
  const snapshot = createContentSnapshot(item);
  if (isMongoConnected()) {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const latest = await ContentRevision.findOne({ contentType: type, contentId })
        .sort({ revisionNumber: -1 }).select('revisionNumber').lean();
      const revisionNumber = Number(latest?.revisionNumber || 0) + 1;
      try {
        return await ContentRevision.create({
          contentType: type,
          contentId,
          revisionNumber,
          action,
          actorId,
          actorRole,
          createdAt: new Date(),
          snapshot,
        });
      } catch (error) {
        if (error?.code !== 11000 || attempt === 4) throw error;
      }
    }
    throw new Error('Could not allocate a unique sacred-content revision number.');
  }

  memoryStore.contentRevisions ||= [];
  const revisionNumber = memoryStore.contentRevisions
    .filter((revision) => revision.contentType === type && String(revision.contentId) === contentId)
    .reduce((highest, revision) => Math.max(highest, Number(revision.revisionNumber) || 0), 0) + 1;
  const revision = {
    contentType: type,
    contentId,
    revisionNumber,
    action,
    actorId,
    actorRole,
    createdAt: new Date().toISOString(),
    snapshot,
  };
  memoryStore.contentRevisions.push(revision);
  persistLocalStore();
  return cloneJson(revision);
};

export const ensureContentRevisionBaseline = async ({ contentType, item, actor }) => {
  const contentId = String(item?._id ?? '').trim();
  const existing = await listContentRevisions(contentType, contentId);
  if (existing.length) return existing[0];
  try {
    return await recordContentRevision({ contentType, item, actor, action: 'baseline' });
  } catch (error) {
    if (error?.code !== 11000) throw error;
    const raced = await listContentRevisions(contentType, contentId);
    if (raced.length) return raced[0];
    throw error;
  }
};
