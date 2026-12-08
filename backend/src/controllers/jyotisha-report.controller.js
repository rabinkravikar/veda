import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import { isMongoConnected } from '../config/db.js';
import { canAccessContent } from '../services/access.service.js';
import { calculateVedicKundali } from '../services/jyotisha.service.js';
import { getJyotishaConfig } from '../services/jyotisha-config.service.js';
import { JyotishaReport } from '../models/index.js';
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
  return {
    _id: plain._id,
    user: String(plain.user),
    title: plain.title,
    input: plain.input,
    chartLayout: plain.chartLayout,
    engine: plain.engine,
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

  const existingCount = isMongoConnected()
    ? await JyotishaReport.countDocuments({ user: req.user.id })
    : memoryStore.jyotishaReports.filter((record) => String(record.user) === String(req.user.id)).length;
  if (existingCount >= 100) throw new ApiError(409, 'You have reached the limit of 100 saved Kundalis. Delete an older chart before saving another.');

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

  const saved = {
    title: `${req.body.name?.trim() ? `${req.body.name.trim()} · ` : 'Kundali · '}${chartDateLabel}`.slice(0, 160),
    input: { ...req.body },
    chartLayout: req.body.chartLayout || 'north_indian',
    engine: calculated.engine,
    featureData: savedFeatureData,
  };

  if (isMongoConnected()) {
    requireMongoUserId(req.user.id);
    const created = await JyotishaReport.create({ user: req.user.id, ...saved });
    return res.status(201).json(new ApiResponse(201, reportView(created, available), 'Kundali recalculated and saved to your account.'));
  }

  const timestamp = new Date().toISOString();
  const created = {
    _id: `jy_${randomUUID()}`,
    user: String(req.user.id),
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
