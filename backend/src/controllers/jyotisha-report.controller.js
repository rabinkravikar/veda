import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import { isMongoConnected } from '../config/db.js';
import { canAccessContent } from '../services/access.service.js';
import { calculateVedicKundali } from '../services/jyotisha.service.js';
import { getJyotishaConfig, JYOTISHA_PDF_CONTENT_DEFAULTS } from '../services/jyotisha-config.service.js';
import { renderJyotishaReportPdf } from '../services/jyotisha-pdf.service.js';
import { GuestSession, JyotishaReport, JyotishaReportDownload } from '../models/index.js';
import { recordGuestActivity, withGuestWriteLock } from '../services/guest-session.service.js';
import { recordLocalUserReportReadActivity, recordMongoUserReportReadActivity } from '../services/activity-log.service.js';
import {
  assignmentIsCurrent,
  assertJyotishaAssignmentUsable,
  claimJyotishaAssignmentDownload,
  findPublishedJyotishaTemplate,
  getJyotishaRecipientAssignments,
  getJyotishaReportAssignment,
  templatePayload,
} from '../services/jyotisha-template.service.js';
import { projectAssignedJyotishaReportView } from '../services/jyotisha-report-projection.service.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { hasExclusiveJyotishaReportOwner, jyotishaReportOwnerMongoFilter, matchesJyotishaReportOwner } from '../utils/jyotisha-report-owner.js';
import { memoryStore } from '../utils/seedData.js';
import { persistLocalStore } from '../utils/localStore.js';
import { createJyotishaReportCapabilitySnapshot } from '../../../shared/jyotisha-report-capabilities.js';
import { inspectVimshottariDashaSnapshot } from '../../../shared/jyotisha-dasha-snapshot.js';

const premiumPolicy = { accessPolicy: { anyOf: ['premium'] } };
const reportDocument = (record) => record?.toObject ? record.toObject() : record;
const validObjectId = (value) => mongoose.isValidObjectId(value);
const requireMongoOwnerId = (id, ownerLabel = 'owner') => {
  if (!validObjectId(id)) throw new ApiError(400, `The ${ownerLabel} ID is not a valid MongoDB ID.`);
};
const requireMongoUserId = (id) => requireMongoOwnerId(id, 'account');

const recordUserReportActivity = async (user, { method = 'GET', action, resourceType, resourceId = '' } = {}) => {
  const activity = {
    method, routeGroup: 'users', actorRole: user?.role,
    actorId: String(user?.id ?? user?._id ?? ''), actorName: user?.fullName,
    action, resourceType, resourceId, statusCode: 200,
  };
  try {
    if (isMongoConnected()) return await recordMongoUserReportReadActivity(activity);
    const event = recordLocalUserReportReadActivity(activity);
    if (event) persistLocalStore();
    return event;
  } catch {
    console.error('[Audit] Account Jyotisha report activity write failed; this event may be missing.');
    return null;
  }
};

const MAX_SAVED_KUNDALIS = 100;
const savedKundaliLimitError = () => new ApiError(409, 'You have reached the limit of 100 saved Kundalis. Delete an older chart before saving another.');
const isQuotaSlot = (value) => Number.isInteger(value) && value >= 0 && value < MAX_SAVED_KUNDALIS;
const nextFreeQuotaSlot = (used) => {
  for (let slot = 0; slot < MAX_SAVED_KUNDALIS; slot += 1) if (!used.has(slot)) return slot;
  return null;
};

