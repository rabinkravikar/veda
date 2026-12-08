import { isMongoConnected } from '../config/db.js';
import { JyotishaConfig } from '../models/index.js';
import { memoryStore } from '../utils/seedData.js';
import { persistLocalStore } from '../utils/localStore.js';

export const JYOTISHA_FEATURES = Object.freeze({
  basicKundali: 'free',
  basicPlanetaryPositions: 'free',
  introductoryInterpretation: 'free',
  d1Chart: 'free',
  d9Chart: 'paid',
  d10Chart: 'paid',
  extendedVargas: 'paid',
  ashtakavarga: 'paid',
  vimshottariDasha: 'paid',
  currentTransits: 'paid',
  bhavaAndGrahaDrishti: 'paid',
});

export const JYOTISHA_FEATURE_LABELS = Object.freeze({
  basicKundali: 'Basic Kundali summary',
  basicPlanetaryPositions: 'Basic planetary positions, Rashi, Nakshatra, and local daily-motion estimate',
  introductoryInterpretation: 'Introductory interpretation',
  d1Chart: 'D1 Rashi chart',
  d9Chart: 'D9 Navamsha chart',
  d10Chart: 'D10 Dashamsha chart',
  extendedVargas: 'Additional local vargas (D2, D3, D4, D7, D12, D16, D20, D24, D27, D30, D40, D45, D60)',
  ashtakavarga: 'Ashtakavarga (numeric BAV/SAV only)',
  vimshottariDasha: 'Vimshottari Maha/Antar/Pratyantar Dasha',
  currentTransits: 'Current transit positions',
  bhavaAndGrahaDrishti: 'Whole-sign Bhava and Parashari Graha Drishti',
});

export const normalizeJyotishaConfig = (source = {}) => {
  const featureAccess = {};
  for (const [feature, fallback] of Object.entries(JYOTISHA_FEATURES)) {
    const configured = source.featureAccess?.[feature];
    featureAccess[feature] = ['free', 'paid', 'disabled'].includes(configured) ? configured : fallback;
  }
  return {
    configKey: 'default',
    isVisible: typeof source.isVisible === 'boolean' ? source.isVisible : true,
    featureAccess,
  };
};

const toPlain = (value) => value?.toObject ? value.toObject() : value || {};

export const getJyotishaConfig = async () => {
  if (isMongoConnected()) {
    const stored = await JyotishaConfig.findOne({ configKey: 'default' });
    return normalizeJyotishaConfig(toPlain(stored));
  }
  const stored = memoryStore.jyotishaConfigs.find((item) => item.configKey === 'default');
  return normalizeJyotishaConfig(stored);
};

export const updateJyotishaConfig = async (patch, updatedBy) => {
  const current = await getJyotishaConfig();
  const next = normalizeJyotishaConfig({
    ...current,
    ...patch,
    featureAccess: { ...current.featureAccess, ...(patch.featureAccess || {}) },
  });
  if (isMongoConnected()) {
    const saved = await JyotishaConfig.findOneAndUpdate(
      { configKey: 'default' },
      { $set: { ...next, updatedBy } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );
    return normalizeJyotishaConfig(toPlain(saved));
  }

  const saved = {
    ...next,
    updatedBy: String(updatedBy || ''),
    updatedAt: new Date().toISOString(),
  };
  const index = memoryStore.jyotishaConfigs.findIndex((item) => item.configKey === 'default');
  if (index >= 0) memoryStore.jyotishaConfigs[index] = saved;
  else memoryStore.jyotishaConfigs.push(saved);
  persistLocalStore();
  return normalizeJyotishaConfig(saved);
};

export const getPublicJyotishaSettings = async () => {
  const config = await getJyotishaConfig();
  return {
    isVisible: config.isVisible,
    featureAccess: config.featureAccess,
    featureLabels: JYOTISHA_FEATURE_LABELS,
    checkoutEnabled: false,
    note: 'A setting can assign a feature as free or paid but does not create membership or grant access. Paid fields require existing payment-verified entitlement. This local calculator has separate accuracy and scope limitations.',
  };
};
