import { createHash, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { isMongoConnected } from '../config/db.js';
import { Shloka, Scripture } from '../models/index.js';
import { isLocalStoreEnabled, persistLocalStore } from '../utils/localStore.js';
import { memoryStore } from '../utils/seedData.js';
import { ApiError } from '../utils/ApiError.js';
import { createPendingRightsReview } from './rights-review.service.js';

const PACKAGE_ID = 'bhagavad-gita-sanskrit-wikisource-407843';
const PACKAGE_SCHEMA_VERSION = 'veda-dharma.scripture-import.v1';
const ATTRIBUTION = 'Sanskrit Wikisource contributors';
const WIKISOURCE_SITE = 'Sanskrit Wikisource';
const SOURCE_INDEX_URL = 'https://sa.wikisource.org/w/index.php?oldid=407843';
const LICENSE = Object.freeze({
  name: 'Creative Commons Attribution-ShareAlike 4.0 International',
  sourceLabel: 'Creative Commons Attribution-Share Alike 4.0',
  spdxId: 'CC-BY-SA-4.0',
  url: 'https://creativecommons.org/licenses/by-sa/4.0/',
  additionalConditionsNotice: 'Wikisource notes that other conditions may apply; item-level rights review is required before publication.',
});
const PACKAGE_PATH = fileURLToPath(new URL('../../../tools/scripture-import/bhagavad-gita-sanskrit/bhagavad-gita-sanskrit.draft.json', import.meta.url));
const DIGIT_MAP = '०१२३४५६७८९';
let importInProgress = false;

const timestampSchema = z.string().refine((value) => {
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) && (parsed.toISOString() === value || parsed.toISOString().replace('.000Z', 'Z') === value);
}, 'Expected an ISO-8601 UTC timestamp.');
const sourcePageUrlSchema = z.string().url().refine((value) => {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && parsed.hostname === 'sa.wikisource.org' && parsed.pathname === '/w/index.php' && /^[1-9]\d*$/.test(parsed.searchParams.get('oldid') || '');
  } catch {
    return false;
  }
}, 'Expected a pinned HTTPS Sanskrit Wikisource revision URL.');
const licenseSchema = z.object({
  name: z.literal(LICENSE.name),
  sourceLabel: z.literal(LICENSE.sourceLabel),
  spdxId: z.literal(LICENSE.spdxId),
  url: z.literal(LICENSE.url),
  additionalConditionsNotice: z.literal(LICENSE.additionalConditionsNotice),
}).strict();
const sourceReferenceBaseSchema = z.object({
  attribution: z.literal(ATTRIBUTION),
  site: z.literal(WIKISOURCE_SITE),
  sourceTitle: z.string().trim().min(1).max(500),
  sourceRevisionId: z.number().int().positive(),
  sourceRevisionTimestamp: timestampSchema,
  sourceUrl: sourcePageUrlSchema,
  indexTitle: z.literal('भगवद्गीता'),
  indexRevisionId: z.literal(407843),
  indexUrl: z.literal(SOURCE_INDEX_URL),
}).strict();
const chapterSourceReferenceSchema = z.object({
  attribution: z.literal(ATTRIBUTION),
  site: z.literal(WIKISOURCE_SITE),
  indexLinkedTitle: z.string().trim().min(1).max(500),
  sourceTitle: z.string().trim().min(1).max(500),
  sourceRevisionId: z.number().int().positive(),
  sourceRevisionTimestamp: timestampSchema,
  sourceUrl: sourcePageUrlSchema,
  indexTitle: z.literal('भगवद्गीता'),
  indexRevisionId: z.literal(407843),
  indexUrl: z.literal(SOURCE_INDEX_URL),
}).strict();
const packageItemStateSchema = z.object({
  status: z.literal('draft'),
  published: z.literal(false),
  publiclyVisible: z.literal(false),
  reviewStatus: z.literal('requires_master_admin_review'),
}).strict();
const verseSchema = z.object({
  sourceOrder: z.number().int().positive(),
  chapterNumber: z.number().int().min(1).max(18),
  verseNumber: z.number().int().positive(),
  sourceNumbering: z.string().min(1).max(100),
  textDevanagari: z.string().min(1).max(12000).refine((value) => /[\u0900-\u097f]/u.test(value) && !/[A-Za-z]/u.test(value), 'Expected source Sanskrit text in Devanagari only.'),
  attribution: z.literal(ATTRIBUTION),
  sourceReference: sourceReferenceBaseSchema,
  license: licenseSchema,
  ...packageItemStateSchema.shape,
}).strict();
const chapterSchema = z.object({
  chapterNumber: z.number().int().min(1).max(18),
  titleDevanagari: z.string().trim().min(1).max(500),
  verseCount: z.number().int().positive(),
  attribution: z.literal(ATTRIBUTION),
  sourceReference: chapterSourceReferenceSchema,
  license: licenseSchema,
  ...packageItemStateSchema.shape,
  verses: z.array(verseSchema).min(1).max(150),
}).strict();
const scripturePackageSchema = z.object({
  schemaVersion: z.literal(PACKAGE_SCHEMA_VERSION),
  corpus: z.object({
    id: z.literal(PACKAGE_ID),
    titleDevanagari: z.literal('भगवद्गीता'),
    language: z.literal('Sanskrit'),
    script: z.literal('Devanagari'),
    contentScope: z.literal('Original Sanskrit verse text only'),
    chapterCount: z.literal(18),
    verseCount: z.literal(700),
    status: z.literal('draft'),
    published: z.literal(false),
    publiclyVisible: z.literal(false),
    reviewStatus: z.literal('requires_master_admin_review'),
    transliteration: z.object({
      included: z.literal(false),
      method: z.null(),
      reason: z.string().min(1).max(1000),
    }).strict(),
  }).strict(),
  attribution: z.literal(ATTRIBUTION),
  license: licenseSchema,
  sourceIndex: z.object({
    title: z.literal('भगवद्गीता'),
    revisionId: z.literal(407843),
    revisionTimestamp: timestampSchema,
    url: z.literal(SOURCE_INDEX_URL),
  }).strict(),
  snapshotTimestamp: timestampSchema,
  chapters: z.array(chapterSchema).length(18),
}).strict();

