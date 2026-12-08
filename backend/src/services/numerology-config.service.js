import { isMongoConnected } from '../config/db.js';
import { NumerologyConfig } from '../models/index.js';
import { getDefaultNumerologyConfig } from './numerology.service.js';
import { memoryStore } from '../utils/seedData.js';
import { persistLocalStore } from '../utils/localStore.js';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const CONTENT_FIELDS = ['qualities', 'sadhanaAdvice', 'careerReflection', 'financialReflection'];

const validLetterMap = (map) => map && typeof map === 'object' && !Array.isArray(map) &&
  Object.keys(map).length === LETTERS.length && LETTERS.every((letter) => Number.isInteger(map[letter]) && map[letter] >= 1 && map[letter] <= 9);

const cleanContent = (content, defaults) => {
  const result = { ...defaults };
  if (!content || typeof content !== 'object' || Array.isArray(content)) return result;
  for (const [number, fields] of Object.entries(content)) {
    if (!/^[1-9]$/.test(number) || !fields || typeof fields !== 'object' || Array.isArray(fields)) continue;
    result[number] = { ...result[number] };
    for (const field of CONTENT_FIELDS) {
      const value = fields[field];
      if (typeof value === 'string' && value.length <= 1000) result[number][field] = value;
    }
  }
  return result;
};

export const normalizeNumerologyConfig = (source = {}) => {
  const defaults = getDefaultNumerologyConfig();
  const config = {
    ...defaults,
    isVisible: typeof source.isVisible === 'boolean' ? source.isVisible : defaults.isVisible,
    advancedVisible: typeof source.advancedVisible === 'boolean' ? source.advancedVisible : defaults.advancedVisible,
    displayPrice: source.displayPrice === null || source.displayPrice === undefined
      ? null
      : Number.isFinite(Number(source.displayPrice)) && Number(source.displayPrice) >= 0 ? Number(source.displayPrice) : null,
    currency: ['AED', 'USD', 'INR', 'NPR'].includes(source.currency) ? source.currency : defaults.currency,
    conventionId: source.conventionId === 'admin_custom_v1' ? 'admin_custom_v1' : 'fixed_chaldean_v1',
    conventionLabel: source.conventionId === 'admin_custom_v1' && typeof source.conventionLabel === 'string' && source.conventionLabel.trim().length <= 80 && source.conventionLabel.trim()
      ? source.conventionLabel.trim()
      : defaults.conventionLabel,
    letterValues: validLetterMap(source.letterValues) ? { ...source.letterValues } : defaults.letterValues,
    numberContent: cleanContent(source.numberContent, defaults.numberContent),
  };
  delete config.configKey;
  if (config.conventionId === 'admin_custom_v1' && !validLetterMap(config.letterValues)) {
    config.conventionId = 'fixed_chaldean_v1';
    config.conventionLabel = defaults.conventionLabel;
    config.letterValues = defaults.letterValues;
  }
  return config;
};

const toPlain = (value) => value?.toObject ? value.toObject() : value || {};

export const getNumerologyConfig = async () => {
  if (isMongoConnected()) {
    const stored = await NumerologyConfig.findOne({ configKey: 'default' });
    return normalizeNumerologyConfig(toPlain(stored));
  }
  const stored = memoryStore.numerologyConfigs.find((item) => item.configKey === 'default');
  return normalizeNumerologyConfig(stored);
};

export const updateNumerologyConfig = async (patch, updatedBy) => {
  const current = await getNumerologyConfig();
  const next = normalizeNumerologyConfig({ ...current, ...patch });
  if (next.conventionId === 'admin_custom_v1' && (!next.conventionLabel || !validLetterMap(next.letterValues))) {
    const error = new Error('An admin-configured convention requires a label and complete A–Z map.');
    error.statusCode = 400;
    throw error;
  }

  if (isMongoConnected()) {
    const saved = await NumerologyConfig.findOneAndUpdate(
      { configKey: 'default' },
      { $set: { ...next, configKey: 'default', updatedBy } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );
    return normalizeNumerologyConfig(toPlain(saved));
  }

  const timestamp = new Date().toISOString();
  const existingIndex = memoryStore.numerologyConfigs.findIndex((item) => item.configKey === 'default');
  const saved = { ...next, configKey: 'default', updatedBy: String(updatedBy), updatedAt: timestamp };
  if (existingIndex >= 0) memoryStore.numerologyConfigs[existingIndex] = saved;
  else memoryStore.numerologyConfigs.push(saved);
  persistLocalStore();
  return normalizeNumerologyConfig(saved);
};

export const getPublicNumerologySettings = async () => {
  const config = await getNumerologyConfig();
  return {
    isVisible: config.isVisible,
    advancedVisible: config.advancedVisible,
    displayPrice: config.displayPrice,
    currency: config.currency,
    checkoutEnabled: false,
    conventionId: config.conventionId,
    conventionLabel: config.conventionLabel,
  };
};
