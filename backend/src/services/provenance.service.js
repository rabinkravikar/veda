const hasText = (value) => {
  if (typeof value === 'string') return Boolean(value.trim());
  return Boolean(value && typeof value === 'object' && Object.values(value).some((part) => typeof part === 'string' && part.trim()));
};

export const rightsAreComplete = (rights) => {
  if (rights?.basis === 'original') return Boolean(String(rights.translator || '').trim());
  if (rights?.basis === 'public_domain') return Boolean(String(rights.sourceReference || '').trim() && String(rights.publicDomainBasis || '').trim());
  if (rights?.basis === 'licensed') return Boolean(String(rights.rightsHolder || '').trim() && String(rights.licenseName || '').trim() && (String(rights.licenseUrl || '').trim() || String(rights.permissionReference || '').trim()));
  return false;
};

const appendAssetGap = (gaps, url, rights, label) => {
  if (String(url || '').trim() && !rightsAreComplete(rights)) gaps.push(`complete rights for ${label}`);
};

export const articlePublicationGaps = (article) => {
  const gaps = [];
  if (!(article.sourceReferences || []).some((source) => String(source || '').trim())) gaps.push('source reference(s)');
  if (!rightsAreComplete(article.contentRights)) gaps.push('complete content rights and creator attribution');
  appendAssetGap(gaps, article.coverImage, article.coverImageRights, 'the cover image');
  const media = article.knowledgeDetails?.media || {};
  appendAssetGap(gaps, media.imageUrl, media.imageRights, 'the embedded image');
  appendAssetGap(gaps, media.videoUrl, media.videoRights, 'the embedded video');
  appendAssetGap(gaps, media.audioUrl, media.audioRights, 'the embedded audio');
  appendAssetGap(gaps, media.pdfUrl, media.pdfRights, 'the embedded PDF');
  for (const [index, lesson] of (article.knowledgeDetails?.course?.lessons || []).entries()) {
    appendAssetGap(gaps, lesson.videoUrl, lesson.videoRights, `course lesson ${index + 1} video`);
    appendAssetGap(gaps, lesson.audioUrl, lesson.audioRights, `course lesson ${index + 1} audio`);
  }
  return [...new Set(gaps)];
};

export const mantraPublicationGaps = (item) => {
  const gaps = [];
  if (!(item.traditionalReferences || []).some((source) => String(source || '').trim())) gaps.push('traditional source reference(s)');
  if (hasText(item.sanskritText) && !rightsAreComplete(item.sanskritRights)) gaps.push('complete Sanskrit text rights');
  if (hasText(item.transliterationIAST || item.transliteration) && !rightsAreComplete(item.transliterationRights)) gaps.push('complete transliteration rights');
  if (hasText(item.meaning) && !rightsAreComplete(item.meaningRights)) gaps.push('complete meaning/translation rights');
  if (hasText(item.viniyoga) && !rightsAreComplete(item.viniyogaRights)) gaps.push('complete Viniyoga text rights');
  if (hasText(item.nyasa) && !rightsAreComplete(item.nyasaRights)) gaps.push('complete Nyasa text rights');
  if (hasText(item.japaInstructions) && !rightsAreComplete(item.japaInstructionsRights)) gaps.push('complete Japa-instruction rights');
  if (hasText(item.initiationNote) && !rightsAreComplete(item.initiationNoteRights)) gaps.push('complete initiation-note rights');
  appendAssetGap(gaps, item.audioPronunciationUrl, item.audioPronunciationRights, 'Mantra pronunciation audio');
  appendAssetGap(gaps, item.audioRecitationUrl, item.audioRecitationRights, 'Mantra recitation audio');
  return [...new Set(gaps)];
};