const isSameRevisionUrl = (url, revisionId) => {
  try {
    return new URL(url).searchParams.get('oldid') === String(revisionId);
  } catch {
    return false;
  }
};

const toAsciiDigits = (value) => [...value].map((character) => {
  const index = DIGIT_MAP.indexOf(character);
  return index < 0 ? character : String(index);
}).join('');

const validatePackageRelations = (pkg) => {
  if (pkg.corpus.chapterCount !== pkg.chapters.length) throw new Error('Chapter count does not match the package manifest.');
  let totalVerses = 0;
  for (const [chapterIndex, chapter] of pkg.chapters.entries()) {
    const expectedChapterNumber = chapterIndex + 1;
    if (chapter.chapterNumber !== expectedChapterNumber || chapter.verseCount !== chapter.verses.length) {
      throw new Error(`Chapter ${expectedChapterNumber} has inconsistent numbering or verse count.`);
    }
    if (!isSameRevisionUrl(chapter.sourceReference.sourceUrl, chapter.sourceReference.sourceRevisionId)) {
      throw new Error(`Chapter ${expectedChapterNumber} source URL does not match its revision ID.`);
    }
    if (chapter.sourceReference.indexRevisionId !== pkg.sourceIndex.revisionId || chapter.sourceReference.indexUrl !== pkg.sourceIndex.url) {
      throw new Error(`Chapter ${expectedChapterNumber} does not match the pinned index revision.`);
    }
    const seenVerseNumbers = new Set();
    for (const [verseIndex, verse] of chapter.verses.entries()) {
      if (verse.chapterNumber !== chapter.chapterNumber || verse.sourceOrder !== verseIndex + 1 || seenVerseNumbers.has(verse.verseNumber)) {
        throw new Error(`Chapter ${expectedChapterNumber} has duplicate or inconsistent verse numbering.`);
      }
      seenVerseNumbers.add(verse.verseNumber);
      const marker = toAsciiDigits(verse.sourceNumbering).match(/^॥\s*(\d+)\s*-\s*(\d+)\s*॥$/u);
      if (!marker || Number(marker[1]) !== verse.chapterNumber || Number(marker[2]) !== verse.verseNumber) {
        throw new Error(`Chapter ${expectedChapterNumber}, verse ${verse.verseNumber} does not match its printed source numbering.`);
      }
      const source = verse.sourceReference;
      if (source.sourceRevisionId !== chapter.sourceReference.sourceRevisionId ||
          source.sourceRevisionTimestamp !== chapter.sourceReference.sourceRevisionTimestamp ||
          source.sourceTitle !== chapter.sourceReference.sourceTitle ||
          source.indexRevisionId !== pkg.sourceIndex.revisionId || source.indexUrl !== pkg.sourceIndex.url ||
          !isSameRevisionUrl(source.sourceUrl, source.sourceRevisionId)) {
        throw new Error(`Chapter ${expectedChapterNumber}, verse ${verse.verseNumber} has inconsistent source revision metadata.`);
      }
      totalVerses += 1;
    }
  }
  if (totalVerses !== pkg.corpus.verseCount) throw new Error('Verse count does not match the package manifest.');
}

