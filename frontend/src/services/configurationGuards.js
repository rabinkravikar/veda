export const hasVerifiedJyotishaSettings = (settings) => Boolean(
  settings && typeof settings === 'object' && !Array.isArray(settings) &&
  typeof settings.isVisible === 'boolean' &&
  settings.featureAccess && typeof settings.featureAccess === 'object' && !Array.isArray(settings.featureAccess)
);

export const hasVerifiedNumerologySettings = (settings) => Boolean(
  settings && typeof settings === 'object' && !Array.isArray(settings) &&
  typeof settings.isVisible === 'boolean' &&
  typeof settings.advancedVisible === 'boolean'
);
