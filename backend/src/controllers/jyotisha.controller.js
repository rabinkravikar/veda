import { canAccessContent } from '../services/access.service.js';
import { calculateVedicKundali } from '../services/jyotisha.service.js';
import {
  getJyotishaConfig,
  getPublicJyotishaSettings,
  JYOTISHA_FEATURE_LABELS,
  JYOTISHA_PDF_CONTENT_LABELS,
  JYOTISHA_PUBLIC_VISIBILITY_LABELS,
  updateJyotishaConfig,
} from '../services/jyotisha-config.service.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { createJyotishaReportCapabilitySnapshot } from '../../../shared/jyotisha-report-capabilities.js';

const premiumPolicy = { accessPolicy: { anyOf: ['premium'] } };

const getFeatureAccess = (config, premiumEntitled) => Object.fromEntries(
  Object.entries(config.featureAccess).map(([feature, assignment]) => {
    const available = assignment === 'free' || (assignment === 'paid' && premiumEntitled);
    return [feature, {
      label: JYOTISHA_FEATURE_LABELS[feature],
      assignment,
      available,
      authenticationRequired: assignment === 'paid' && !premiumEntitled,
      entitlement: assignment === 'paid' ? 'active payment-verified premium membership' : null,
    }];
  })
);

export const getJyotishaSettings = asyncHandler(async (_req, res) => {
  return res.json(new ApiResponse(200, await getPublicJyotishaSettings()));
});

export const getJyotishaAccess = asyncHandler(async (req, res) => {
  const config = await getJyotishaConfig();
  const premiumEntitled = Boolean(req.user && await canAccessContent(premiumPolicy, req.user));
  return res.json(new ApiResponse(200, {
    isVisible: config.isVisible,
    features: getFeatureAccess(config, premiumEntitled),
    premiumPredictionOutlooks: {
      available: premiumEntitled,
      requiredEntitlement: 'premium',
    },
    reportCapabilitySnapshot: createJyotishaReportCapabilitySnapshot(),
    checkoutEnabled: false,
    note: 'A configured paid assignment never creates access by itself; only an active, payment-verified membership with the required tag can unlock it.',
  }));
});

export const postCalculateJyotisha = asyncHandler(async (req, res) => {
  const config = await getJyotishaConfig();
  if (!config.isVisible) throw new ApiError(404, 'The Jyotisha calculator is currently not available.', [], 'MODULE_DISABLED');

  const premiumEntitled = Boolean(req.user && await canAccessContent(premiumPolicy, req.user));
  const featureAccess = getFeatureAccess(config, premiumEntitled);
  if (!featureAccess.basicKundali.available) {
    const message = featureAccess.basicKundali.assignment === 'disabled'
      ? 'Basic Kundali calculation is disabled by the master admin.'
      : 'Basic Kundali calculation requires an active, payment-verified premium membership. Checkout is not configured.';
    throw new ApiError(403, message, [], featureAccess.basicKundali.assignment === 'paid' ? 'ENTITLEMENT_REQUIRED' : 'FEATURE_DISABLED');
  }

  let calculated;
  try {
    calculated = calculateVedicKundali(req.body);
  } catch (error) {
    throw new ApiError(400, error.message, [], 'INVALID_BIRTH_DETAILS');
  }

  const source = calculated.featureData;
  const featureData = {};
  const visible = (feature) => featureAccess[feature]?.available === true;
  if (visible('basicKundali')) featureData.birthSummary = source.birthSummary;
  if (visible('basicPlanetaryPositions')) {
    featureData.planetaryPositions = visible('bhavaAndGrahaDrishti')
      ? source.planetaryPositions
      : source.planetaryPositions.map(({ house, ...planet }) => planet);
    featureData.planetaryDignityConvention = source.planetaryDignityConvention;
  }
  if (visible('d1Chart')) featureData.d1Chart = source.d1Chart;
  if (visible('d9Chart')) featureData.d9Chart = source.d9Chart;
  if (visible('d10Chart')) featureData.d10Chart = source.d10Chart;
  if (visible('extendedVargas')) featureData.extendedDivisionalCharts = source.extendedDivisionalCharts;
  if (visible('ashtakavarga')) featureData.ashtakavarga = source.ashtakavarga;
  if (visible('vimshottariDasha')) {
    featureData.vimshottariDasha = source.vimshottariDasha;
    featureData.yoginiDasha = source.yoginiDasha;
    featureData.ashtottariDasha = source.ashtottariDasha;
  }
  if (visible('currentTransits')) featureData.currentTransits = source.currentTransits;
  if (visible('bhavaAndGrahaDrishti')) featureData.bhavaAndGrahaDrishti = source.bhavaAndGrahaDrishti;
  if (visible('introductoryInterpretation')) featureData.introductoryInterpretation = source.introductoryInterpretation;

  return res.json(new ApiResponse(200, {
    success: true,
    chartLayout: req.body.chartLayout,
    birthLocationProvenance: req.body.birthLocation,
    engine: calculated.engine,
    calculationManifest: calculated.calculationManifest,
    reportCapabilitySnapshot: createJyotishaReportCapabilitySnapshot(),
    featureAccess,
    featureData,
    notConfigured: calculated.notConfigured,
    checkoutEnabled: false,
  }, 'Local Jyotisha calculation complete; conventions and limits are included.'));
});

export const getAdminJyotishaSettings = asyncHandler(async (_req, res) => {
  return res.json(new ApiResponse(200, {
    ...await getJyotishaConfig(),
    featureLabels: JYOTISHA_FEATURE_LABELS,
    pdfContentLabels: JYOTISHA_PDF_CONTENT_LABELS,
    publicVisibilityLabels: JYOTISHA_PUBLIC_VISIBILITY_LABELS,
    reportCapabilitySnapshot: createJyotishaReportCapabilitySnapshot(),
    checkoutEnabled: false,
  }));
});

export const patchAdminJyotishaSettings = asyncHandler(async (req, res) => {
  const saved = await updateJyotishaConfig(req.body, req.user.id);
  return res.json(new ApiResponse(200, {
    ...saved,
    featureLabels: JYOTISHA_FEATURE_LABELS,
    reportCapabilitySnapshot: createJyotishaReportCapabilitySnapshot(),
    checkoutEnabled: false,
  }, 'Jyotisha feature assignments saved. These settings do not grant membership or enable checkout.'));
});
