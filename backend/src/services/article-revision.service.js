import { isMongoConnected } from '../config/db.js';
import { ArticleRevision } from '../models/ArticleRevision.model.js';
import { memoryStore } from '../utils/seedData.js';
import { persistLocalStore } from '../utils/localStore.js';

const SNAPSHOT_FIELDS = [
  'slug', 'title', 'subtitle', 'description', 'summary', 'body', 'bodyFormat', 'notes', 'moduleType', 'newsLane', 'category', 'categoryLabel',
  'jyotishaType', 'jyotishaDetails', 'jivanDarshanProfile', 'taxonomyTopicId', 'contentPath', 'knowledgeDetails', 'author', 'authorName', 'createdBy', 'editedBy', 'sourceReferences',
  'contentRights', 'reviewedBy', 'approvedBy', 'approvedAt', 'publishedBy', 'publishedAt', 'scheduledPublishAt', 'scheduledBy', 'scheduleBlockedReason', 'publicationDate', 'verifiedBy', 'isScholarVerified', 'coverImage', 'coverImageRights',
  'tags', 'readingTimeMinutes', 'status', 'viewsCount', 'accessPolicy', 'seo', 'createdAt', 'updatedAt',
];
const REFERENCE_FIELDS = new Set(['category', 'author', 'createdBy', 'editedBy', 'reviewedBy', 'approvedBy', 'publishedBy', 'scheduledBy', 'verifiedBy']);
const REVISION_ACTIONS = new Set(['created', 'baseline', 'edited', 'drafted', 'approved', 'scheduled', 'unscheduled', 'published', 'scheduled_published', 'unpublished', 'archived', 'deleted']);

const cloneJson = (value) => JSON.parse(JSON.stringify(value));
const referenceId = (value) => {
  if (value == null) return value;
  if (typeof value === 'object') {
    if (value._id != null) return String(value._id);
    if (typeof value.id === 'string' || typeof value.id === 'number') return String(value.id);
    return String(value);
  }
  return String(value);
};

export const createArticleSnapshot = (article) => {
  const source = article?.toObject
    ? article.toObject({ depopulate: true, getters: false, virtuals: false, minimize: false })
    : article || {};
  const snapshot = {};
  for (const field of SNAPSHOT_FIELDS) {
    if (source[field] === undefined) continue;
    snapshot[field] = REFERENCE_FIELDS.has(field) && source[field] != null
      ? referenceId(source[field])
      : cloneJson(source[field]);
  }
  return snapshot;
};

export const listArticleRevisions = async (articleId) => {
  const normalizedId = String(articleId || '');
  if (isMongoConnected()) {
    return ArticleRevision.find({ articleId: normalizedId }).sort({ revisionNumber: 1 }).lean();
  }
  return (memoryStore.articleRevisions || [])
    .filter((revision) => String(revision.articleId) === normalizedId)
    .sort((left, right) => left.revisionNumber - right.revisionNumber)
    .map(cloneJson);
};

export const recordArticleRevision = async ({ article, actor, action }) => {
  const articleId = String(article?._id ?? '').trim();
  const actorId = String(actor?.id ?? actor?._id ?? '').trim();
  const actorRole = String(actor?.role ?? '').trim();
  if (!articleId || !actorId || !actorRole || !REVISION_ACTIONS.has(action)) {
    throw new Error('A valid article, authenticated actor, and revision action are required.');
  }

  const snapshot = createArticleSnapshot(article);
  if (isMongoConnected()) {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const latest = await ArticleRevision.findOne({ articleId }).sort({ revisionNumber: -1 }).select('revisionNumber').lean();
      const revisionNumber = Number(latest?.revisionNumber || 0) + 1;
      try {
        return await ArticleRevision.create({
          articleId,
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
    throw new Error('Could not allocate a unique article revision number.');
  }

  memoryStore.articleRevisions ||= [];
  const revisionNumber = memoryStore.articleRevisions
    .filter((revision) => String(revision.articleId) === articleId)
    .reduce((highest, revision) => Math.max(highest, Number(revision.revisionNumber) || 0), 0) + 1;
  const revision = {
    articleId,
    revisionNumber,
    action,
    actorId,
    actorRole,
    createdAt: new Date().toISOString(),
    snapshot,
  };
  memoryStore.articleRevisions.push(revision);
  persistLocalStore();
  return cloneJson(revision);
};

export const ensureArticleRevisionBaseline = async (article, actor) => {
  const articleId = String(article?._id ?? '').trim();
  const existing = await listArticleRevisions(articleId);
  if (existing.length) return existing[0];
  try {
    return await recordArticleRevision({ article, actor, action: 'baseline' });
  } catch (error) {
    if (error?.code !== 11000) throw error;
    const raced = await listArticleRevisions(articleId);
    if (raced.length) return raced[0];
    throw error;
  }
};
