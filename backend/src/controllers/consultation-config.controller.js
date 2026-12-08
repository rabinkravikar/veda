import { isMongoConnected } from '../config/db.js';
import { CONSULTATION_CATEGORIES, ConsultationConfig, PanditProfile, User } from '../models/index.js';
import { memoryStore } from '../utils/seedData.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { persistLocalStore } from '../utils/localStore.js';

const blankConfig = () => ({
  configKey: 'default',
  checkoutEnabled: false,
  categories: CONSULTATION_CATEGORIES.map((key) => ({
    key, amount: null, currency: 'AED', durationMinutes: null,
    acceptingRequests: false, eligiblePractitioners: [],
  })),
});
const validId = (value) => /^[0-9a-fA-F]{24}$/.test(String(value || ''));

export const getConsultationSettings = asyncHandler(async (_req, res) => {
  let config;
  if (isMongoConnected()) {
    config = await ConsultationConfig.findOne({ configKey: 'default' }).lean();
  } else {
    config = memoryStore.consultationConfigs.find((item) => item.configKey === 'default');
  }
  const result = config || blankConfig();
  return res.json(new ApiResponse(200, { ...result, checkoutEnabled: false }));
});

const getVerifiedSpecialist = async (id) => {
  if (isMongoConnected()) {
    if (!validId(id)) return null;
    const profile = await PanditProfile.findById(id).select('_id user practitionerType verificationStatus').lean();
    if (!profile || profile.verificationStatus !== 'verified' || !profile.user || !['astrologer', 'numerologist'].includes(profile.practitionerType)) return null;
    const account = await User.findById(profile.user).select('role').lean();
    return account && account.role === profile.practitionerType ? profile : null;
  }
  const profile = memoryStore.pandits.find((item) => String(item._id) === String(id));
  const user = profile && memoryStore.users.find((item) => String(item._id) === String(profile.user || profile.userId));
  return profile && profile.verificationStatus === 'verified' && ['astrologer', 'numerologist'].includes(profile.practitionerType) && user?.role === profile.practitionerType ? profile : null;
};

export const updateConsultationSettings = asyncHandler(async (req, res) => {
  const input = req.body?.categories;
  if (!Array.isArray(input) || input.length !== CONSULTATION_CATEGORIES.length) {
    throw new ApiError(400, 'Provide one configuration for every supported consultation category.');
  }
  const seen = new Set();
  const normalized = [];
  for (const item of input) {
    if (!item || !CONSULTATION_CATEGORIES.includes(item.key) || seen.has(item.key)) throw new ApiError(400, 'Consultation category keys must be unique and supported.');
    seen.add(item.key);
    if (item.amount !== null && (!Number.isFinite(Number(item.amount)) || Number(item.amount) < 0)) throw new ApiError(400, `A non-negative fee or blank fee is required for ${item.key}.`);
    if (!['AED', 'USD', 'INR', 'NPR'].includes(item.currency)) throw new ApiError(400, `Unsupported fee currency for ${item.key}.`);
    if (item.durationMinutes !== null && (!Number.isInteger(Number(item.durationMinutes)) || Number(item.durationMinutes) < 1 || Number(item.durationMinutes) > 240)) throw new ApiError(400, `Duration for ${item.key} must be from 1 to 240 minutes, or blank.`);
    if (typeof item.acceptingRequests !== 'boolean' || !Array.isArray(item.eligiblePractitioners)) throw new ApiError(400, `Availability and eligible practitioners are required for ${item.key}.`);
    const eligiblePractitioners = [...new Set(item.eligiblePractitioners.map(String))];
    for (const profileId of eligiblePractitioners) {
      const profile = await getVerifiedSpecialist(profileId);
      if (!profile) throw new ApiError(409, `Only an existing verified astrologer/numerologist account can be eligible (${profileId}).`);
      if (item.key === 'numerology' && profile.practitionerType !== 'numerologist') throw new ApiError(409, 'The Numerology category can only list a verified numerologist.');
      if (item.key !== 'numerology' && profile.practitionerType !== 'astrologer') throw new ApiError(409, `The ${item.key} category can only list a verified astrologer.`);
    }
    if (item.acceptingRequests && (item.amount === null || item.durationMinutes === null || eligiblePractitioners.length === 0)) {
      throw new ApiError(409, `Enable ${item.key} only after configuring its fee, duration, and at least one verified eligible specialist.`);
    }
    normalized.push({
      key: item.key,
      amount: item.amount === null ? null : Number(item.amount),
      currency: item.currency,
      durationMinutes: item.durationMinutes === null ? null : Number(item.durationMinutes),
      acceptingRequests: item.acceptingRequests,
      eligiblePractitioners,
    });
  }
  if (seen.size !== CONSULTATION_CATEGORIES.length) throw new ApiError(400, 'Every consultation category must appear exactly once.');
  const saved = { configKey: 'default', categories: normalized, checkoutEnabled: false, updatedAt: new Date().toISOString() };
  if (isMongoConnected()) {
    const document = await ConsultationConfig.findOneAndUpdate(
      { configKey: 'default' }, { $set: { categories: normalized, checkoutEnabled: false } },
      { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true }
    ).lean();
    return res.json(new ApiResponse(200, { ...document, checkoutEnabled: false }, 'Consultation service settings saved. Checkout remains disabled until a payment provider is verified.'));
  }
  const index = memoryStore.consultationConfigs.findIndex((item) => item.configKey === 'default');
  if (index >= 0) memoryStore.consultationConfigs[index] = { ...memoryStore.consultationConfigs[index], ...saved };
  else memoryStore.consultationConfigs.push(saved);
  persistLocalStore();
  return res.json(new ApiResponse(200, { ...saved, checkoutEnabled: false }, 'Consultation service settings saved. Checkout remains disabled until a payment provider is verified.'));
});
