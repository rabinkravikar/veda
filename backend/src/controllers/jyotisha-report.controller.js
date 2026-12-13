import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import { isMongoConnected } from '../config/db.js';
import { canAccessContent } from '../services/access.service.js';
import { calculateVedicKundali } from '../services/jyotisha.service.js';
import { getJyotishaConfig } from '../services/jyotisha-config.service.js';
import { renderJyotishaReportPdf } from '../services/jyotisha-pdf.service.js';
import { JyotishaReport, JyotishaReportDownload } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { memoryStore } from '../utils/seedData.js';
import { persistLocalStore } from '../utils/localStore.js';

const premiumPolicy = { accessPolicy: { anyOf: ['premium'] } };
const reportDocument = (record) => record?.toObject ? record.toObject() : record;
const validObjectId = (value) => mongoose.isValidObjectId(value);
const requireMongoUserId = (id) => {
  if (!validObjectId(id)) throw new ApiError(400, 'The authenticated account ID is not a valid MongoDB user ID.');
};

const MAX_SAVED_KUNDALIS = 100;
const savedKundaliLimitError = () => new ApiError(409, 'You have reached the limit of 100 saved Kundalis. Delete an older chart before saving another.');
const isQuotaSlot = (value) => Number.isInteger(value) && value >= 0 && value < MAX_SAVED_KUNDALIS;
const nextFreeQuotaSlot = (used) => {
  for (let slot = 0; slot < MAX_SAVED_KUNDALIS; slot += 1) if (!used.has(slot)) return slot;
  return null;
};

// A partial unique (user, quotaSlot) Mongo index arbitrates concurrent writers.
// Existing records are assigned slots lazily; update predicates and duplicate-key retries
// make concurrent migrations converge without requiring a transaction or data rewrite.
const claimMongoQuotaSlot = async (userId) => {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const records = await JyotishaReport.find({ user: userId }).select('_id quotaSlot').sort({ _id: 1 }).lean();
    if (records.length >= MAX_SAVED_KUNDALIS) throw savedKundaliLimitError();

    const used = new Set();
    const needsSlot = [];
    for (const record of records) {
      if (isQuotaSlot(record.quotaSlot) && !used.has(record.quotaSlot)) used.add(record.quotaSlot);
      else needsSlot.push(record);
    }

    let retry = false;
    for (const record of needsSlot) {
      const slot = nextFreeQuotaSlot(used);
      if (slot === null) { retry = true; break; }
      const priorSlot = Object.hasOwn(record, 'quotaSlot')
        ? { quotaSlot: record.quotaSlot }
        : { quotaSlot: { $exists: false } };
      try {
        const updated = await JyotishaReport.updateOne({ _id: record._id, user: userId, ...priorSlot }, { $set: { quotaSlot: slot } });
        if (updated.modifiedCount !== 1) { retry = true; break; }
        used.add(slot);
      } catch (error) {
        if (error?.code === 11000) { retry = true; break; }
        throw error;
      }
    }
    if (retry) continue;
    const freeSlot = nextFreeQuotaSlot(used);
    if (freeSlot !== null) return freeSlot;
  }
  throw savedKundaliLimitError();
};

const createMongoReportWithinQuota = async (userId, saved) => {
  requireMongoUserId(userId);
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const quotaSlot = await claimMongoQuotaSlot(userId);
    try {
      return await JyotishaReport.create({ user: userId, quotaSlot, ...saved });
    } catch (error) {
      const duplicateQuotaSlot = error?.code === 11000 && (error?.keyPattern?.quotaSlot || String(error?.message || '').includes('unique_jyotisha_report_quota_slot'));
      if (duplicateQuotaSlot) continue;
      throw error;
    }
  }
  throw savedKundaliLimitError();
};

