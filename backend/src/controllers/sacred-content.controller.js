import { randomUUID } from 'node:crypto';
import { isMongoConnected } from '../config/db.js';
import { Bhajan, Mantra, PujaProcedure, Scripture, Shloka } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { memoryStore } from '../utils/seedData.js';
import { persistLocalStore } from '../utils/localStore.js';
import { filterAccessibleContent } from '../services/access.service.js';
import { ensureContentRevisionBaseline, recordContentRevision } from '../services/content-revision.service.js';
import { projectPublicMantra, projectPublicPuja } from '../services/public-sacred-content-projection.service.js';
import { isReviewedAndPublished, isReviewedScripture } from '../services/publication.service.js';
import { bhajanPublicationGaps, mantraPublicationGaps, pujaPublicationGaps, shlokaPublicationGaps } from '../services/provenance.service.js';
import {
  createPendingRightsReview,
  makeRightsReviewEvent,
  materialContentFingerprint,
  resetRightsReview,
  rightsReviewIsCurrent,
} from '../services/rights-review.service.js';
import { buildAdminSacredMongoFilter, parseAdminSacredListQuery, readLocalAdminSacredPage, readMongoAdminSacredPage } from '../services/admin-sacred-list.service.js';
import { buildBhajanCategoryOptions, sacredCategoryChoices, buildTaxonomyPath, contentPathFromTaxonomy, getActiveSacredTaxonomyTopic, isAstrologyTaxonomyPath, listContentTaxonomyNodes, localizedTaxonomyPath, taxonomyId } from '../services/content-taxonomy.service.js';

const configs = {
  mantra: { Model: Mantra, collection: 'mantras', label: 'Mantra' },
  bhajan: { Model: Bhajan, collection: 'bhajans', label: 'Bhajan' },
  puja: { Model: PujaProcedure, collection: 'pujas', label: 'Puja procedure' },
  scripture: { Model: Scripture, collection: 'scriptures', label: 'Scripture' },
  shloka: { Model: Shloka, collection: 'shlokas', label: 'Shloka' },
};
const configFor = (kind) => configs[kind];
const validObjectId = (value) => /^[0-9a-fA-F]{24}$/.test(String(value));
const newRecordId = (kind) => `${kind}_${randomUUID()}`;
const sacredCategoryWorkspace = { mantra: 'mantras', puja: 'puja-procedures' };
const assertSacredCategory = async (kind, value, currentValue = '') => {
  if (!['mantra', 'puja'].includes(kind) || !Object.hasOwn({ mantra: 1, puja: 1 }, kind)) return;
  const category = String(value || '').trim();
  if (category === String(currentValue || '').trim() && category) return;
  const nodes = await listContentTaxonomyNodes();
  const allowed = sacredCategoryChoices(nodes, sacredCategoryWorkspace[kind]).map((item) => item.value.toLocaleLowerCase());
  if (!allowed.includes(category.toLocaleLowerCase())) throw new ApiError(400, `Choose an active ${kind === 'mantra' ? 'Mantra' : 'Puja'} category or retain an existing category.`);
};

const resolveSacredTaxonomyFields = async (body, currentItem = null) => {
  if (!Object.hasOwn(body, 'taxonomyTopicId')) return {};
  const topicId = String(body.taxonomyTopicId || '').trim();
  if (!topicId) return { taxonomyTopicId: '', contentPath: undefined };
  const taxonomy = await getActiveSacredTaxonomyTopic(topicId, currentItem);
  if (taxonomy) return { taxonomyTopicId: topicId, contentPath: taxonomy.contentPath };
  if (currentItem && topicId === String(currentItem.taxonomyTopicId || '')) {
    return { taxonomyTopicId: topicId, contentPath: currentItem.contentPath?.toObject?.() || currentItem.contentPath };
  }
  throw new ApiError(400, 'Choose an active topic with a complete section-to-topic hierarchy.');
};