const readAndValidatePackage = async () => {
  let raw;
  try {
    raw = await readFile(PACKAGE_PATH, 'utf8');
  } catch {
    throw new ApiError(503, 'The fixed Sanskrit draft package is unavailable on this installation.');
  }
  if (Buffer.byteLength(raw, 'utf8') > 5 * 1024 * 1024) throw new ApiError(413, 'The bundled Scripture package exceeds its permitted size.');
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new ApiError(500, 'The bundled Sanskrit draft package is not valid JSON.');
  }
  const result = scripturePackageSchema.safeParse(parsed);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new ApiError(500, `The bundled Sanskrit draft package failed integrity validation at ${issue.path.join('.') || 'root'}.`);
  }
  try {
    validatePackageRelations(result.data);
  } catch (error) {
    throw new ApiError(500, `The bundled Sanskrit draft package failed integrity validation: ${error.message}`);
  }
  return {
    package: result.data,
    packageSha256: createHash('sha256').update(raw, 'utf8').digest('hex'),
  };
};

const makeItemSourceProvenance = (item, chapter, pkg, packageSha256, sourceOrder = null, sourceNumbering = '') => {
  const reference = item.sourceReference;
  return {
    importerId: pkg.corpus.id,
    packageSha256,
    snapshotTimestamp: pkg.snapshotTimestamp,
    attribution: item.attribution,
    site: reference.site,
    indexLinkedTitle: reference.indexLinkedTitle || chapter.sourceReference.indexLinkedTitle,
    sourceTitle: reference.sourceTitle,
    sourceRevisionId: reference.sourceRevisionId,
    sourceRevisionTimestamp: reference.sourceRevisionTimestamp,
    sourceUrl: reference.sourceUrl,
    indexTitle: reference.indexTitle,
    indexRevisionId: reference.indexRevisionId,
    indexRevisionTimestamp: pkg.sourceIndex.revisionTimestamp,
    indexUrl: reference.indexUrl,
    licenseName: item.license.name,
    licenseSourceLabel: item.license.sourceLabel,
    licenseSpdxId: item.license.spdxId,
    licenseUrl: item.license.url,
    licenseAdditionalConditionsNotice: item.license.additionalConditionsNotice,
    sourceOrder,
    sourceNumbering,
    packageItemStatus: item.status,
    packageItemPublished: item.published,
    packageItemPubliclyVisible: item.publiclyVisible,
    packageReviewStatus: item.reviewStatus,
  };
};

const makeScriptureImportProvenance = (pkg, packageSha256, importedAt) => ({
  importerId: pkg.corpus.id,
  packageSchemaVersion: pkg.schemaVersion,
  packageSha256,
  snapshotTimestamp: pkg.snapshotTimestamp,
  importedAt,
  attribution: pkg.attribution,
  sourceIndex: pkg.sourceIndex,
  license: pkg.license,
  packageStatus: pkg.corpus.status,
  packagePublished: pkg.corpus.published,
  packagePubliclyVisible: pkg.corpus.publiclyVisible,
  packageReviewStatus: pkg.corpus.reviewStatus,
});