export const pujaPublicationGaps = (item) => {
  const gaps = [];
  if (!(item.scripturalReferences || []).some((source) => String(source || '').trim())) gaps.push('scriptural source reference(s)');
  if (!rightsAreComplete(item.procedureRights)) gaps.push('complete procedure text rights and creator attribution');
  if ((item.mantras || []).some((entry) => hasText(entry.sanskritText) && !rightsAreComplete(entry.rights))) gaps.push('complete rights for each embedded mantra');
  if ((item.steps || []).some((entry) => hasText(entry.sanskritMantra) && !rightsAreComplete(entry.mantraRights))) gaps.push('complete rights for each step mantra');
  if ((item.relevantShlokas || []).some((entry) => (hasText(entry.sanskritDevanagari) || hasText(entry.transliterationIAST) || hasText(entry.meaning)) && !rightsAreComplete(entry.rights))) gaps.push('complete rights for each embedded Shloka');
  appendAssetGap(gaps, item.pdfUrl, item.pdfRights, 'the linked Puja PDF');
  return [...new Set(gaps)];
};

export const bhajanPublicationGaps = (item) => {
  const gaps = [];
  if (!(item.sourceReferences || []).some((source) => String(source || '').trim())) gaps.push('source reference(s)');
  if (!hasText(item.lyrics)) gaps.push('lyrics');
  if (hasText(item.subtitle) && !rightsAreComplete(item.subtitleRights)) gaps.push('complete subtitle rights');
  if (hasText(item.description) && !rightsAreComplete(item.descriptionRights)) gaps.push('complete description rights');
  if (!rightsAreComplete(item.lyricsRights)) gaps.push('complete lyrics rights and attribution');
  if (hasText(item.transliterationIAST) && !rightsAreComplete(item.transliterationRights)) gaps.push('complete transliteration rights');
  if (hasText(item.meaning) && !rightsAreComplete(item.meaningRights)) gaps.push('complete meaning/translation rights');
  appendAssetGap(gaps, item.audioUrl, item.audioRights, 'Bhajan audio');
  appendAssetGap(gaps, item.videoUrl, item.videoRights, 'Bhajan video');
  appendAssetGap(gaps, item.coverImage, item.coverImageRights, 'the cover image');
  appendAssetGap(gaps, item.pdfUrl, item.pdfRights, 'the linked Bhajan PDF');
  return [...new Set(gaps)];
};

export const shlokaPublicationGaps = (item) => {
  const gaps = [];
  if (!item.sourceReferences?.some((reference) => String(reference || '').trim())) gaps.push('verse source reference(s)');
  if (hasText(item.sanskritDevanagari) && !rightsAreComplete(item.sanskritRights)) gaps.push('complete Sanskrit source-text rights');
  if (hasText(item.transliterationIAST) && !rightsAreComplete(item.transliterationRights)) gaps.push('complete transliteration rights');
  if (hasText(item.padachheda) && !rightsAreComplete(item.padachhedaRights)) gaps.push('complete padachheda rights');
  if (hasText(item.translation) && !rightsAreComplete(item.translationRights)) gaps.push('complete translation rights/attribution');
  if (hasText(item.bhavartha) && !rightsAreComplete(item.bhavarthaRights)) gaps.push('complete Bhavartha rights/attribution');
  if (hasText(item.commentary) && !rightsAreComplete(item.commentaryRights)) gaps.push('complete commentary rights/attribution');
  if ((item.wordByWordMeaning || []).some((entry) => (hasText(entry.word) || hasText(entry.transliterationIAST) || hasText(entry.meaning)) && !rightsAreComplete(entry.rights))) gaps.push('complete word-meaning and source-token rights/attribution');
  if ((item.traditionalCommentaries || []).some((entry) => (hasText(entry.text) || hasText(entry.workTitle)) && (!String(entry.sourceReference || '').trim() || !rightsAreComplete(entry.rights)))) gaps.push('traditional commentary source and complete rights/attribution');
  appendAssetGap(gaps, item.audioUrl, item.audioRights, 'Shloka audio');
  return [...new Set(gaps)];
};