const findOne = async (kind, id) => {
  const { Model, collection, label } = configFor(kind);
  if (isMongoConnected()) {
    if (!validObjectId(id)) throw new ApiError(400, `Invalid ${label.toLowerCase()} id.`);
    return Model.findById(id);
  }
  return memoryStore[collection].find((item) => String(item._id) === String(id)) || null;
};

const listAdminRecords = async (kind, requestQuery) => {
  const { Model, collection } = configFor(kind);
  const query = parseAdminSacredListQuery(requestQuery);
  if (isMongoConnected()) {
    const filter = buildAdminSacredMongoFilter(query);
    return readMongoAdminSacredPage({ Model, filter, query });
  }
  return readLocalAdminSacredPage({ records: memoryStore[collection], query });
};

export const getAdminSacredTaxonomyTopics = asyncHandler(async (req, res) => {
  const nodes = await listContentTaxonomyNodes();
  const topics = nodes.filter((node) => node.level === 'topic' && node.isActive !== false).flatMap((node) => {
    const path = buildTaxonomyPath(taxonomyId(node), nodes, { requireActive: true });
    if (!path || isAstrologyTaxonomyPath(path)) return [];
    return [{
      _id: taxonomyId(node),
      label: path.map((part) => String(part.name?.en || '')).filter(Boolean).join(' › '),
      contentPath: contentPathFromTaxonomy(path),
      taxonomyPath: localizedTaxonomyPath(path),
    }];
  });
  return res.json(new ApiResponse(200, topics, 'Active sacred-content taxonomy topics loaded.'));
});