const buildRecords = (pkg, packageSha256, importedAt, actorId) => {
  const scripture = {
    slug: 'bhagavad-gita',
    title: { en: 'Bhagavad Gita', sa: pkg.corpus.titleDevanagari },
    tradition: 'Smriti',
    classification: 'BhagavadGita',
    description: {
      en: 'Sanskrit-only draft source text. IAST, word meanings, translations, Bhavartha, and commentary are not included. Item-level rights review is pending.',
    },
    sageCompiler: '',
    totalChapters: pkg.corpus.chapterCount,
    totalVerses: pkg.corpus.verseCount,
    chapters: pkg.chapters.map((chapter) => ({
      number: chapter.chapterNumber,
      title: { en: `Chapter ${chapter.chapterNumber}`, sa: chapter.titleDevanagari },
      summary: {},
      versesCount: chapter.verseCount,
      sourceProvenance: makeItemSourceProvenance(chapter, chapter, pkg, packageSha256),
    })),
    sourceReferences: [...new Set([pkg.sourceIndex.url, ...pkg.chapters.map((chapter) => chapter.sourceReference.sourceUrl)])],
    importProvenance: makeScriptureImportProvenance(pkg, packageSha256, importedAt),
    isFeatured: false,
    status: 'draft',
    accessPolicy: { anyOf: ['public'] },
    rightsReview: createPendingRightsReview({ actorId, at: importedAt, note: 'Imported draft; no human rights review or approval was inferred.' }),
    reviewedBy: null,
    publishedAt: null,
  };

  const shlokas = pkg.chapters.flatMap((chapter) => chapter.verses.map((verse) => ({
    scriptureSlug: scripture.slug,
    chapterNumber: verse.chapterNumber,
    verseNumber: verse.verseNumber,
    sanskritDevanagari: verse.textDevanagari,
    sanskritRights: { basis: 'unknown', sourceReference: verse.sourceReference.sourceUrl },
    transliterationIAST: '',
    transliterationRights: { basis: 'unknown' },
    padachheda: '',
    padachhedaRights: { basis: 'unknown' },
    wordByWordMeaning: [],
    translation: {},
    translationRights: { basis: 'unknown' },
    bhavartha: {},
    bhavarthaRights: { basis: 'unknown' },
    commentary: {},
    commentaryRights: { basis: 'unknown' },
    traditionalCommentaries: [],
    sourceReferences: [verse.sourceReference.sourceUrl, verse.sourceReference.indexUrl],
    sourceOrder: verse.sourceOrder,
    sourceNumbering: verse.sourceNumbering,
    sourceProvenance: makeItemSourceProvenance(verse, chapter, pkg, packageSha256, verse.sourceOrder, verse.sourceNumbering),
    relatedVerses: [],
    chandas: '',
    audioUrl: '',
    audioRights: { basis: 'unknown' },
    tags: [],
    isFeaturedDaily: false,
    status: 'draft',
    accessPolicy: { anyOf: ['public'] },
    rightsReview: createPendingRightsReview({ actorId, at: importedAt, note: 'Imported verse draft; no human rights review or approval was inferred.' }),
    reviewedBy: null,
    publishedAt: null,
  })));
  return { scripture, shlokas };
};

const sourceProvenanceMatches = (actual, expected) => Boolean(actual) && Object.entries(expected).every(([key, value]) => actual[key] === value);
const importMarkerMatches = (actual, expected) => Boolean(actual) &&
  actual.importerId === expected.importerId &&
  actual.packageSchemaVersion === expected.packageSchemaVersion &&
  actual.packageSha256 === expected.packageSha256 &&
  actual.snapshotTimestamp === expected.snapshotTimestamp &&
  actual.attribution === expected.attribution &&
  actual.packageStatus === 'draft' && actual.packagePublished === false &&
  actual.packagePubliclyVisible === false && actual.packageReviewStatus === 'requires_master_admin_review' &&
  actual.sourceIndex?.revisionId === expected.sourceIndex.revisionId &&
  actual.sourceIndex?.url === expected.sourceIndex.url &&
  actual.license?.spdxId === expected.license.spdxId && actual.license?.url === expected.license.url &&
  actual.license?.additionalConditionsNotice === expected.license.additionalConditionsNotice;

const validateExistingScripture = (actual, expected) => {
  if (!actual) return;
  if (actual.slug !== expected.slug || !importMarkerMatches(actual.importProvenance, expected.importProvenance)) {
    throw new ApiError(409, 'A Scripture already uses the Bhagavad Gita import slug. Existing records were not changed.');
  }
  if (!Array.isArray(actual.chapters) || actual.chapters.length !== expected.chapters.length) {
    throw new ApiError(409, 'The existing imported Scripture hierarchy differs from the package. Existing records were not changed.');
  }
  for (const expectedChapter of expected.chapters) {
    const actualChapter = actual.chapters.find((chapter) => Number(chapter.number) === expectedChapter.number);
    if (!actualChapter || actualChapter.title?.sa !== expectedChapter.title.sa ||
        !sourceProvenanceMatches(actualChapter.sourceProvenance, expectedChapter.sourceProvenance)) {
      throw new ApiError(409, `The existing imported chapter ${expectedChapter.number} has changed source metadata. Existing records were not changed.`);
    }
  }
};

