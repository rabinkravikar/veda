import { isMongoConnected } from '../config/db.js';
import { JyotishaConfig } from '../models/index.js';
import { memoryStore } from '../utils/seedData.js';
import { persistLocalStore } from '../utils/localStore.js';
import { createJyotishaReportCapabilitySnapshot } from '../../../shared/jyotisha-report-capabilities.js';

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
  introductoryInterpretation: 'Calculated chart facts summary (non-AI)',
  d1Chart: 'D1 Rashi chart',
  d9Chart: 'D9 Navamsha chart',
  d10Chart: 'D10 Dashamsha chart',
  extendedVargas: 'Additional local vargas (D2, D3, D4, D7, D12, D16, D20, D24, D27, D30, D40, D45, D60)',
  ashtakavarga: 'Ashtakavarga (numeric BAV/SAV only)',
  vimshottariDasha: 'Vimshottari timing; Yogini/Ashtottari numeric facts and Antardasha lengths; BPHS Chara Dasha sign order only · local approximation',
  currentTransits: 'Current transit positions',
  bhavaAndGrahaDrishti: 'Whole-sign Bhava and Parashari Graha Drishti',
});

export const JYOTISHA_PDF_CONTENT_DEFAULTS = Object.freeze({
  birthName: true, birthGender: false, birthDateAd: true, birthDateBs: true, birthTime: true, birthCountry: true, birthPlace: true,
  latitude: true, longitude: true, timezone: true, calculationMethod: true, ayanamsha: true, reportDate: true, reportId: true,
  lagna: true, moonSign: true, moonNakshatra: true,
  chartD1: true, chartD2: true, chartD3: true, chartD4: true, chartD7: true, chartD9: true, chartD10: true,
  chartD12: true, chartD16: true, chartD20: true, chartD24: true, chartD27: true, chartD30: true, chartD40: true, chartD45: true, chartD60: true,
  planetaryLongitude: true, planetarySign: true, planetaryDegree: true, planetaryHouse: true, planetaryNakshatra: true,
  planetaryPada: true, planetaryMotionDirection: true, planetaryDailyMotion: true,
  planetaryDignity: false,
  planetaryCombustion: false,
  charaKarakas: false,
  vimshottariDasha: true, charaDashaSequence: true, ashtottariDasha: false, ashtakavarga: true, currentTransits: true, transitNatalSameSign: true, introductoryInterpretation: true,
});

export const JYOTISHA_PDF_CONTENT_LABELS = Object.freeze({
  birthName: 'Name', birthGender: 'Optional gender · user-provided metadata only (off by default)', birthDateAd: 'Birth date · Gregorian / AD', birthDateBs: 'Birth date · Bikram Sambat / BS',
  birthTime: 'Local birth time', birthCountry: 'Country', birthPlace: 'Birthplace', latitude: 'Latitude', longitude: 'Longitude',
  timezone: 'IANA timezone', calculationMethod: 'Calculation method', ayanamsha: 'Ayanamsha', reportDate: 'Report date', reportId: 'Saved report ID',
  lagna: 'Lagna and returned Nakshatra / Pada', moonSign: 'Moon sign', moonNakshatra: 'Moon Nakshatra / Pada',
  chartD1: 'D1 Rashi', chartD2: 'D2 Hora', chartD3: 'D3 Drekkana', chartD4: 'D4 Chaturthansha', chartD7: 'D7 Saptamansha',
  chartD9: 'D9 Navamsha', chartD10: 'D10 Dashamsha', chartD12: 'D12 Dwadashansha', chartD16: 'D16 Shodashansha',
  chartD20: 'D20 Vimshamsha', chartD24: 'D24 Chaturvimshamsha', chartD27: 'D27 Saptavimshamsha', chartD30: 'D30 Trimshamsha',
  chartD40: 'D40 Khavedamsha', chartD45: 'D45 Akshavedamsha', chartD60: 'D60 Shashtiamsha',
  planetaryLongitude: 'Sidereal longitude', planetarySign: 'Rashi / sign', planetaryDegree: 'Degree in sign',
  planetaryHouse: 'Whole-sign house (when returned)', planetaryNakshatra: 'Nakshatra', planetaryPada: 'Pada',
  planetaryMotionDirection: 'Motion direction estimate', planetaryDailyMotion: 'Daily motion estimate (°/day) · natal and transits',
  planetaryDignity: 'Limited seven-graha sign / degree category · BPHS Chapter 3, verses 49–54',
  planetaryCombustion: 'Sun-relative status only · BPHS Chapter 92, verse 2; no strength or prediction interpretation',
  charaKarakas: 'Jaimini Chara Karakas · numeric role, sign, degree, and available house; optional BPHS dignity category when selected',
  charaDashaSequence: 'BPHS Chara Dasha · 12-sign order only; no period years, dates, or predictions',
  vimshottariDasha: 'Returned Vimshottari timeline and Yogini/Ashtottari numeric sequence, balance, and Antardasha lengths',
  ashtottariDasha: 'Ashtottari numeric birth balance and Antardasha lengths · optional field',
  ashtakavarga: 'Numeric Ashtakavarga (BAV / SAV)',
  currentTransits: 'Returned transit snapshot (speed also requires daily-motion selection)',
  transitNatalSameSign: 'Validated same-sign natal/transit facts (requires D1 and current transits)',
  introductoryInterpretation: 'Calculated chart facts summary (non-AI)',
});

export const JYOTISHA_PUBLIC_VISIBILITY_DEFAULTS = Object.freeze({
  interactiveExplorer: true, reportPreview: true, pdfDownload: true, astrologerOption: true,
});

export const JYOTISHA_PUBLIC_VISIBILITY_LABELS = Object.freeze({
  interactiveExplorer: 'Interactive chart explorer', reportPreview: 'Jyotisha report preview',
  pdfDownload: 'Download / save as PDF', astrologerOption: 'Astrologer directory option',
});

const normalizeBooleanOptions = (source, defaults) => Object.fromEntries(
  Object.entries(defaults).map(([key, fallback]) => [key, typeof source?.[key] === 'boolean' ? source[key] : fallback])
);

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
    pdfContent: normalizeBooleanOptions(source.pdfContent, JYOTISHA_PDF_CONTENT_DEFAULTS),
    publicVisibility: normalizeBooleanOptions(source.publicVisibility, JYOTISHA_PUBLIC_VISIBILITY_DEFAULTS),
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
    pdfContent: { ...current.pdfContent, ...(patch.pdfContent || {}) },
    publicVisibility: { ...current.publicVisibility, ...(patch.publicVisibility || {}) },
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
    pdfContent: config.pdfContent,
    publicVisibility: config.publicVisibility,
    featureLabels: JYOTISHA_FEATURE_LABELS,
    reportCapabilitySnapshot: createJyotishaReportCapabilitySnapshot(),
    checkoutEnabled: false,
    note: 'A setting can assign a feature as free or paid but does not create membership or grant access. Paid fields require existing payment-verified entitlement. This local calculator has separate accuracy and scope limitations.',
  };
};