export const getAdminSacredCategoryOptions = asyncHandler(async (req, res) => {
  const workspaceId = String(req.params.workspaceId || '');
  if (!['mantras', 'puja-procedures'].includes(workspaceId)) throw new ApiError(404, 'Unknown sacred category workspace.');
  const nodes = await listContentTaxonomyNodes();
  return res.json(new ApiResponse(200, sacredCategoryChoices(nodes, workspaceId), 'Sacred categories loaded.'));
});
export const getAdminBhajanCategories = asyncHandler(async (_req, res) => {
  const nodes = await listContentTaxonomyNodes();
  const defaults = ['Nepali Bhajan', 'Hindi Bhajan', 'Other Bhajan']
    .map((value) => ({ value, label: value, source: 'standard' }));
  const seen = new Set(defaults.map((option) => option.value.toLocaleLowerCase()));
  const managed = buildBhajanCategoryOptions(nodes).filter((option) => {
    const key = option.value.toLocaleLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return res.json(new ApiResponse(200, [...defaults, ...managed], 'Bhajan categories loaded.'));
});

const ensureScripture = async (slug, requirePublished = false) => {
  const scripture = isMongoConnected()
    ? await Scripture.findOne({ slug }).lean()
    : memoryStore.scriptures.find((item) => item.slug === slug);
  if (!scripture || scripture.status === 'archived' || (requirePublished && !isReviewedScripture(scripture))) {
    throw new ApiError(409, requirePublished
      ? 'A verse can publish only under an explicitly reviewed and published Scripture.'
      : 'Select an existing non-archived Scripture record before adding a verse.');
  }
  return scripture;
};

const assertChapterExists = (scripture, chapterNumber) => {
  if (!(scripture?.chapters || []).some((chapter) => Number(chapter.number) === Number(chapterNumber))) {
    throw new ApiError(409, `Chapter ${chapterNumber} is not defined in this Scripture record.`);
  }
};

const duplicateRecord = async (kind, body, currentId = '') => {
  const { Model, collection } = configFor(kind);
  if (kind === 'shloka') {
    const key = {
      scriptureSlug: body.scriptureSlug,
      chapterNumber: body.chapterNumber,
      verseNumber: body.verseNumber,
    };
    if (Object.values(key).some((value) => value === undefined)) return false;
    return isMongoConnected()
      ? Boolean(await Model.exists({ ...key, ...(currentId ? { _id: { $ne: currentId } } : {}) }))
      : memoryStore[collection].some((item) =>
        item.scriptureSlug === key.scriptureSlug &&
        Number(item.chapterNumber) === Number(key.chapterNumber) &&
        Number(item.verseNumber) === Number(key.verseNumber) &&
        String(item._id) !== String(currentId)
      );
  }

  if (!body.slug) return false;
  return isMongoConnected()
    ? Boolean(await Model.exists({ slug: body.slug, ...(currentId ? { _id: { $ne: currentId } } : {}) }))
    : memoryStore[collection].some((item) => item.slug === body.slug && String(item._id) !== String(currentId));
};

const assertReadyToPublish = async (kind, item) => {
  if (!rightsReviewIsCurrent(item)) {
    throw new ApiError(409, 'A current Master Admin rights review with source/edition and license basis is required before publication.');
  }

  if (kind === 'mantra') {
    const missing = [];
    if (!String(item.sanskritText || '').trim()) missing.push('Sanskrit Devanagari');
    if (!String(item.transliterationIAST || item.transliteration || '').trim()) missing.push('IAST transliteration');
    if (!String(item.meaning?.en || '').trim()) missing.push('English meaning');
    if (!String(item.japaInstructions?.en || '').trim()) missing.push('Japa instructions');
    if (!item.traditionalReferences?.length) missing.push('traditional references');
    if (!item.initiationStatus || item.initiationStatus === 'not_reviewed') missing.push('Guru-initiation status');
    missing.push(...mantraPublicationGaps(item));
    if (missing.length) throw new ApiError(409, `Complete reviewed mantra content before publishing: ${missing.join(', ')}.`);
    return;
  }

  if (kind === 'puja') {
    const missing = [];
    if (!String(item.overview?.en || '').trim()) missing.push('introduction');
    if (!item.samagriList?.length || item.samagriList.some((entry) => !String(entry.item?.en || '').trim())) missing.push('samagri checklist with item names');
    if (!String(item.preparation?.en || '').trim()) missing.push('preparation');
    if (!String(item.sankalpa?.en || '').trim()) missing.push('Sankalpa');
    if (!item.mantras?.length || item.mantras.some((entry) => !String(entry.sanskritText || '').trim())) missing.push('mantras with Sanskrit text');
    if (!item.steps?.length || item.steps.some((entry) => !String(entry.instruction?.en || '').trim())) missing.push('step-by-step Vidhi instructions');
    if (!String(item.closingProcedures?.en || '').trim()) missing.push('closing procedures');
    if (!item.scripturalReferences?.length) missing.push('scriptural references');
    if (!item.initiationStatus || item.initiationStatus === 'not_reviewed') missing.push('Guru-initiation status');
    missing.push(...pujaPublicationGaps(item));
    if (missing.length) throw new ApiError(409, `Complete reviewed puja content before publishing: ${missing.join(', ')}.`);
    return;
  }

  if (kind === 'bhajan') {
    const missing = [];
    if (!String(item.title?.en || '').trim()) missing.push('English title');
    if (!String(item.deity || '').trim()) missing.push('deity');
    if (!String(item.bhajanType || '').trim()) missing.push('Bhajan type');
    if (!String(item.lyrics || '').trim()) missing.push('lyrics');
    missing.push(...bhajanPublicationGaps(item));
    if (missing.length) throw new ApiError(409, `Complete reviewed Bhajan content before publishing: ${[...new Set(missing)].join(', ')}.`);
    return;
  }

  if (kind === 'scripture') {
    const missing = [];
    if (!String(item.title?.en || '').trim()) missing.push('English title');
    if (!String(item.description?.en || '').trim()) missing.push('English description');
    if (!item.sourceReferences?.some((reference) => String(reference || '').trim())) missing.push('verified source reference(s)');
    if (!item.chapters?.length) missing.push('at least one chapter summary with source numbering');
    if (missing.length) throw new ApiError(409, `Complete reviewed Scripture metadata before publishing: ${missing.join(', ')}.`);
    return;
  }

  const scripture = await ensureScripture(item.scriptureSlug, true);
  assertChapterExists(scripture, item.chapterNumber);
  const missing = [];
  if (!String(item.sanskritDevanagari || '').trim()) missing.push('Sanskrit Devanagari');
  if (!String(item.transliterationIAST || '').trim()) missing.push('IAST transliteration');
  if (!String(item.translation?.en || '').trim()) missing.push('English translation');
  if (!item.sourceReferences?.some((reference) => String(reference || '').trim())) missing.push('verse source reference(s)');
  missing.push(...shlokaPublicationGaps(item));
  if (missing.length) throw new ApiError(409, `Complete reviewed Shloka content before publishing: ${missing.join(', ')}.`);
};

const createRecord = (kind) => asyncHandler(async (req, res) => {
  const { Model, collection, label } = configFor(kind);
  await assertSacredCategory(kind, req.body.category);
  const taxonomyFields = await resolveSacredTaxonomyFields(req.body);
  if (kind === 'shloka') {
    const scripture = await ensureScripture(req.body.scriptureSlug);
    assertChapterExists(scripture, req.body.chapterNumber);
    if (await duplicateRecord(kind, req.body)) throw new ApiError(409, 'A Shloka already exists at that chapter and verse.');
    const data = {
      ...req.body,
      ...taxonomyFields,
      scripture: scripture._id,
      rightsReview: createPendingRightsReview({ actorId: req.user.id }),
      status: 'draft',
      reviewedBy: null,
      publishedAt: null,
    };
    if (isMongoConnected()) {
      const created = await Model.create(data);
      await recordContentRevision({ contentType: kind, item: created, actor: req.user, action: 'created' });
      return res.status(201).json(new ApiResponse(201, created, 'Shloka saved as a private draft.'));
    }
    const now = new Date().toISOString();
    const created = { _id: newRecordId(kind), ...data, createdAt: now, updatedAt: now };
    memoryStore[collection].unshift(created);
    persistLocalStore();
    await recordContentRevision({ contentType: kind, item: created, actor: req.user, action: 'created' });
    return res.status(201).json(new ApiResponse(201, created, 'Shloka saved as a private draft.'));
  }

  if (await duplicateRecord(kind, req.body)) throw new ApiError(409, `A ${label.toLowerCase()} with that slug already exists.`);
  const data = {
    ...req.body,
    ...taxonomyFields,
    rightsReview: createPendingRightsReview({ actorId: req.user.id }),
    status: 'draft',
    reviewedBy: null,
    publishedAt: null,
  };
  if (isMongoConnected()) {
    const created = await Model.create(data);
    await recordContentRevision({ contentType: kind, item: created, actor: req.user, action: 'created' });
    return res.status(201).json(new ApiResponse(201, created, `${label} saved as a private draft.`));
  }

  const now = new Date().toISOString();
  const created = { _id: newRecordId(kind), ...data, createdAt: now, updatedAt: now };
  memoryStore[collection].unshift(created);
  persistLocalStore();
  await recordContentRevision({ contentType: kind, item: created, actor: req.user, action: 'created' });
  return res.status(201).json(new ApiResponse(201, created, `${label} saved as a private draft.`));
});

const updateRecord = (kind) => asyncHandler(async (req, res) => {
  const { collection, label } = configFor(kind);
  const item = await findOne(kind, req.params.id);
  if (!item) throw new ApiError(404, `${label} not found.`);
  if (Object.prototype.hasOwnProperty.call(req.body, 'category')) await assertSacredCategory(kind, req.body.category, item.category);
  const taxonomyFields = await resolveSacredTaxonomyFields(req.body, item);
  const updates = { ...req.body, ...taxonomyFields };
  if (kind === 'shloka') {
    const targetScriptureSlug = updates.scriptureSlug || item.scriptureSlug;
    const scripture = await ensureScripture(targetScriptureSlug);
    assertChapterExists(scripture, updates.chapterNumber ?? item.chapterNumber);
    if (updates.scriptureSlug) updates.scripture = scripture._id;
  }
  const candidate = { ...item.toObject?.() ?? item, ...updates };
  const priorRightsReview = item.rightsReview?.toObject?.() ?? item.rightsReview;
  const nextFingerprint = materialContentFingerprint(candidate);
  const isContributorOnlyEdit = Object.prototype.hasOwnProperty.call(updates, 'contributor') &&
    Object.keys(updates).every((field) => field === 'contributor') &&
    nextFingerprint === materialContentFingerprint(item);
  const isNotesOnlyBhajanEdit = kind === 'bhajan' &&
    Object.prototype.hasOwnProperty.call(updates, 'internalNotes') &&
    nextFingerprint === materialContentFingerprint(item);
  const preservesPublishedReview = isNotesOnlyBhajanEdit || isContributorOnlyEdit;
  if (!priorRightsReview) {
    item.rightsReview = createPendingRightsReview({
      actorId: req.user.id,
      note: 'Existing record has no prior human rights review; approval was not inferred.',
    });
  } else if (priorRightsReview.status !== 'pending' &&
      priorRightsReview.contentFingerprint !== nextFingerprint) {
    item.rightsReview = resetRightsReview(priorRightsReview, {
      actorId: req.user.id,
      contentFingerprint: nextFingerprint,
    });
  }
  if (kind === 'scripture' && Array.isArray(updates.chapters)) {
    const existingVerseChapters = isMongoConnected()
      ? await Shloka.distinct('chapterNumber', { scriptureSlug: item.slug })
      : [...new Set(memoryStore.shlokas.filter((verse) => verse.scriptureSlug === item.slug).map((verse) => Number(verse.chapterNumber)))];
    const nextChapterNumbers = new Set(updates.chapters.map((chapter) => Number(chapter.number)));
    const orphaned = existingVerseChapters.filter((number) => !nextChapterNumbers.has(Number(number)));
    if (orphaned.length) throw new ApiError(409, `Cannot remove chapter(s) ${orphaned.join(', ')} while verse records still reference them.`);
  }
  if (await duplicateRecord(kind, candidate, item._id)) throw new ApiError(409, kind === 'shloka' ? 'A Shloka already exists at that chapter and verse.' : `A ${label.toLowerCase()} with that slug already exists.`);

  const previousStatus = item.status;
  await ensureContentRevisionBaseline({ contentType: kind, item, actor: req.user });
  Object.assign(item, updates);
  if (item.status === 'published' && !preservesPublishedReview) {
    item.status = 'draft';
    item.reviewedBy = null;
    item.publishedAt = null;
  }
  const action = previousStatus === 'published' && !preservesPublishedReview ? 'drafted' : 'edited';
  const successMessage = item.status === 'published'
    ? `${label} updated; it remains published.`
    : item.status === 'archived'
      ? `${label} updated; it remains archived.`
      : `${label} saved as a private draft; publication requires a fresh review.`;
  if (isMongoConnected()) {
    await item.save();
    await recordContentRevision({ contentType: kind, item, actor: req.user, action });
    return res.json(new ApiResponse(200, item, successMessage));
  }
  item.updatedAt = new Date().toISOString();
  persistLocalStore();
  await recordContentRevision({ contentType: kind, item, actor: req.user, action });
  return res.json(new ApiResponse(200, item, successMessage));
});

const reviewRecord = (kind) => asyncHandler(async (req, res) => {
  const { label } = configFor(kind);
  const item = await findOne(kind, req.params.id);
  if (!item) throw new ApiError(404, `${label} not found.`);
  if (req.body.status === 'published') await assertReadyToPublish(kind, item);
  const previousStatus = item.status;
  await ensureContentRevisionBaseline({ contentType: kind, item, actor: req.user });
  item.status = req.body.status;
  item.reviewedBy = req.body.status === 'published' ? req.user.id : null;
  item.publishedAt = req.body.status === 'published' ? new Date() : null;
  if (isMongoConnected()) await item.save();
  else {
    item.updatedAt = new Date().toISOString();
    persistLocalStore();
  }
  if (previousStatus !== item.status) {
    const action = item.status === 'published' ? 'published' : item.status === 'archived' ? 'archived' : 'drafted';
    await recordContentRevision({ contentType: kind, item, actor: req.user, action });
  }
  return res.json(new ApiResponse(200, item, `${label} marked ${item.status}.`));
});

const reviewRights = (kind) => asyncHandler(async (req, res) => {
  const { label } = configFor(kind);
  const item = await findOne(kind, req.params.id);
  if (!item) throw new ApiError(404, `${label} not found.`);

  await ensureContentRevisionBaseline({ contentType: kind, item, actor: req.user });
  const now = new Date();
  const status = req.body.status;
  const sourceEdition = status === 'pending' ? '' : String(req.body.sourceEdition || '').trim();
  const licenseBasis = status === 'pending' ? '' : String(req.body.licenseBasis || '').trim();
  const note = String(req.body.note || '').trim();
  const fingerprint = materialContentFingerprint(item);
  const previous = item.rightsReview?.toObject?.() ?? item.rightsReview ?? {};
  const history = Array.isArray(previous.history)
    ? previous.history.map((event) => event?.toObject?.() ?? event)
    : [];
  history.push(makeRightsReviewEvent({
    eventType: status,
    status,
    actorId: req.user.id,
    at: now,
    sourceEdition,
    licenseBasis,
    note,
    previousStatus: previous.status || 'pending',
    previousFingerprint: previous.contentFingerprint || '',
    contentFingerprint: fingerprint,
  }));
  item.rightsReview = {
    status,
    reviewerId: status === 'pending' ? '' : String(req.user.id),
    reviewedAt: status === 'pending' ? null : now,
    sourceEdition,
    licenseBasis,
    reviewNote: note,
    contentFingerprint: fingerprint,
    history,
  };

  // Rights approval is independent from publication. Re-reviewing a legacy
  // published record returns it to draft and requires a separate publish action.
  if (item.status === 'published') {
    item.status = 'draft';
    item.reviewedBy = null;
    item.publishedAt = null;
  }
  if (isMongoConnected()) await item.save();
  else {
    item.updatedAt = now.toISOString();
    persistLocalStore();
  }
  await recordContentRevision({ contentType: kind, item, actor: req.user, action: 'rights-reviewed' });
  return res.json(new ApiResponse(200, item, `Rights review marked ${status}; publication remains a separate action.`));
});

const deleteRecord = (kind) => asyncHandler(async (req, res) => {
  const { collection, label } = configFor(kind);
  const item = await findOne(kind, req.params.id);
  if (!item) throw new ApiError(404, `${label} not found.`);
  if (kind === 'scripture') {
    const hasVerses = isMongoConnected()
      ? Boolean(await Shloka.exists({ scriptureSlug: item.slug }))
      : memoryStore.shlokas.some((verse) => verse.scriptureSlug === item.slug);
    if (hasVerses) throw new ApiError(409, 'This Scripture has verse records. Archive it to preserve the Scripture → Chapter → Verse hierarchy.');
  }
  if (item.status === 'published') throw new ApiError(409, `Archive the published ${label.toLowerCase()} before deleting it.`);
  await ensureContentRevisionBaseline({ contentType: kind, item, actor: req.user });
  if (isMongoConnected()) await item.deleteOne();
  else {
    const index = memoryStore[collection].findIndex((record) => String(record._id) === String(item._id));
    memoryStore[collection].splice(index, 1);
    persistLocalStore();
  }
  await recordContentRevision({ contentType: kind, item, actor: req.user, action: 'deleted' });
  return res.json(new ApiResponse(200, { id: String(item._id) }, `${label} deleted.`));
});

const adminHandlers = (kind) => ({
  list: asyncHandler(async (req, res) => {
    const result = await listAdminRecords(kind, req.query);
    return res.json(new ApiResponse(200, result.items, 'Sacred-content records loaded.', { pagination: result.pagination }));
  }),
  create: createRecord(kind),
  update: updateRecord(kind),
  review: reviewRecord(kind),
  reviewRights: reviewRights(kind),
  remove: deleteRecord(kind),
});

export const getPublicMantras = asyncHandler(async (req, res) => {
  const { category, tradition, deity, q } = req.query;
  let items = isMongoConnected()
    ? (await Mantra.find({ status: 'published' }).sort({ updatedAt: -1 }).lean()).filter(isReviewedAndPublished)
    : memoryStore.mantras.filter(isReviewedAndPublished);
  if (category) items = items.filter((item) => item.category === category);
  if (tradition) items = items.filter((item) => item.tradition === tradition);
  if (deity) items = items.filter((item) => String(item.deity || '').toLowerCase().includes(String(deity).toLowerCase()));
  if (q) {
    const needle = String(q).toLowerCase();
    items = items.filter((item) => [item.title?.en, item.title?.ne, item.meaning?.en, item.deity, item.category, item.sanskritText, item.transliterationIAST, item.transliteration]
      .some((value) => String(value || '').toLowerCase().includes(needle)));
  }
  const accessible = await filterAccessibleContent(items, req.user, { contentType: 'mantra' });
  return res.json(new ApiResponse(200, accessible.map(projectPublicMantra)));
});

export const getPublicPujas = asyncHandler(async (req, res) => {
  const { category, difficulty } = req.query;
  let items = isMongoConnected()
    ? (await PujaProcedure.find({ status: 'published' }).sort({ updatedAt: -1 }).lean()).filter(isReviewedAndPublished)
    : memoryStore.pujas.filter(isReviewedAndPublished);
  if (category) items = items.filter((item) => item.category === category);
  if (difficulty) items = items.filter((item) => item.difficultyLevel === difficulty);
  const accessible = await filterAccessibleContent(items, req.user, { contentType: 'puja' });
  return res.json(new ApiResponse(200, accessible.map(projectPublicPuja)));
});

export const getAdminMantras = adminHandlers('mantra').list;
export const createAdminMantra = adminHandlers('mantra').create;
export const updateAdminMantra = adminHandlers('mantra').update;
export const reviewAdminMantra = adminHandlers('mantra').review;
export const reviewAdminMantraRights = adminHandlers('mantra').reviewRights;
export const deleteAdminMantra = adminHandlers('mantra').remove;

export const getAdminBhajans = adminHandlers('bhajan').list;
export const createAdminBhajan = adminHandlers('bhajan').create;
export const updateAdminBhajan = adminHandlers('bhajan').update;
export const reviewAdminBhajan = adminHandlers('bhajan').review;
export const reviewAdminBhajanRights = adminHandlers('bhajan').reviewRights;
export const deleteAdminBhajan = adminHandlers('bhajan').remove;

export const getAdminPujaProcedures = adminHandlers('puja').list;
export const createAdminPujaProcedure = adminHandlers('puja').create;
export const updateAdminPujaProcedure = adminHandlers('puja').update;
export const reviewAdminPujaProcedure = adminHandlers('puja').review;
export const reviewAdminPujaProcedureRights = adminHandlers('puja').reviewRights;
export const deleteAdminPujaProcedure = adminHandlers('puja').remove;

export const getAdminShlokas = adminHandlers('shloka').list;
export const createAdminShloka = adminHandlers('shloka').create;
export const updateAdminShloka = adminHandlers('shloka').update;
export const reviewAdminShloka = adminHandlers('shloka').review;
export const reviewAdminShlokaRights = adminHandlers('shloka').reviewRights;
export const deleteAdminShloka = adminHandlers('shloka').remove;

export const getAdminScriptures = adminHandlers('scripture').list;
export const createAdminScripture = adminHandlers('scripture').create;
export const updateAdminScripture = adminHandlers('scripture').update;
export const reviewAdminScripture = adminHandlers('scripture').review;
export const reviewAdminScriptureRights = adminHandlers('scripture').reviewRights;
export const deleteAdminScripture = adminHandlers('scripture').remove;