const isExpectedImportedVerse = (actual, expected) =>
  actual.status === 'draft' &&
  actual.sanskritDevanagari === expected.sanskritDevanagari &&
  Number(actual.sourceOrder) === expected.sourceOrder &&
  actual.sourceNumbering === expected.sourceNumbering &&
  sourceProvenanceMatches(actual.sourceProvenance, expected.sourceProvenance);

const getLocalScripture = (slug) => memoryStore.scriptures.find((item) => item.slug === slug) || null;
const getLocalShlokas = (slug) => memoryStore.shlokas.filter((item) => item.scriptureSlug === slug);
const getVerseKey = (item) => `${item.scriptureSlug}:${Number(item.chapterNumber)}:${Number(item.verseNumber)}`;
const newLocalId = (prefix) => `${prefix}_${randomUUID()}`;

const persistLocalImport = (scripture, newScripture, newShlokas) => {
  if (!isLocalStoreEnabled()) throw new ApiError(503, 'Persistent local storage is not initialized; no Scripture records were imported.');
  const priorScriptures = memoryStore.scriptures;
  const priorShlokas = memoryStore.shlokas;
  const now = new Date().toISOString();
  const scriptureToSave = newScripture ? { _id: newLocalId('scripture_import'), ...scripture, createdAt: now, updatedAt: now } : null;
  const shlokasToSave = newShlokas.map((shloka) => ({
    _id: newLocalId('shloka_import'),
    ...shloka,
    scripture: scriptureToSave?._id || scripture._id,
    createdAt: now,
    updatedAt: now,
  }));
  try {
    if (scriptureToSave) memoryStore.scriptures = [...priorScriptures, scriptureToSave];
    if (shlokasToSave.length) memoryStore.shlokas = [...priorShlokas, ...shlokasToSave];
    if (!persistLocalStore()) throw new Error('Local persistence is unavailable.');
  } catch (error) {
    memoryStore.scriptures = priorScriptures;
    memoryStore.shlokas = priorShlokas;
    throw new ApiError(503, `The draft import could not be persisted; no in-memory changes were retained. ${error.message}`);
  }
  return {
    scripture: scriptureToSave || getLocalScripture(scripture.slug),
    versesCreated: shlokasToSave.length,
  };
};

const importIntoLocalStore = (pkg, packageSha256, records) => {
  const existingScripture = getLocalScripture(records.scripture.slug);
  const existingShlokas = getLocalShlokas(records.scripture.slug);
  if (!existingScripture && existingShlokas.length) {
    throw new ApiError(409, 'Orphaned verse records already use the Bhagavad Gita import slug. Existing records were not changed.');
  }
  validateExistingScripture(existingScripture, records.scripture);

  const expectedByKey = new Map(records.shlokas.map((item) => [getVerseKey(item), item]));
  const existingByKey = new Map(existingShlokas.map((item) => [getVerseKey(item), item]));
  if (existingShlokas.length !== existingByKey.size || existingShlokas.some((item) => !expectedByKey.has(getVerseKey(item)))) {
    throw new ApiError(409, 'Extra or duplicate verse records already use the Bhagavad Gita import slug. Existing records were not changed.');
  }
  const missingShlokas = [];
  for (const [key, expected] of expectedByKey) {
    const actual = existingByKey.get(key);
    if (!actual) {
      missingShlokas.push(expected);
      continue;
    }
    if (!isExpectedImportedVerse(actual, expected)) {
      throw new ApiError(409, `Verse ${key} already exists or has changed source content. Existing records were not changed.`);
    }
  }
  if (!existingScripture && existingShlokas.length) {
    throw new ApiError(409, 'Existing verse records conflict with the import package. No records were changed.');
  }
  if (existingScripture && missingShlokas.length && (existingScripture.status !== 'draft' || existingScripture.reviewedBy || existingScripture.publishedAt)) {
    throw new ApiError(409, 'The imported Scripture is no longer an unpublished draft; missing verses were not added.');
  }
  if (existingScripture && missingShlokas.length === 0) {
    return { result: 'already_imported', scripturesCreated: 0, chaptersInScripture: 18, versesCreated: 0, versesAlreadyPresent: records.shlokas.length, packageSha256, status: existingScripture.status, publiclyVisible: existingScripture.status === 'published' && Boolean(existingScripture.reviewedBy && existingScripture.publishedAt) };
  }
  const persisted = persistLocalImport(records.scripture, !existingScripture, missingShlokas);
  return {
    result: existingScripture ? 'resumed' : 'imported',
    scripturesCreated: existingScripture ? 0 : 1,
    chaptersInScripture: 18,
    versesCreated: persisted.versesCreated,
    versesAlreadyPresent: records.shlokas.length - missingShlokas.length,
    packageSha256,
    status: persisted.scripture?.status || 'draft',
    publiclyVisible: persisted.scripture?.status === 'published' && Boolean(persisted.scripture?.reviewedBy && persisted.scripture?.publishedAt),
  };
};

