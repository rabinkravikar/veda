import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import { isMongoConnected } from '../config/db.js';
import { canAccessContent } from '../services/access.service.js';
import { calculateVedicNumerology, createAdvancedNumerologyReport, getDefaultNumerologyConfig } from '../services/numerology.service.js';
import { getNumerologyConfig, getPublicNumerologySettings, updateNumerologyConfig } from '../services/numerology-config.service.js';
import { NumerologyReport } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { memoryStore } from '../utils/seedData.js';
import { persistLocalStore } from '../utils/localStore.js';

export const getNumerologySettings = asyncHandler(async (_req, res) => {
  return res.json(new ApiResponse(200, await getPublicNumerologySettings()));
});

export const getAdminNumerologySettings = asyncHandler(async (_req, res) => {
  return res.json(new ApiResponse(200, await getNumerologyConfig()));
});

export const patchAdminNumerologySettings = asyncHandler(async (req, res) => {
  const patch = req.body || {};
  const current = await getNumerologyConfig();
  const nextConvention = patch.conventionId || current.conventionId;
  const nextLabel = patch.conventionLabel ?? current.conventionLabel;
  const nextMap = patch.letterValues || current.letterValues;
  if (nextConvention === 'admin_custom_v1' && (!nextLabel?.trim() || nextLabel.trim() === getDefaultNumerologyConfig().conventionLabel || Object.keys(nextMap || {}).length !== 26)) {
    throw new ApiError(400, 'Choose a label and provide values for every A–Z letter before using the custom convention.');
  }
  const saved = await updateNumerologyConfig(patch, req.user.id);
  return res.json(new ApiResponse(200, saved, 'Numerology display and calculation settings saved. These settings do not grant premium access or enable checkout.'));
});

const requireMongoUserId = (userId) => {
  if (!mongoose.isValidObjectId(userId)) throw new ApiError(400, 'The authenticated account ID is not a valid MongoDB user ID.');
};

const hasAdvancedNumerologyAccess = (user) => canAccessContent({ accessPolicy: { anyOf: ['premium'] } }, user);

const reportDocument = (document) => document?.toObject ? document.toObject() : document;

export const createMyNumerologyReport = asyncHandler(async (req, res) => {
  const { reportType = 'basic', fullName = '', dateOfBirth, comparisonDateOfBirth = '', methodId = 'site_default' } = req.body;
  const config = await getNumerologyConfig();
  if (!config.isVisible || (reportType === 'advanced' && !config.advancedVisible)) {
    throw new ApiError(404, 'The requested numerology feature is currently unavailable.', [], 'FEATURE_UNAVAILABLE');
  }
  if (reportType === 'advanced') {
    const entitled = await canAccessContent({ accessPolicy: { anyOf: ['premium'] } }, req.user);
    if (!entitled) {
      throw new ApiError(403, 'Advanced numerology requires an active, payment-verified membership with the premium access tag.', [], 'ENTITLEMENT_REQUIRED');
    }
  }

  const input = { fullName, dateOfBirth, comparisonDateOfBirth, methodId };
  const basic = calculateVedicNumerology(input, config);
  const advanced = reportType === 'advanced' ? createAdvancedNumerologyReport(basic) : null;
  const report = {
    reportType,
    title: `${fullName.trim() ? `${fullName.trim()} · ` : 'Birth numbers · '}${dateOfBirth}`,
    input,
    basic,
    advanced,
    conventionId: basic.conventions.conventionId,
    conventionLabel: basic.conventions.title,
  };

  if (isMongoConnected()) {
    requireMongoUserId(req.user.id);
    const created = await NumerologyReport.create({ user: req.user.id, ...report });
    return res.status(201).json(new ApiResponse(201, reportDocument(created), 'Numerology report saved to your account.'));
  }

  const timestamp = new Date().toISOString();
  const created = {
    _id: `num_${randomUUID()}`,
    user: String(req.user.id),
    ...report,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  memoryStore.numerologyReports.unshift(created);
  persistLocalStore();
  return res.status(201).json(new ApiResponse(201, created, 'Numerology report saved to your account.'));
});

export const getMyNumerologyReports = asyncHandler(async (req, res) => {
  const config = await getNumerologyConfig();
  if (!config.isVisible) throw new ApiError(404, 'Numerology is currently unavailable.', [], 'FEATURE_UNAVAILABLE');
  const canReadAdvanced = config.advancedVisible && await hasAdvancedNumerologyAccess(req.user);
  if (isMongoConnected()) {
    requireMongoUserId(req.user.id);
    const query = { user: req.user.id, ...(!canReadAdvanced ? { reportType: { $ne: 'advanced' } } : {}) };
    const items = await NumerologyReport.find(query).sort({ createdAt: -1 }).limit(100);
    return res.json(new ApiResponse(200, items));
  }
  const items = memoryStore.numerologyReports
    .filter((item) => String(item.user) === String(req.user.id))
    .filter((item) => item.reportType !== 'advanced' || canReadAdvanced)
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    .slice(0, 100);
  return res.json(new ApiResponse(200, items));
});

export const getMyNumerologyReport = asyncHandler(async (req, res) => {
  const config = await getNumerologyConfig();
  if (!config.isVisible) throw new ApiError(404, 'Numerology is currently unavailable.', [], 'FEATURE_UNAVAILABLE');
  if (isMongoConnected()) {
    if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(404, 'Numerology report not found.');
    requireMongoUserId(req.user.id);
    const item = await NumerologyReport.findOne({ _id: req.params.id, user: req.user.id });
    if (!item || (item.reportType === 'advanced' && (!config.advancedVisible || !(await hasAdvancedNumerologyAccess(req.user))))) {
      throw new ApiError(404, 'Numerology report not found.');
    }
    return res.json(new ApiResponse(200, item));
  }
  const item = memoryStore.numerologyReports.find((record) => String(record._id) === String(req.params.id) && String(record.user) === String(req.user.id));
  if (!item || (item.reportType === 'advanced' && (!config.advancedVisible || !(await hasAdvancedNumerologyAccess(req.user))))) {
    throw new ApiError(404, 'Numerology report not found.');
  }
  return res.json(new ApiResponse(200, item));
});

export const deleteMyNumerologyReport = asyncHandler(async (req, res) => {
  if (isMongoConnected()) {
    if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(404, 'Numerology report not found.');
    requireMongoUserId(req.user.id);
    const item = await NumerologyReport.findOneAndDelete({ _id: req.params.id, user: req.user.id });
    if (!item) throw new ApiError(404, 'Numerology report not found.');
    return res.json(new ApiResponse(200, { id: String(item._id) }, 'Numerology report deleted.'));
  }
  const index = memoryStore.numerologyReports.findIndex((record) => String(record._id) === String(req.params.id) && String(record.user) === String(req.user.id));
  if (index === -1) throw new ApiError(404, 'Numerology report not found.');
  const [removed] = memoryStore.numerologyReports.splice(index, 1);
  persistLocalStore();
  return res.json(new ApiResponse(200, { id: removed._id }, 'Numerology report deleted.'));
});
