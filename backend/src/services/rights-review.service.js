import { createHash, randomUUID } from 'node:crypto';

const EXCLUDED_FINGERPRINT_FIELDS = new Set([
  '_id', '__v', 'id', 'createdAt', 'updatedAt', 'status', 'reviewedBy', 'publishedAt', 'rightsReview',
  'internalNotes', 'taxonomyTopicId', 'contentPath', 'contributor',
]);

const canonicalize = (value) => {
  if (value === null || value === undefined) return value ?? null;
  if (value instanceof Date) return value.toISOString();
  if (typeof value?.toHexString === 'function') return value.toHexString();
  if (Array.isArray(value)) return value.map(canonicalize);
  if (typeof value === 'object') {
    return Object.fromEntries(Object.keys(value)
      .filter((key) => typeof value[key] !== 'function')
      .sort()
      .map((key) => [key, canonicalize(value[key])]));
  }
  return value;
};

export const materialContentFingerprint = (item) => {
  const source = item?.toObject
    ? item.toObject({ depopulate: true, getters: false, virtuals: false, versionKey: false })
    : { ...(item || {}) };
  for (const field of EXCLUDED_FINGERPRINT_FIELDS) delete source[field];
  return createHash('sha256').update(JSON.stringify(canonicalize(source))).digest('hex');
};

export const rightsReviewIsCurrent = (item) => {
  const review = item?.rightsReview;
  if (review?.status !== 'reviewed' || !String(review.reviewerId || '').trim() ||
      !review.reviewedAt || !String(review.sourceEdition || '').trim() ||
      !String(review.licenseBasis || '').trim() || !String(review.reviewNote || '').trim() ||
      !String(review.contentFingerprint || '').trim()) return false;
  return review.contentFingerprint === materialContentFingerprint(item);
};

const makeEvent = ({ eventType, status, actorId, at, note = '', sourceEdition = '', licenseBasis = '', previousStatus = '', previousFingerprint = '', contentFingerprint = '' }) => ({
  eventId: randomUUID(),
  eventType,
  status,
  actorId: String(actorId || 'system:unknown'),
  at: at || new Date(),
  sourceEdition,
  licenseBasis,
  note,
  previousStatus,
  previousFingerprint,
  contentFingerprint,
});

export const createPendingRightsReview = ({ actorId = 'system:unknown', at = new Date(), note = 'No human rights approval is inferred.' } = {}) => ({
  status: 'pending',
  reviewerId: '',
  reviewedAt: null,
  sourceEdition: '',
  licenseBasis: '',
  reviewNote: '',
  contentFingerprint: '',
  history: [makeEvent({ eventType: 'created', status: 'pending', actorId, at, note })],
});

export const makeRightsReviewEvent = makeEvent;

export const resetRightsReview = (currentReview, { actorId, at = new Date(), note = 'Material content or source changed; a new human rights review is required.', contentFingerprint = '' } = {}) => {
  const previousStatus = currentReview?.status || 'pending';
  const previousFingerprint = currentReview?.contentFingerprint || '';
  const history = Array.isArray(currentReview?.history) ? [...currentReview.history] : [];
  history.push(makeEvent({
    eventType: 'reset',
    status: 'pending',
    actorId,
    at,
    note,
    previousStatus,
    previousFingerprint,
    contentFingerprint,
  }));
  return {
    status: 'pending',
    reviewerId: '',
    reviewedAt: null,
    sourceEdition: '',
    licenseBasis: '',
    reviewNote: '',
    contentFingerprint,
    history,
  };
};
