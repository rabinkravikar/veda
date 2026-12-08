import { ApiError } from '../utils/ApiError.js';

export const getAdminAIInterpretationStatus = () => ({
  status: 'not_configured',
  providerConfigured: false,
  providerAuthorized: false,
  generationEnabled: false,
  audience: 'master_admin_internal_drafts_only',
  userFacingOutputEnabled: false,
  reason: 'No AI provider is configured or authorized. Internal draft generation is disabled.',
});

export const generateAdminAIInterpretation = async () => {
  throw new ApiError(
    503,
    'No AI provider is configured or authorized. Internal draft generation is disabled.',
    [],
    'AI_PROVIDER_NOT_CONFIGURED'
  );
};
