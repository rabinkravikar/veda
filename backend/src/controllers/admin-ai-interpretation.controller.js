import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  generateAdminAIInterpretation as generateDisabled,
  getAdminAIInterpretationStatus as getStatus,
} from '../services/ai-interpretation.service.js';

export const getAdminAIInterpretationStatus = asyncHandler(async (_req, res) => {
  const status = getStatus();
  return res.json(new ApiResponse(200, status, 'AI interpretation provider status'));
});

export const generateAdminAIInterpretation = asyncHandler(async (_req, _res) => {
  await generateDisabled();
});
