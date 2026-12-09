const SUPPORTED_LANGUAGES = ['en', 'ne', 'hi', 'sa'];

const toPlainRecord = (value) => {
  if (typeof value?.toObject === 'function') {
    return value.toObject({ depopulate: true, getters: false, virtuals: false });
  }
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
};

const pick = (source, fields) => Object.fromEntries(
  fields.filter((field) => source[field] !== undefined).map((field) => [field, source[field]]),
);

const localizedText = (value) => {
  if (typeof value === 'string') return value;
  const source = toPlainRecord(value);
  return Object.fromEntries(SUPPORTED_LANGUAGES
    .filter((language) => typeof source[language] === 'string')
    .map((language) => [language, source[language]]));
};

const projectRightsAttribution = (value) => {
  if (!value) return undefined;
  const source = toPlainRecord(value);
  const fields = ['basis', 'translator', 'rightsHolder', 'licenseName'];
  return Object.fromEntries(fields.filter((field) => typeof source[field] === 'string')
    .map((field) => [field, source[field]]));
};

const projectLocalizedFields = (source, fields) => Object.fromEntries(
  fields.filter((field) => source[field] !== undefined)
    .map((field) => [field, localizedText(source[field])]),
);

const projectScriptureChapter = (value) => {
  const chapter = toPlainRecord(value);
  return {
    ...pick(chapter, ['number', 'versesCount']),
    ...projectLocalizedFields(chapter, ['title', 'summary']),
  };
};

export const projectPublicScripture = (value) => {
  const scripture = toPlainRecord(value);
  return {
    ...pick(scripture, [
      '_id', 'slug', 'tradition', 'classification', 'sageCompiler', 'contributor',
      'totalChapters', 'totalVerses', 'coverImage', 'isFeatured',
    ]),
    ...projectLocalizedFields(scripture, ['title', 'description']),
    ...(Array.isArray(scripture.chapters)
      ? { chapters: scripture.chapters.map(projectScriptureChapter) }
      : {}),
    ...(Array.isArray(scripture.sourceReferences)
      ? { sourceReferences: scripture.sourceReferences.filter((item) => typeof item === 'string') }
      : {}),
  };
};

const projectWordMeaning = (value) => {
  const entry = toPlainRecord(value);
  return {
    ...pick(entry, ['word', 'transliterationIAST']),
    ...projectLocalizedFields(entry, ['meaning']),
  };
};

const projectTraditionalCommentary = (value) => {
  const entry = toPlainRecord(value);
  return {
    ...pick(entry, ['tradition', 'commentator', 'workTitle', 'sourceReference']),
    ...projectLocalizedFields(entry, ['text']),
    ...(entry.rights !== undefined ? { rights: projectRightsAttribution(entry.rights) } : {}),
  };
};

export const projectPublicShloka = (value) => {
  const shloka = toPlainRecord(value);
  return {
    ...pick(shloka, [
      '_id', 'scriptureSlug', 'chapterNumber', 'verseNumber', 'contributor',
      'sanskritDevanagari', 'transliterationIAST', 'padachheda', 'chandas', 'audioUrl',
    ]),
    ...projectLocalizedFields(shloka, ['scriptureTitle', 'translation', 'bhavartha', 'commentary']),
    ...(Array.isArray(shloka.tags) ? { tags: shloka.tags.filter((item) => typeof item === 'string') } : {}),
    ...['sanskritRights', 'transliterationRights', 'padachhedaRights', 'translationRights', 'bhavarthaRights', 'commentaryRights', 'audioRights']
      .filter((field) => shloka[field] !== undefined)
      .map((field) => [field, projectRightsAttribution(shloka[field])])
      .reduce((result, [field, rights]) => ({ ...result, [field]: rights }), {}),
    ...(Array.isArray(shloka.wordByWordMeaning)
      ? { wordByWordMeaning: shloka.wordByWordMeaning.map(projectWordMeaning) }
      : {}),
    ...(Array.isArray(shloka.traditionalCommentaries)
      ? { traditionalCommentaries: shloka.traditionalCommentaries.map(projectTraditionalCommentary) }
      : {}),
    ...(Array.isArray(shloka.sourceReferences)
      ? { sourceReferences: shloka.sourceReferences.filter((item) => typeof item === 'string') }
      : {}),
  };
};

export const projectPublicMantra = (value) => {
  const mantra = toPlainRecord(value);
  return {
    ...pick(mantra, [
      '_id', 'slug', 'category', 'deity', 'contributor', 'rishi', 'chandas', 'tradition',
      'sanskritText', 'transliterationIAST', 'transliteration',
      'audioPronunciationUrl', 'audioRecitationUrl', 'recommendedCount',
      'initiationStatus',
    ]),
    ...projectLocalizedFields(mantra, ['title', 'meaning', 'viniyoga', 'nyasa', 'japaInstructions', 'initiationNote']),
    ...(Array.isArray(mantra.traditionalReferences)
      ? { traditionalReferences: mantra.traditionalReferences.filter((item) => typeof item === 'string') }
      : {}),
    ...(Array.isArray(mantra.relatedPractices)
      ? { relatedPractices: mantra.relatedPractices.filter((item) => typeof item === 'string') }
      : {}),
  };
};

const projectPujaSamagri = (value) => {
  const item = toPlainRecord(value);
  return {
    ...projectLocalizedFields(item, ['item']),
    ...pick(item, ['quantity', 'isOptional']),
  };
};

const projectPujaMantra = (value) => pick(toPlainRecord(value), [
  'title', 'sanskritText', 'transliterationIAST', 'reference',
]);

const projectPujaStep = (value) => {
  const step = toPlainRecord(value);
  return {
    ...pick(step, ['stepNumber', 'sanskritMantra']),
    ...projectLocalizedFields(step, ['title', 'instruction']),
  };
};

const projectPujaShloka = (value) => {
  const shloka = toPlainRecord(value);
  return {
    ...pick(shloka, ['title', 'sanskritDevanagari', 'transliterationIAST', 'reference']),
    ...projectLocalizedFields(shloka, ['meaning']),
  };
};

export const projectPublicPuja = (value) => {
  const puja = toPlainRecord(value);
  return {
    ...pick(puja, [
      '_id', 'slug', 'category', 'deity', 'contributor', 'occasion', 'durationMinutes',
      'difficultyLevel', 'pdfUrl', 'initiationStatus',
    ]),
    ...projectLocalizedFields(puja, [
      'title', 'overview', 'preparation', 'sankalpa', 'closingProcedures', 'vidhiNotes', 'initiationNote',
    ]),
    ...(Array.isArray(puja.samagriList) ? { samagriList: puja.samagriList.map(projectPujaSamagri) } : {}),
    ...(Array.isArray(puja.mantras) ? { mantras: puja.mantras.map(projectPujaMantra) } : {}),
    ...(Array.isArray(puja.steps) ? { steps: puja.steps.map(projectPujaStep) } : {}),
    ...(Array.isArray(puja.relevantShlokas) ? { relevantShlokas: puja.relevantShlokas.map(projectPujaShloka) } : {}),
    ...(Array.isArray(puja.scripturalReferences)
      ? { scripturalReferences: puja.scripturalReferences.filter((item) => typeof item === 'string') }
      : {}),
  };
};
