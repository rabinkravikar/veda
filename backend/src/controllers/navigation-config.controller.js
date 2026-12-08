import {
  getAdminNavigationConfig,
  getNavigationStructure,
  saveNavigationStructure,
} from '../services/navigation-config.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getPublicNavigationConfig = asyncHandler(async (_req, res) => {
  return res.json(new ApiResponse(200, { structure: await getNavigationStructure() }));
});

export const getMasterAdminNavigationConfig = asyncHandler(async (_req, res) => {
  return res.json(new ApiResponse(200, await getAdminNavigationConfig()));
});

export const patchMasterAdminNavigationConfig = asyncHandler(async (req, res) => {
  const saved = await saveNavigationStructure(req.body.structure, req.user);
  return res.json(new ApiResponse(200, saved, 'Navigation structure saved. All existing menu items and routes remain available.'));
});