const claimLocalQuotaSlot = (userId) => {
  const records = memoryStore.jyotishaReports.filter((record) => String(record.user) === String(userId));
  if (records.length >= MAX_SAVED_KUNDALIS) throw savedKundaliLimitError();
  const used = new Set();
  for (const record of records) {
    if (isQuotaSlot(record.quotaSlot) && !used.has(record.quotaSlot)) used.add(record.quotaSlot);
    else {
      const slot = nextFreeQuotaSlot(used);
      if (slot === null) throw savedKundaliLimitError();
      record.quotaSlot = slot;
      used.add(slot);
    }
  }
  const freeSlot = nextFreeQuotaSlot(used);
  if (freeSlot === null) throw savedKundaliLimitError();
  return freeSlot;
};

const getAvailableFeatures = async (user) => {
  const config = await getJyotishaConfig();
  const premiumEntitled = Boolean(user && await canAccessContent(premiumPolicy, user));
  const available = (feature) => config.isVisible && (config.featureAccess?.[feature] === 'free' ||
    (config.featureAccess?.[feature] === 'paid' && premiumEntitled));
  return { config, available };
};

const reportView = (record, available) => {
  const plain = reportDocument(record);
  const featureData = {};
  if (available('basicKundali') && plain.featureData?.birthSummary) featureData.birthSummary = plain.featureData.birthSummary;
  if (available('basicPlanetaryPositions') && Array.isArray(plain.featureData?.planetaryPositions)) {
    featureData.planetaryPositions = available('bhavaAndGrahaDrishti')
      ? plain.featureData.planetaryPositions
      : plain.featureData.planetaryPositions.map(({ house, ...planet }) => planet);
  }
  if (available('d1Chart') && plain.featureData?.d1Chart) featureData.d1Chart = plain.featureData.d1Chart;
  if (available('d9Chart') && plain.featureData?.d9Chart) featureData.d9Chart = plain.featureData.d9Chart;
  if (available('d10Chart') && plain.featureData?.d10Chart) featureData.d10Chart = plain.featureData.d10Chart;
  if (available('extendedVargas') && Array.isArray(plain.featureData?.extendedDivisionalCharts)) {
    featureData.extendedDivisionalCharts = plain.featureData.extendedDivisionalCharts;
  }
  if (available('ashtakavarga') && plain.featureData?.ashtakavarga) featureData.ashtakavarga = plain.featureData.ashtakavarga;
  if (available('currentTransits') && plain.featureData?.currentTransits) featureData.currentTransits = plain.featureData.currentTransits;
  if (available('vimshottariDasha') && plain.featureData?.vimshottariDasha) featureData.vimshottariDasha = plain.featureData.vimshottariDasha;
  return {
    _id: plain._id,
    user: String(plain.user),
    title: plain.title,
    input: plain.input,
    chartLayout: plain.chartLayout,
    engine: plain.engine,
    calculationManifest: plain.calculationManifest || null,
    featureData,
    createdAt: plain.createdAt,
    updatedAt: plain.updatedAt,
  };
};