const importIntoMongo = async (records, packageSha256) => {
  const existingScripture = await Scripture.findOne({ slug: records.scripture.slug }).lean();
  const existingShlokas = await Shloka.find({ scriptureSlug: records.scripture.slug }).lean();
  if (!existingScripture && existingShlokas.length) {
    throw new ApiError(409, 'Orphaned verse records already use the Bhagavad Gita import slug. Existing records were not changed.');
  }
  validateExistingScripture(existingScripture, records.scripture);

  const expectedByKey = new Map(records.shlokas.map((item) => [getVerseKey(item), item]));
  const existingByKey = new Map(existingShlokas.map((item) => [getVerseKey(item), item]));
  if (existingShlokas.length !== existingByKey.size || existingShlokas.some((item) => !expectedByKey.has(getVerseKey(item)))) {
    throw new ApiError(409, 'Extra or duplicate verse records already use the Bhagavad Gita import slug. Existing records were not changed.');
  }
  const missingShlokas = [];
  for (const [key, expected] of expectedByKey) {
    const actual = existingByKey.get(key);
    if (!actual) {
      missingShlokas.push(expected);
      continue;
    }
    if (!isExpectedImportedVerse(actual, expected)) {
      throw new ApiError(409, `Verse ${key} already exists or has changed source content. Existing records were not changed.`);
    }
  }
  if (existingScripture && missingShlokas.length && (existingScripture.status !== 'draft' || existingScripture.reviewedBy || existingScripture.publishedAt)) {
    throw new ApiError(409, 'The imported Scripture is no longer an unpublished draft; missing verses were not added.');
  }
  if (existingScripture && missingShlokas.length === 0) {
    return { result: 'already_imported', scripturesCreated: 0, chaptersInScripture: 18, versesCreated: 0, versesAlreadyPresent: records.shlokas.length, packageSha256, status: existingScripture.status, publiclyVisible: existingScripture.status === 'published' && Boolean(existingScripture.reviewedBy && existingScripture.publishedAt) };
  }

  try {
    const scripture = existingScripture || await Scripture.create(records.scripture);
    const versesToInsert = missingShlokas.map((shloka) => ({ ...shloka, scripture: scripture._id }));
    if (versesToInsert.length) await Shloka.insertMany(versesToInsert, { ordered: true });
    return {
      result: existingScripture ? 'resumed' : 'imported',
      scripturesCreated: existingScripture ? 0 : 1,
      chaptersInScripture: 18,
      versesCreated: versesToInsert.length,
      versesAlreadyPresent: records.shlokas.length - missingShlokas.length,
      packageSha256,
      status: scripture.status,
      publiclyVisible: scripture.status === 'published' && Boolean(scripture.reviewedBy && scripture.publishedAt),
    };
  } catch (error) {
    if (error?.code === 11000) throw new ApiError(409, 'A conflicting record appeared during import. No existing record was overwritten; retry after reviewing the import state.');
    throw error;
  }
};

export const importBhagavadGitaSanskritDraft = async (actorId = 'system:scripture-importer') => {
  if (importInProgress) throw new ApiError(409, 'This Scripture package import is already running.');
  importInProgress = true;
  try {
    const { package: pkg, packageSha256 } = await readAndValidatePackage();
    const importedAt = new Date();
    const records = buildRecords(pkg, packageSha256, importedAt, actorId);
    const result = isMongoConnected()
      ? await importIntoMongo(records, packageSha256)
      : importIntoLocalStore(pkg, packageSha256, records);
    return {
      ...result,
      scriptureSlug: records.scripture.slug,
      packageId: pkg.corpus.id,
      attribution: pkg.attribution,
      license: pkg.license.spdxId,
      licenseReviewNotice: pkg.license.additionalConditionsNotice,
      reviewStatus: pkg.corpus.reviewStatus,
      status: result.status || 'draft',
      publiclyVisible: result.publiclyVisible ?? false,
    };
  } finally {
    importInProgress = false;
  }
};
