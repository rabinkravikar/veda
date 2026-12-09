import { rightsReviewIsCurrent } from './rights-review.service.js';

export const isPubliclyPublished = (item) =>
  item?.status === undefined || item.status === 'published';

export const isExplicitlyPublished = (item) =>
  item?.status === 'published' && rightsReviewIsCurrent(item);

export const isReviewedAndPublished = (item) =>
  item?.status === 'published' && Boolean(item?.reviewedBy) && Boolean(item?.publishedAt) && rightsReviewIsCurrent(item);

const hasText = (value) => {
  if (typeof value === 'string') return Boolean(value.trim());
  return Boolean(value && typeof value === 'object' && Object.values(value).some((part) => typeof part === 'string' && part.trim()));
};
const rightsAreComplete = (rights) => {
  if (rights?.basis === 'original') return Boolean(String(rights.translator || '').trim());
  if (rights?.basis === 'public_domain') return Boolean(String(rights.sourceReference || '').trim() && String(rights.publicDomainBasis || '').trim());
  if (rights?.basis === 'licensed') return Boolean(String(rights.rightsHolder || '').trim() && String(rights.licenseName || '').trim() && (String(rights.licenseUrl || '').trim() || String(rights.permissionReference || '').trim()));
  return false;
};

export const isReviewedScripture = (item) =>
  isReviewedAndPublished(item) &&
  (item.sourceReferences || []).some((reference) => String(reference || '').trim()) &&
  (item.chapters || []).length > 0;

export const isReviewedBhajan = (item) =>
  isReviewedAndPublished(item) &&
  Boolean(String(item.title?.en || '').trim()) &&
  Boolean(String(item.deity || '').trim()) &&
  Boolean(String(item.bhajanType || '').trim()) &&
  Boolean(String(item.lyrics || '').trim()) &&
  (item.sourceReferences || []).some((reference) => String(reference || '').trim()) &&
  rightsAreComplete(item.lyricsRights) &&
  (!hasText(item.transliterationIAST) || rightsAreComplete(item.transliterationRights)) &&
  (!hasText(item.meaning) || rightsAreComplete(item.meaningRights)) &&
  (!String(item.audioUrl || '').trim() || rightsAreComplete(item.audioRights)) &&
  (!String(item.videoUrl || '').trim() || rightsAreComplete(item.videoRights)) &&
  (!String(item.coverImage || '').trim() || rightsAreComplete(item.coverImageRights)) &&
  (!String(item.pdfUrl || '').trim() || rightsAreComplete(item.pdfRights));

export const isReviewedShloka = (item) => {
  if (!isReviewedAndPublished(item) || !String(item.sanskritDevanagari || '').trim() ||
      !String(item.transliterationIAST || '').trim() || !String(item.translation?.en || '').trim() ||
      !(item.sourceReferences || []).some((reference) => String(reference || '').trim())) return false;
  if (hasText(item.translation) && !rightsAreComplete(item.translationRights)) return false;
  if (hasText(item.bhavartha) && !rightsAreComplete(item.bhavarthaRights)) return false;
  if (hasText(item.commentary) && !rightsAreComplete(item.commentaryRights)) return false;
  if ((item.wordByWordMeaning || []).some((entry) => hasText(entry.meaning) && !rightsAreComplete(entry.rights))) return false;
  if ((item.traditionalCommentaries || []).some((entry) => hasText(entry.text) && (!String(entry.sourceReference || '').trim() || !rightsAreComplete(entry.rights)))) return false;
  return true;
};