export const createMyJyotishaReport = asyncHandler(async (req, res) => {
  const { config, available } = await getAvailableFeatures(req.user);
  if (!config.isVisible) throw new ApiError(404, 'The Jyotisha calculator is currently not available.', [], 'MODULE_DISABLED');
  if (!available('basicKundali')) throw new ApiError(403, 'Basic Kundali calculation is not available for this account.', [], 'FEATURE_DISABLED');
  if (!available('d1Chart')) throw new ApiError(403, 'Saving a D1 chart requires the feature to be enabled for this account.', [], 'ENTITLEMENT_REQUIRED');

  let calculated;
  try {
    calculated = calculateVedicKundali(req.body);
  } catch (error) {
    throw new ApiError(400, error.message, [], 'INVALID_BIRTH_DETAILS');
  }

  const chartDateLabel = req.body.birthDateCalendar === 'bs'
    ? `${req.body.birthDateOriginal} BS`
    : req.body.dateOfBirth;
  const savedFeatureData = {
    birthSummary: calculated.featureData.birthSummary,
    d1Chart: calculated.featureData.d1Chart,
  };
  if (available('d9Chart')) savedFeatureData.d9Chart = calculated.featureData.d9Chart;
  if (available('d10Chart')) savedFeatureData.d10Chart = calculated.featureData.d10Chart;
  if (available('extendedVargas')) savedFeatureData.extendedDivisionalCharts = calculated.featureData.extendedDivisionalCharts;
  if (available('basicPlanetaryPositions')) {
    savedFeatureData.planetaryPositions = available('bhavaAndGrahaDrishti')
      ? calculated.featureData.planetaryPositions
      : calculated.featureData.planetaryPositions.map(({ house, ...planet }) => planet);
  }
  if (available('ashtakavarga')) savedFeatureData.ashtakavarga = calculated.featureData.ashtakavarga;
  if (available('currentTransits')) savedFeatureData.currentTransits = calculated.featureData.currentTransits;
  if (available('vimshottariDasha')) savedFeatureData.vimshottariDasha = calculated.featureData.vimshottariDasha;

  const saved = {
    title: `${req.body.name?.trim() ? `${req.body.name.trim()} · ` : 'Kundali · '}${chartDateLabel}`.slice(0, 160),
    input: { ...req.body },
    chartLayout: req.body.chartLayout || 'north_indian',
    engine: calculated.engine,
    calculationManifest: calculated.calculationManifest,
    featureData: savedFeatureData,
  };

  if (isMongoConnected()) {
    const created = await createMongoReportWithinQuota(req.user.id, saved);
    return res.status(201).json(new ApiResponse(201, reportView(created, available), 'Kundali recalculated and saved to your account.'));
  }

  const quotaSlot = claimLocalQuotaSlot(req.user.id);
  const timestamp = new Date().toISOString();
  const created = {
    _id: `jy_${randomUUID()}`,
    user: String(req.user.id),
    quotaSlot,
    ...saved,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  memoryStore.jyotishaReports.unshift(created);
  persistLocalStore();
  return res.status(201).json(new ApiResponse(201, reportView(created, available), 'Kundali recalculated and saved to your account.'));
});

export const getMyJyotishaReports = asyncHandler(async (req, res) => {
  const { available } = await getAvailableFeatures(req.user);
  let records;
  if (isMongoConnected()) {
    requireMongoUserId(req.user.id);
    records = await JyotishaReport.find({ user: req.user.id }).sort({ createdAt: -1 }).limit(100);
  } else {
    records = memoryStore.jyotishaReports
      .filter((record) => String(record.user) === String(req.user.id))
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
      .slice(0, 100);
  }
  return res.json(new ApiResponse(200, records.map((record) => reportView(record, available))));
});

export const getMyJyotishaReport = asyncHandler(async (req, res) => {
  const { available } = await getAvailableFeatures(req.user);
  let record;
  if (isMongoConnected()) {
    if (!validObjectId(req.params.id)) throw new ApiError(404, 'Saved Kundali not found.');
    requireMongoUserId(req.user.id);
    record = await JyotishaReport.findOne({ _id: req.params.id, user: req.user.id });
  } else {
    record = memoryStore.jyotishaReports.find((item) =>
      String(item._id) === String(req.params.id) && String(item.user) === String(req.user.id)
    );
  }
  if (!record) throw new ApiError(404, 'Saved Kundali not found.');
  return res.json(new ApiResponse(200, reportView(record, available)));
});

export const deleteMyJyotishaReport = asyncHandler(async (req, res) => {
  if (isMongoConnected()) {
    if (!validObjectId(req.params.id)) throw new ApiError(404, 'Saved Kundali not found.');
    requireMongoUserId(req.user.id);
    const item = await JyotishaReport.findOneAndDelete({ _id: req.params.id, user: req.user.id });
    if (!item) throw new ApiError(404, 'Saved Kundali not found.');
    return res.json(new ApiResponse(200, { id: String(item._id) }, 'Saved Kundali deleted.'));
  }

  const index = memoryStore.jyotishaReports.findIndex((record) =>
    String(record._id) === String(req.params.id) && String(record.user) === String(req.user.id)
  );
  if (index < 0) throw new ApiError(404, 'Saved Kundali not found.');
  const [removed] = memoryStore.jyotishaReports.splice(index, 1);
  persistLocalStore();
  return res.json(new ApiResponse(200, { id: removed._id }, 'Saved Kundali deleted.'));
});

export const downloadMyJyotishaReportPdf = asyncHandler(async (req, res) => {
  const { config, available } = await getAvailableFeatures(req.user);
  if (!config.isVisible) throw new ApiError(404, 'The Jyotisha calculator is currently not available.', [], 'MODULE_DISABLED');
  if (!config.publicVisibility?.pdfDownload) throw new ApiError(403, 'PDF downloads are disabled by the Master Admin.', [], 'PDF_DOWNLOAD_DISABLED');

  const language = req.query.language === undefined ? 'en_ne' : req.query.language;
  if (typeof language !== 'string' || !['en', 'ne', 'en_ne'].includes(language)) {
    throw new ApiError(400, 'Choose English, Nepali, or bilingual PDF language.', [], 'INVALID_PDF_LANGUAGE');
  }

  let record;
  if (isMongoConnected()) {
    if (!validObjectId(req.params.id)) throw new ApiError(404, 'Saved Kundali not found.');
    requireMongoUserId(req.user.id);
    record = await JyotishaReport.findOne({ _id: req.params.id, user: req.user.id });
  } else {
    record = memoryStore.jyotishaReports.find((item) =>
      String(item._id) === String(req.params.id) && String(item.user) === String(req.user.id)
    );
  }
  if (!record) throw new ApiError(404, 'Saved Kundali not found.');

  const visibleReport = reportView(record, available);
  const { buffer, includedFields, templateVersion } = await renderJyotishaReportPdf({
    reportView: visibleReport,
    pdfContent: config.pdfContent,
    language,
  });
  if (!includedFields.length) throw new ApiError(409, 'No report fields are both enabled and available for this saved Kundali.', [], 'PDF_HAS_NO_ENABLED_FIELDS');

  const downloadedAt = new Date();
  if (isMongoConnected()) {
    await JyotishaReportDownload.create({
      user: req.user.id,
      report: record._id,
      templateVersion,
      language,
      includedFields,
      status: 'success',
      downloadedAt,
    });
  } else {
    memoryStore.jyotishaReportDownloads.unshift({
      _id: `jydl_${randomUUID()}`,
      user: String(req.user.id),
      report: String(record._id),
      templateVersion,
      language,
      includedFields,
      status: 'success',
      downloadedAt: downloadedAt.toISOString(),
    });
    if (memoryStore.jyotishaReportDownloads.length > 1000) memoryStore.jyotishaReportDownloads.length = 1000;
    persistLocalStore();
  }

  const safeReportId = String(record._id).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60) || 'saved';
  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="veda-dharma-kundali-${safeReportId}.pdf"`,
    'Content-Length': String(buffer.length),
    'Cache-Control': 'private, no-store, max-age=0',
    'X-Content-Type-Options': 'nosniff',
  });
  return res.status(200).send(buffer);
});

export const getAdminJyotishaReportDownloads = asyncHandler(async (_req, res) => {
  let records;
  if (isMongoConnected()) {
    records = await JyotishaReportDownload.find({})
      .sort({ downloadedAt: -1, _id: -1 })
      .limit(100)
      .populate('user', 'fullName email')
      .lean();
  } else {
    records = memoryStore.jyotishaReportDownloads.slice(0, 100).map((record) => {
      const user = memoryStore.users.find((item) => String(item._id) === String(record.user));
      return { ...record, user: user ? { _id: user._id, fullName: user.fullName, email: user.email } : record.user };
    });
  }

  const items = records.map((record) => {
    const user = record.user && typeof record.user === 'object' ? record.user : null;
    return {
      id: String(record._id),
      userId: String(user?._id || record.user || ''),
      userName: user?.fullName || 'Unknown account',
      userEmail: user?.email || '',
      reportId: String(record.report || ''),
      templateVersion: record.templateVersion,
      language: record.language,
      includedFields: Array.isArray(record.includedFields) ? record.includedFields : [],
      status: record.status,
      downloadedAt: record.downloadedAt,
    };
  });
  return res.json(new ApiResponse(200, { items, limit: 100 }));
});