// Partial unique owner/slot indexes arbitrate concurrent account and guest writers.
// Existing records are assigned slots lazily; update predicates and duplicate-key retries
// make concurrent migrations converge without requiring a transaction or data rewrite.
const claimMongoQuotaSlot = async (ownerId, ownerType = 'user') => {
  const slotField = ownerType === 'guest' ? 'guestQuotaSlot' : 'quotaSlot';
  const ownerFilter = jyotishaReportOwnerMongoFilter(ownerType, ownerId);
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const records = await JyotishaReport.find(ownerFilter).select(`_id ${slotField}`).sort({ _id: 1 }).lean();
    if (records.length >= MAX_SAVED_KUNDALIS) throw savedKundaliLimitError();

    const used = new Set();
    const needsSlot = [];
    for (const record of records) {
      if (isQuotaSlot(record[slotField]) && !used.has(record[slotField])) used.add(record[slotField]);
      else needsSlot.push(record);
    }

    let retry = false;
    for (const record of needsSlot) {
      const slot = nextFreeQuotaSlot(used);
      if (slot === null) { retry = true; break; }
      const priorSlot = Object.hasOwn(record, slotField)
        ? { [slotField]: record[slotField] }
        : { [slotField]: { $exists: false } };
      try {
        const updated = await JyotishaReport.updateOne({ _id: record._id, ...ownerFilter, ...priorSlot }, { $set: { [slotField]: slot } });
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

const createMongoReportWithinQuota = async (ownerId, saved, ownerType = 'user') => {
  requireMongoOwnerId(ownerId, ownerType === 'guest' ? 'guest session' : 'account');
  const ownerField = ownerType === 'guest' ? 'guestSession' : 'user';
  const slotField = ownerType === 'guest' ? 'guestQuotaSlot' : 'quotaSlot';
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const quotaSlot = await claimMongoQuotaSlot(ownerId, ownerType);
    try {
      return await JyotishaReport.create({ [ownerField]: ownerId, [slotField]: quotaSlot, ...saved });
    } catch (error) {
      const duplicateQuotaSlot = error?.code === 11000 && (error?.keyPattern?.[slotField] || String(error?.message || '').includes(ownerType === 'guest' ? 'unique_guest_jyotisha_report_quota_slot' : 'unique_jyotisha_report_quota_slot'));
      if (duplicateQuotaSlot) continue;
      throw error;
    }
  }
  throw savedKundaliLimitError();
};

const claimLocalQuotaSlot = (ownerId, ownerType = 'user') => {
  const slotField = ownerType === 'guest' ? 'guestQuotaSlot' : 'quotaSlot';
  const records = memoryStore.jyotishaReports.filter((record) => matchesJyotishaReportOwner(record, ownerType, ownerId));
  if (records.length >= MAX_SAVED_KUNDALIS) throw savedKundaliLimitError();
  const used = new Set();
  for (const record of records) {
    if (isQuotaSlot(record[slotField]) && !used.has(record[slotField])) used.add(record[slotField]);
    else {
      const slot = nextFreeQuotaSlot(used);
      if (slot === null) throw savedKundaliLimitError();
      record[slotField] = slot;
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
  if (available('vimshottariDasha') && plain.featureData?.vimshottariDasha) {
    const sourceDasha = plain.featureData.vimshottariDasha;
    const snapshot = inspectVimshottariDashaSnapshot(sourceDasha);
    const projectedDasha = {
      ...sourceDasha,
      currentSnapshotStatus: snapshot.status,
      currentSnapshotReason: snapshot.reason,
    };
    if (snapshot.status !== 'valid') {
      delete projectedDasha.current;
      delete projectedDasha.upcomingMahadashas;
    }
    featureData.vimshottariDasha = projectedDasha;
    if (plain.featureData.yoginiDasha) featureData.yoginiDasha = plain.featureData.yoginiDasha;
    if (plain.featureData.ashtottariDasha) featureData.ashtottariDasha = plain.featureData.ashtottariDasha;
    if (plain.featureData.charaDashaSequence) featureData.charaDashaSequence = plain.featureData.charaDashaSequence;
  }
  return {
    _id: plain._id,
    ...(plain.user ? { user: String(plain.user) } : {}),
    title: plain.title,
    input: plain.input,
    chartLayout: plain.chartLayout,
    engine: plain.engine,
    calculationManifest: plain.calculationManifest || null,
    reportCapabilitySnapshot: plain.reportCapabilitySnapshot || createJyotishaReportCapabilitySnapshot(),
    featureData,
    createdAt: plain.createdAt,
    updatedAt: plain.updatedAt,
  };
};

const assignedPrintFields = (assignment, templateConfig) => {
  const granted = Array.isArray(assignment.printFields) ? assignment.printFields : templateConfig.printFields;
  return templateConfig.printFields.filter((field) => granted.includes(field));
};
const pdfContentForFields = (fields) => {
  const allowed = new Set(fields);
  return Object.fromEntries(Object.keys(JYOTISHA_PDF_CONTENT_DEFAULTS).map((key) => [key, allowed.has(key)]));
};
const sendInlineJyotishaPdf = (res, reportId, buffer) => {
  const safeReportId = String(reportId).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60) || 'saved';
  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `inline; filename="veda-dharma-kundali-${safeReportId}.pdf"`,
    'Content-Length': String(buffer.length),
    'Cache-Control': 'private, no-store, max-age=0',
    'X-Content-Type-Options': 'nosniff',
  });
  return res.status(200).send(buffer);
};

const findReportById = async (id) => {
  if (isMongoConnected()) {
    if (!validObjectId(id)) return null;
    return JyotishaReport.findById(id);
  }
  return memoryStore.jyotishaReports.find((item) => String(item._id) === String(id)) || null;
};

export const getAdminJyotishaTemplatePreviewReport = async (reportId) => {
  const record = await findReportById(reportId);
  return record ? reportView(record, () => true) : null;
};

const reportOwnedByRecipient = (record, recipientType, recipientId) => {
  const plain = reportDocument(record);
  return matchesJyotishaReportOwner(plain, recipientType, recipientId);
};

const getAssignedReportView = async (record, available, recipientType, recipientId) => {
  const plain = reportDocument(record);
  if (!hasExclusiveJyotishaReportOwner(plain)) throw new ApiError(404, 'Saved Kundali not found.', [], 'REPORT_NOT_FOUND');
  const assignment = await getJyotishaReportAssignment(plain._id, recipientType, recipientId);
  const owned = reportOwnedByRecipient(plain, recipientType, recipientId);
  if (!assignment) {
    if (!owned) throw new ApiError(404, 'Saved Kundali not found.', [], 'REPORT_NOT_FOUND');
    return reportView(plain, available);
  }
  assertJyotishaAssignmentUsable(assignment, 'view');
  const template = await findPublishedJyotishaTemplate(assignment.templateId, assignment.templateVersion);
  if (!template || template.permissions?.canView === false) {
    throw new ApiError(403, 'The assigned report template is not available for viewing.', [], 'TEMPLATE_VIEW_DISABLED');
  }
  return projectAssignedJyotishaReportView(reportView(plain, () => true), assignment, templatePayload(template));
};

const getRecipientReportRecords = async (recipientType, recipientId) => {
  const assignments = await getJyotishaRecipientAssignments(recipientType, recipientId);
  const assignedIds = assignments.map((item) => String(item.report || '')).filter(Boolean);
  if (isMongoConnected()) {
    return JyotishaReport.find({ $or: [jyotishaReportOwnerMongoFilter(recipientType, recipientId), { _id: { $in: assignedIds } }] })
      .sort({ createdAt: -1 }).limit(200);
  }
  const assignedSet = new Set(assignedIds);
  return memoryStore.jyotishaReports
    .filter((item) => reportOwnedByRecipient(item, recipientType, recipientId) || assignedSet.has(String(item._id)))
    .sort((left, right) => String(right.createdAt || '').localeCompare(String(left.createdAt || '')))
    .slice(0, 200);
};

const buildRecipientReportList = async (records, available, recipientType, recipientId) => {
  const projected = await Promise.all(records.map(async (record) => {
    const plain = reportDocument(record);
    if (!hasExclusiveJyotishaReportOwner(plain)) return null;
    const assignment = await getJyotishaReportAssignment(plain._id, recipientType, recipientId);
    if (!assignment) return reportOwnedByRecipient(plain, recipientType, recipientId) ? reportView(plain, available) : null;
    if (!assignmentIsCurrent(assignment)) return null;
    if (assignment.canView === true) {
      try {
        return await getAssignedReportView(plain, available, recipientType, recipientId);
      } catch (error) {
        if ([403, 404].includes(error?.statusCode)) return null;
        throw error;
      }
    }
    if (assignment.canDownload !== true && assignment.canPrint !== true) return null;
    try {
      const template = await findPublishedJyotishaTemplate(assignment.templateId, assignment.templateVersion);
      if (!template) return null;
      const config = templatePayload(template);
      const canDownload = assignment.canDownload === true && config.permissions?.canDownload !== false;
      const canPrint = assignment.canPrint === true && config.permissions?.canPrint === true;
      if (!canDownload && !canPrint) return null;
      const assignedPrintFields = Array.isArray(assignment.printFields) ? assignment.printFields : config.printFields;
      return {
        _id: plain._id,
        title: `${config.name} · ${canDownload && canPrint ? 'PDF access' : canDownload ? 'PDF download only' : 'print only'}`,
        createdAt: plain.createdAt,
        access: {
          canView: false,
          canDownload,
          canPrint,
          languages: assignment.languages || [],
          templateId: config.templateId,
          templateVersion: config.version,
          templateName: config.name,
          viewFields: [],
          downloadFields: canDownload ? assignment.downloadFields || [] : [],
          printFields: canPrint ? [...new Set(assignedPrintFields.filter((field) => config.printFields.includes(field)))] : [],
        },
      };
    } catch (error) {
      if ([403, 404].includes(error?.statusCode)) return null;
      throw error;
    }
  }));
  return projected.filter(Boolean).slice(0, 100);
};

const buildSavedJyotishaReport = async (body, user) => {
  const { config, available } = await getAvailableFeatures(user);
  if (!config.isVisible) throw new ApiError(404, 'The Jyotisha calculator is currently not available.', [], 'MODULE_DISABLED');
  if (!available('basicKundali')) throw new ApiError(403, 'Basic Kundali calculation is not available for this visitor.', [], 'FEATURE_DISABLED');
  if (!available('d1Chart')) throw new ApiError(403, 'Saving a D1 chart requires the feature to be enabled for this visitor.', [], 'ENTITLEMENT_REQUIRED');

  let calculated;
  try {
    calculated = calculateVedicKundali(body);
  } catch (error) {
    throw new ApiError(400, error.message, [], 'INVALID_BIRTH_DETAILS');
  }

  const chartDateLabel = body.birthDateCalendar === 'bs' ? `${body.birthDateOriginal} BS` : body.dateOfBirth;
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
  if (available('vimshottariDasha')) {
    savedFeatureData.vimshottariDasha = calculated.featureData.vimshottariDasha;
    savedFeatureData.yoginiDasha = calculated.featureData.yoginiDasha;
    savedFeatureData.ashtottariDasha = calculated.featureData.ashtottariDasha;
    savedFeatureData.charaDashaSequence = calculated.featureData.charaDashaSequence;
  }

  return {
    available,
    saved: {
      title: `${body.name?.trim() ? `${body.name.trim()} · ` : 'Kundali · '}${chartDateLabel}`.slice(0, 160),
      input: { ...body },
      chartLayout: body.chartLayout || 'north_indian',
      engine: calculated.engine,
      calculationManifest: calculated.calculationManifest,
      reportCapabilitySnapshot: createJyotishaReportCapabilitySnapshot(),
      featureData: savedFeatureData,
    },
  };
};

export const createMyJyotishaReport = asyncHandler(async (req, res) => {
  const { available, saved } = await buildSavedJyotishaReport(req.body, req.user);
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

export const createGuestJyotishaReport = asyncHandler(async (req, res) => {
  const { available, saved } = await buildSavedJyotishaReport(req.body, null);
  return withGuestWriteLock(req.guestSession, async () => {
    const ownerId = req.guestSession._id;
    let created;
    if (isMongoConnected()) {
      created = await createMongoReportWithinQuota(ownerId, { ...saved, originGuestId: req.guestSession.publicId }, 'guest');
    } else {
      const guestQuotaSlot = claimLocalQuotaSlot(ownerId, 'guest');
      const timestamp = new Date().toISOString();
      created = {
        _id: `jy_${randomUUID()}`,
        guestSession: String(ownerId),
        guestQuotaSlot,
        originGuestId: req.guestSession.publicId,
        ...saved,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      memoryStore.jyotishaReports.unshift(created);
      persistLocalStore();
    }
    await recordGuestActivity(req.guestSession, {
      method: 'POST', action: 'kundali_saved', resourceType: 'jyotisha_report', resourceId: String(created._id), statusCode: 201,
    });
    return res.status(201).json(new ApiResponse(201, reportView(created, available), 'Kundali saved to this guest session.'));
  });
});

export const getGuestJyotishaReports = asyncHandler(async (req, res) => {
  const { available } = await getAvailableFeatures(null);
  if (isMongoConnected()) requireMongoOwnerId(req.guestSession._id, 'guest session');
  const records = await getRecipientReportRecords('guest', req.guestSession._id);
  await recordGuestActivity(req.guestSession, {
    method: 'GET', action: 'kundali_list_viewed', resourceType: 'jyotisha_reports', statusCode: 200,
  });
  const items = await buildRecipientReportList(records, available, 'guest', req.guestSession._id);
  return res.json(new ApiResponse(200, items));
});

export const getGuestJyotishaReport = asyncHandler(async (req, res) => {
  const { available } = await getAvailableFeatures(null);
  if (isMongoConnected()) requireMongoOwnerId(req.guestSession._id, 'guest session');
  const record = await findReportById(req.params.id);
  if (!record) throw new ApiError(404, 'Saved Kundali not found.');
  const item = await getAssignedReportView(record, available, 'guest', req.guestSession._id);
  await recordGuestActivity(req.guestSession, {
    method: 'GET', action: 'kundali_opened', resourceType: 'jyotisha_report', resourceId: String(record._id), statusCode: 200,
  });
  return res.json(new ApiResponse(200, item));
});

export const updateGuestJyotishaReportLayout = asyncHandler(async (req, res) => withGuestWriteLock(req.guestSession, async () => {
  const { available } = await getAvailableFeatures(null);
  const { chartLayout } = req.body;
  if (isMongoConnected()) {
    if (!validObjectId(req.params.id)) throw new ApiError(404, 'Saved Kundali not found.');
    requireMongoOwnerId(req.guestSession._id, 'guest session');
    const updated = await JyotishaReport.findOneAndUpdate(
      { _id: req.params.id, ...jyotishaReportOwnerMongoFilter('guest', req.guestSession._id) },
      { $set: { chartLayout, 'input.chartLayout': chartLayout } },
      { new: true, runValidators: true },
    );
    if (!updated) throw new ApiError(404, 'Saved Kundali not found.');
    await recordGuestActivity(req.guestSession, {
      method: 'PATCH', action: 'kundali_layout_updated', resourceType: 'jyotisha_report', resourceId: String(updated._id), statusCode: 200,
    });
    return res.json(new ApiResponse(200, reportView(updated, available), 'Saved Kundali display layout updated.'));
  }

  const record = memoryStore.jyotishaReports.find((item) =>
    String(item._id) === String(req.params.id) && matchesJyotishaReportOwner(item, 'guest', req.guestSession._id)
  );
  if (!record) throw new ApiError(404, 'Saved Kundali not found.');
  record.chartLayout = chartLayout;
  record.input = { ...(record.input || {}), chartLayout };
  record.updatedAt = new Date().toISOString();
  persistLocalStore();
  await recordGuestActivity(req.guestSession, {
    method: 'PATCH', action: 'kundali_layout_updated', resourceType: 'jyotisha_report', resourceId: String(record._id), statusCode: 200,
  });
  return res.json(new ApiResponse(200, reportView(record, available), 'Saved Kundali display layout updated.'));
}));

export const deleteGuestJyotishaReport = asyncHandler(async (req, res) => withGuestWriteLock(req.guestSession, async () => {
  if (isMongoConnected()) {
    if (!validObjectId(req.params.id)) throw new ApiError(404, 'Saved Kundali not found.');
    requireMongoOwnerId(req.guestSession._id, 'guest session');
    const item = await JyotishaReport.findOneAndDelete({ _id: req.params.id, ...jyotishaReportOwnerMongoFilter('guest', req.guestSession._id) });
    if (!item) throw new ApiError(404, 'Saved Kundali not found.');
    await recordGuestActivity(req.guestSession, {
      method: 'DELETE', action: 'kundali_deleted', resourceType: 'jyotisha_report', resourceId: String(item._id), statusCode: 200,
    });
    return res.json(new ApiResponse(200, { id: String(item._id) }, 'Guest saved Kundali deleted.'));
  }
  const index = memoryStore.jyotishaReports.findIndex((record) =>
    String(record._id) === String(req.params.id) && matchesJyotishaReportOwner(record, 'guest', req.guestSession._id)
  );
  if (index < 0) throw new ApiError(404, 'Saved Kundali not found.');
  const [removed] = memoryStore.jyotishaReports.splice(index, 1);
  persistLocalStore();
  await recordGuestActivity(req.guestSession, {
    method: 'DELETE', action: 'kundali_deleted', resourceType: 'jyotisha_report', resourceId: String(removed._id), statusCode: 200,
  });
  return res.json(new ApiResponse(200, { id: removed._id }, 'Guest saved Kundali deleted.'));
}));

export const getMyJyotishaReports = asyncHandler(async (req, res) => {
  const { available } = await getAvailableFeatures(req.user);
  if (isMongoConnected()) requireMongoUserId(req.user.id);
  const recipientType = req.user.role === 'astrologer' ? 'astrologer' : 'user';
  const records = await getRecipientReportRecords(recipientType, req.user.id);
  const items = await buildRecipientReportList(records, available, recipientType, req.user.id);
  await recordUserReportActivity(req.user, { action: 'kundali_list_viewed', resourceType: 'jyotisha_reports' });
  return res.json(new ApiResponse(200, items));
});

export const getMyJyotishaReport = asyncHandler(async (req, res) => {
  const { available } = await getAvailableFeatures(req.user);
  if (isMongoConnected()) requireMongoUserId(req.user.id);
  const record = await findReportById(req.params.id);
  if (!record) throw new ApiError(404, 'Saved Kundali not found.');
  const recipientType = req.user.role === 'astrologer' ? 'astrologer' : 'user';
  const item = await getAssignedReportView(record, available, recipientType, req.user.id);
  await recordUserReportActivity(req.user, { action: 'kundali_opened', resourceType: 'jyotisha_report', resourceId: String(record._id) });
  return res.json(new ApiResponse(200, item));
});

export const updateMyJyotishaReportLayout = asyncHandler(async (req, res) => {
  const { available } = await getAvailableFeatures(req.user);
  const recipientType = req.user.role === 'astrologer' ? 'astrologer' : 'user';
  const { chartLayout } = req.body;
  if (isMongoConnected()) {
    if (!validObjectId(req.params.id)) throw new ApiError(404, 'Saved Kundali not found.');
    requireMongoUserId(req.user.id);
    const updated = await JyotishaReport.findOneAndUpdate(
      { _id: req.params.id, ...jyotishaReportOwnerMongoFilter(recipientType, req.user.id) },
      { $set: { chartLayout, 'input.chartLayout': chartLayout } },
      { new: true, runValidators: true },
    );
    if (!updated) throw new ApiError(404, 'Saved Kundali not found.');
    await recordUserReportActivity(req.user, {
      method: 'PATCH', action: 'kundali_layout_updated', resourceType: 'jyotisha_report', resourceId: String(updated._id),
    });
    return res.json(new ApiResponse(200, reportView(updated, available), 'Saved Kundali display layout updated.'));
  }

  const record = memoryStore.jyotishaReports.find((item) =>
    String(item._id) === String(req.params.id) && matchesJyotishaReportOwner(item, recipientType, req.user.id)
  );
  if (!record) throw new ApiError(404, 'Saved Kundali not found.');
  record.chartLayout = chartLayout;
  record.input = { ...(record.input || {}), chartLayout };
  record.updatedAt = new Date().toISOString();
  persistLocalStore();
  await recordUserReportActivity(req.user, {
    method: 'PATCH', action: 'kundali_layout_updated', resourceType: 'jyotisha_report', resourceId: String(record._id),
  });
  return res.json(new ApiResponse(200, reportView(record, available), 'Saved Kundali display layout updated.'));
});

export const deleteMyJyotishaReport = asyncHandler(async (req, res) => {
  if (isMongoConnected()) {
    if (!validObjectId(req.params.id)) throw new ApiError(404, 'Saved Kundali not found.');
    requireMongoUserId(req.user.id);
    const recipientType = req.user.role === 'astrologer' ? 'astrologer' : 'user';
    const item = await JyotishaReport.findOneAndDelete({ _id: req.params.id, ...jyotishaReportOwnerMongoFilter(recipientType, req.user.id) });
    if (!item) throw new ApiError(404, 'Saved Kundali not found.');
    return res.json(new ApiResponse(200, { id: String(item._id) }, 'Saved Kundali deleted.'));
  }

  const recipientType = req.user.role === 'astrologer' ? 'astrologer' : 'user';
  const index = memoryStore.jyotishaReports.findIndex((record) =>
    String(record._id) === String(req.params.id) && matchesJyotishaReportOwner(record, recipientType, req.user.id)
  );
  if (index < 0) throw new ApiError(404, 'Saved Kundali not found.');
  const [removed] = memoryStore.jyotishaReports.splice(index, 1);
  persistLocalStore();
  return res.json(new ApiResponse(200, { id: removed._id }, 'Saved Kundali deleted.'));
});

export const downloadMyJyotishaReportPdf = asyncHandler(async (req, res) => {
  const { config, available } = await getAvailableFeatures(req.user);
  if (isMongoConnected()) requireMongoUserId(req.user.id);
  const recipientType = req.user.role === 'astrologer' ? 'astrologer' : 'user';
  const record = await findReportById(req.params.id);
  if (!record) throw new ApiError(404, 'Saved Kundali not found.');
  if (!hasExclusiveJyotishaReportOwner(record)) throw new ApiError(404, 'Saved Kundali not found.');
  const assignment = await getJyotishaReportAssignment(record._id, recipientType, req.user.id);
  const owned = reportOwnedByRecipient(record, recipientType, req.user.id);
  if (!assignment && !config.isVisible) throw new ApiError(404, 'The Jyotisha calculator is currently not available.', [], 'MODULE_DISABLED');
  let template = null;
  let pdfContent;
  if (assignment) {
    assertJyotishaAssignmentUsable(assignment, 'download');
    template = await findPublishedJyotishaTemplate(assignment.templateId, assignment.templateVersion);
    if (!template || template.permissions?.canDownload === false) {
      throw new ApiError(403, 'The assigned report template does not allow PDF downloads.', [], 'TEMPLATE_DOWNLOAD_DISABLED');
    }
    const templateConfig = templatePayload(template);
    const allowed = new Set(templateConfig.pdfFields.filter((field) => assignment.downloadFields?.includes(field)));
    pdfContent = Object.fromEntries(Object.keys(JYOTISHA_PDF_CONTENT_DEFAULTS).map((key) => [key, allowed.has(key)]));
  } else {
    if (!owned) throw new ApiError(404, 'Saved Kundali not found.');
    if (!config.publicVisibility?.pdfDownload) throw new ApiError(403, 'PDF downloads are disabled by the Master Admin.', [], 'PDF_DOWNLOAD_DISABLED');
    pdfContent = config.pdfContent;
  }

  const language = req.query.language === undefined ? 'en_ne' : req.query.language;
  if (typeof language !== 'string' || !['en', 'ne', 'en_ne'].includes(language)) {
    throw new ApiError(400, 'Choose English, Nepali, or bilingual PDF language.', [], 'INVALID_PDF_LANGUAGE');
  }
  if (assignment && (!assignment.languages?.includes(language) || !template.languages?.includes(language))) {
    throw new ApiError(403, 'This language is not included in the assigned template and access grant.', [], 'REPORT_LANGUAGE_NOT_ASSIGNED');
  }

  const visibleReport = reportView(record, assignment ? (() => true) : available);
  const { buffer, includedFields, templateVersion } = await renderJyotishaReportPdf({
    reportView: visibleReport,
    pdfContent,
    language,
    template: template ? templatePayload(template) : null,
    strictFieldsOnly: Boolean(assignment),
  });
  if (!includedFields.length) throw new ApiError(409, 'No report fields are both enabled and available for this saved Kundali.', [], 'PDF_HAS_NO_ENABLED_FIELDS');

  if (assignment) await claimJyotishaAssignmentDownload(assignment);

  const downloadedAt = new Date();
  if (isMongoConnected()) {
    await JyotishaReportDownload.create({
      user: req.user.id,
      recipientCategory: recipientType,
      report: record._id,
      templateVersion,
      assignedTemplateId: assignment?.templateId || null,
      assignedTemplateVersion: assignment?.templateVersion || null,
      language,
      includedFields,
      status: 'success',
      downloadedAt,
    });
  } else {
    memoryStore.jyotishaReportDownloads.unshift({
      _id: `jydl_${randomUUID()}`,
      user: String(req.user.id),
      recipientCategory: recipientType,
      report: String(record._id),
      templateVersion,
      assignedTemplateId: assignment?.templateId || null,
      assignedTemplateVersion: assignment?.templateVersion || null,
      language,
      includedFields,
      status: 'success',
      downloadedAt: downloadedAt.toISOString(),
    });
    if (memoryStore.jyotishaReportDownloads.length > 1000) memoryStore.jyotishaReportDownloads.length = 1000;
    persistLocalStore();
  }
  await recordUserReportActivity(req.user, { action: 'report_pdf_downloaded', resourceType: 'jyotisha_report', resourceId: String(record._id) });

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

export const printMyJyotishaReportPdf = asyncHandler(async (req, res) => {
  const { config, available } = await getAvailableFeatures(req.user);
  if (isMongoConnected()) requireMongoUserId(req.user.id);
  const recipientType = req.user.role === 'astrologer' ? 'astrologer' : 'user';
  const record = await findReportById(req.params.id);
  if (!record) throw new ApiError(404, 'Saved Kundali not found.');
  if (!hasExclusiveJyotishaReportOwner(record)) throw new ApiError(404, 'Saved Kundali not found.');
  const assignment = await getJyotishaReportAssignment(record._id, recipientType, req.user.id);
  const owned = reportOwnedByRecipient(record, recipientType, req.user.id);
  if (!assignment && !config.isVisible) throw new ApiError(404, 'The Jyotisha calculator is currently not available.', [], 'MODULE_DISABLED');

  let template = null;
  let pdfContent;
  if (assignment) {
    assertJyotishaAssignmentUsable(assignment, 'print');
    template = await findPublishedJyotishaTemplate(assignment.templateId, assignment.templateVersion);
    if (!template || template.permissions?.canPrint !== true) {
      throw new ApiError(403, 'The assigned report template does not allow printing.', [], 'TEMPLATE_PRINT_DISABLED');
    }
    const templateConfig = templatePayload(template);
    const fields = assignedPrintFields(assignment, templateConfig);
    if (!fields.length) throw new ApiError(409, 'No report fields are both assigned and enabled for printing.', [], 'PDF_HAS_NO_ENABLED_FIELDS');
    pdfContent = pdfContentForFields(fields);
  } else {
    if (!owned) throw new ApiError(404, 'Saved Kundali not found.');
    if (!config.publicVisibility?.pdfDownload) throw new ApiError(403, 'PDF printing is disabled by the Master Admin.', [], 'PDF_PRINT_DISABLED');
    pdfContent = config.pdfContent;
  }

  const language = req.query.language === undefined ? 'en_ne' : req.query.language;
  if (typeof language !== 'string' || !['en', 'ne', 'en_ne'].includes(language)) {
    throw new ApiError(400, 'Choose English, Nepali, or bilingual PDF language.', [], 'INVALID_PDF_LANGUAGE');
  }
  if (assignment && (!assignment.languages?.includes(language) || !template.languages?.includes(language))) {
    throw new ApiError(403, 'This language is not included in the assigned template and access grant.', [], 'REPORT_LANGUAGE_NOT_ASSIGNED');
  }

  const visibleReport = reportView(record, assignment ? (() => true) : available);
  const { buffer, includedFields } = await renderJyotishaReportPdf({
    reportView: visibleReport,
    pdfContent,
    language,
    template: template ? templatePayload(template) : null,
    strictFieldsOnly: Boolean(assignment),
  });
  if (!includedFields.length) throw new ApiError(409, 'No report fields are both enabled and available for printing.', [], 'PDF_HAS_NO_ENABLED_FIELDS');
  return sendInlineJyotishaPdf(res, record._id, buffer);
});

export const downloadGuestJyotishaReportPdf = asyncHandler(async (req, res) => withGuestWriteLock(req.guestSession, async () => {
  const { config, available } = await getAvailableFeatures(null);
  let session;
  if (isMongoConnected()) {
    requireMongoOwnerId(req.guestSession._id, 'guest session');
    session = await GuestSession.findById(req.guestSession._id).select('_id publicId status expiresAt pdfAccess').lean();
  } else {
    session = memoryStore.guestSessions.find((item) => String(item._id) === String(req.guestSession._id));
  }
  if (!session) throw new ApiError(404, 'Guest session not found.', [], 'GUEST_SESSION_NOT_FOUND');
  const record = await findReportById(req.params.id);
  if (!record) throw new ApiError(404, 'Saved Kundali not found for this guest session.');
  if (!hasExclusiveJyotishaReportOwner(record)) throw new ApiError(404, 'Saved Kundali not found for this guest session.');
  const assignment = await getJyotishaReportAssignment(record._id, 'guest', req.guestSession._id);
  const owned = reportOwnedByRecipient(record, 'guest', req.guestSession._id);
  if (!assignment && !owned) throw new ApiError(404, 'Saved Kundali not found for this guest session.');
  if (!assignment && !config.isVisible) throw new ApiError(404, 'The Jyotisha calculator is currently not available.', [], 'MODULE_DISABLED');

  let template = null;
  let pdfContent;
  let grant = {};
  if (assignment) {
    assertJyotishaAssignmentUsable(assignment, 'download');
    template = await findPublishedJyotishaTemplate(assignment.templateId, assignment.templateVersion);
    if (!template || template.permissions?.canDownload === false) {
      throw new ApiError(403, 'The assigned report template does not allow PDF downloads.', [], 'TEMPLATE_DOWNLOAD_DISABLED');
    }
    const templateConfig = templatePayload(template);
    const allowed = new Set(templateConfig.pdfFields.filter((field) => assignment.downloadFields?.includes(field)));
    pdfContent = Object.fromEntries(Object.keys(JYOTISHA_PDF_CONTENT_DEFAULTS).map((key) => [key, allowed.has(key)]));
  } else {
    if (!config.publicVisibility?.pdfDownload) throw new ApiError(403, 'PDF downloads are disabled by the Master Admin.', [], 'PDF_DOWNLOAD_DISABLED');
    grant = session.pdfAccess || {};
    if (grant.enabled !== true) throw new ApiError(403, 'A Master Admin has not assigned PDF access to this guest session.', [], 'GUEST_PDF_NOT_ASSIGNED');
    if (grant.expiresAt) {
      const grantExpiresAt = new Date(grant.expiresAt).getTime();
      if (!Number.isFinite(grantExpiresAt) || grantExpiresAt <= Date.now()) {
        throw new ApiError(403, 'The assigned guest PDF access has expired.', [], 'GUEST_PDF_ACCESS_EXPIRED');
      }
    }
    const allowedFields = new Set(Array.isArray(grant.allowedFields) ? grant.allowedFields : []);
    pdfContent = Object.fromEntries(Object.entries(config.pdfContent || {}).map(([key, enabled]) => [key, enabled === true && allowedFields.has(key)]));
  }

  const language = req.query.language === undefined ? 'en_ne' : req.query.language;
  if (typeof language !== 'string' || !['en', 'ne', 'en_ne'].includes(language)) {
    throw new ApiError(400, 'Choose English, Nepali, or bilingual PDF language.', [], 'INVALID_PDF_LANGUAGE');
  }
  if (assignment && (!assignment.languages?.includes(language) || !template.languages?.includes(language))) {
    throw new ApiError(403, 'This language is not included in the assigned template and access grant.', [], 'REPORT_LANGUAGE_NOT_ASSIGNED');
  }

  const downloadLimit = Number.isInteger(grant.downloadLimit) && grant.downloadLimit > 0 ? grant.downloadLimit : null;
  if (!assignment && downloadLimit) {
    const downloadsUsed = isMongoConnected()
      ? await JyotishaReportDownload.countDocuments({ ownerType: 'guest', guestSession: req.guestSession._id, status: 'success' })
      : memoryStore.jyotishaReportDownloads.filter((item) => item.ownerType === 'guest' && String(item.guestSession) === String(req.guestSession._id) && item.status === 'success').length;
    if (downloadsUsed >= downloadLimit) throw new ApiError(403, 'This guest session has reached its assigned PDF download limit.', [], 'GUEST_PDF_DOWNLOAD_LIMIT_REACHED');
  }

  const visibleReport = reportView(record, assignment ? (() => true) : available);
  const { buffer, includedFields, templateVersion } = await renderJyotishaReportPdf({ reportView: visibleReport, pdfContent, language, template: template ? templatePayload(template) : null, strictFieldsOnly: Boolean(assignment) });
  if (!includedFields.length) throw new ApiError(409, 'No fields are both assigned to this guest and currently enabled for this Kundali.', [], 'PDF_HAS_NO_ENABLED_FIELDS');

  if (assignment) await claimJyotishaAssignmentDownload(assignment);

  const downloadedAt = new Date();
  if (isMongoConnected()) {
    await JyotishaReportDownload.create({
      ownerType: 'guest', guestSession: req.guestSession._id, guestPublicId: session.publicId,
      recipientCategory: 'guest', report: record._id, templateVersion,
      assignedTemplateId: assignment?.templateId || null,
      assignedTemplateVersion: assignment?.templateVersion || null,
      language, includedFields, status: 'success', downloadedAt,
    });
  } else {
    memoryStore.jyotishaReportDownloads.unshift({
      _id: `jydl_${randomUUID()}`, ownerType: 'guest', guestSession: String(req.guestSession._id),
      guestPublicId: session.publicId, recipientCategory: 'guest', report: String(record._id), templateVersion,
      assignedTemplateId: assignment?.templateId || null,
      assignedTemplateVersion: assignment?.templateVersion || null,
      language, includedFields,
      status: 'success', downloadedAt: downloadedAt.toISOString(),
    });
    if (memoryStore.jyotishaReportDownloads.length > 1000) memoryStore.jyotishaReportDownloads.length = 1000;
    persistLocalStore();
  }
  await recordGuestActivity(session, {
    method: 'GET', action: 'report_pdf_downloaded', resourceType: 'jyotisha_report', resourceId: String(record._id), statusCode: 200,
  });

  const safeReportId = String(record._id).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60) || 'saved';
  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="veda-dharma-kundali-${safeReportId}.pdf"`,
    'Content-Length': String(buffer.length),
    'Cache-Control': 'private, no-store, max-age=0',
    'X-Content-Type-Options': 'nosniff',
  });
  return res.status(200).send(buffer);
}));

export const printGuestJyotishaReportPdf = asyncHandler(async (req, res) => {
  const { config, available } = await getAvailableFeatures(null);
  const session = isMongoConnected()
    ? await GuestSession.findById(req.guestSession._id).select('_id publicId status expiresAt pdfAccess').lean()
    : memoryStore.guestSessions.find((item) => String(item._id) === String(req.guestSession._id));
  if (!session) throw new ApiError(404, 'Guest session not found.', [], 'GUEST_SESSION_NOT_FOUND');
  const record = await findReportById(req.params.id);
  if (!record) throw new ApiError(404, 'Saved Kundali not found for this guest session.');
  if (!hasExclusiveJyotishaReportOwner(record)) throw new ApiError(404, 'Saved Kundali not found for this guest session.');
  const assignment = await getJyotishaReportAssignment(record._id, 'guest', req.guestSession._id);
  const owned = reportOwnedByRecipient(record, 'guest', req.guestSession._id);
  if (!assignment && !owned) throw new ApiError(404, 'Saved Kundali not found for this guest session.');
  if (!assignment && !config.isVisible) throw new ApiError(404, 'The Jyotisha calculator is currently not available.', [], 'MODULE_DISABLED');

  let template = null;
  let pdfContent;
  if (assignment) {
    assertJyotishaAssignmentUsable(assignment, 'print');
    template = await findPublishedJyotishaTemplate(assignment.templateId, assignment.templateVersion);
    if (!template || template.permissions?.canPrint !== true) {
      throw new ApiError(403, 'The assigned report template does not allow printing.', [], 'TEMPLATE_PRINT_DISABLED');
    }
    const templateConfig = templatePayload(template);
    const fields = assignedPrintFields(assignment, templateConfig);
    if (!fields.length) throw new ApiError(409, 'No report fields are both assigned and enabled for printing.', [], 'PDF_HAS_NO_ENABLED_FIELDS');
    pdfContent = pdfContentForFields(fields);
  } else {
    if (!config.publicVisibility?.pdfDownload) throw new ApiError(403, 'PDF printing is disabled by the Master Admin.', [], 'PDF_PRINT_DISABLED');
    const grant = session.pdfAccess || {};
    if (grant.enabled !== true) throw new ApiError(403, 'A Master Admin has not assigned PDF access to this guest session.', [], 'GUEST_PDF_NOT_ASSIGNED');
    if (grant.expiresAt) {
      const grantExpiresAt = new Date(grant.expiresAt).getTime();
      if (!Number.isFinite(grantExpiresAt) || grantExpiresAt <= Date.now()) {
        throw new ApiError(403, 'The assigned guest PDF access has expired.', [], 'GUEST_PDF_ACCESS_EXPIRED');
      }
    }
    const allowedFields = new Set(Array.isArray(grant.allowedFields) ? grant.allowedFields : []);
    pdfContent = Object.fromEntries(Object.entries(config.pdfContent || {}).map(([key, enabled]) => [key, enabled === true && allowedFields.has(key)]));
  }

  const language = req.query.language === undefined ? 'en_ne' : req.query.language;
  if (typeof language !== 'string' || !['en', 'ne', 'en_ne'].includes(language)) {
    throw new ApiError(400, 'Choose English, Nepali, or bilingual PDF language.', [], 'INVALID_PDF_LANGUAGE');
  }
  if (assignment && (!assignment.languages?.includes(language) || !template.languages?.includes(language))) {
    throw new ApiError(403, 'This language is not included in the assigned template and access grant.', [], 'REPORT_LANGUAGE_NOT_ASSIGNED');
  }

  const visibleReport = reportView(record, assignment ? (() => true) : available);
  const { buffer, includedFields } = await renderJyotishaReportPdf({
    reportView: visibleReport,
    pdfContent,
    language,
    template: template ? templatePayload(template) : null,
    strictFieldsOnly: Boolean(assignment),
  });
  if (!includedFields.length) throw new ApiError(409, 'No report fields are both enabled and available for printing.', [], 'PDF_HAS_NO_ENABLED_FIELDS');
  return sendInlineJyotishaPdf(res, record._id, buffer);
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
    const ownerType = record.ownerType || (record.guestPublicId || record.guestSession ? 'guest' : 'user');
    return {
      id: String(record._id),
      ownerType,
      recipientCategory: record.recipientCategory || ownerType,
      userId: String(user?._id || record.user || ''),
      userName: user?.fullName || (ownerType === 'guest' ? 'Guest session' : 'Unknown account'),
      userEmail: user?.email || '',
      guestId: String(record.guestPublicId || ''),
      reportId: String(record.report || ''),
      templateVersion: record.templateVersion,
      assignedTemplateId: record.assignedTemplateId || '',
      assignedTemplateVersion: record.assignedTemplateVersion || null,
      language: record.language,
      includedFields: Array.isArray(record.includedFields) ? record.includedFields : [],
      status: record.status,
      downloadedAt: record.downloadedAt,
    };
  });
  return res.json(new ApiResponse(200, { items, limit: 100 }));
});
