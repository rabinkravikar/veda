import { HOMEPAGE_MODULES } from '../config/homepage-modules.js';
import {
  getAdminHomepageModuleOrder,
  getHomepageModuleOrder,
  saveHomepageModuleOrder,
} from '../services/homepage-module-order.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getPublicHomepageModuleOrder = asyncHandler(async (_req, res) => {
  return res.json(new ApiResponse(200, { moduleOrder: await getHomepageModuleOrder() }));
});

export const getMasterAdminHomepageModuleOrder = asyncHandler(async (_req, res) => {
  const config = await getAdminHomepageModuleOrder();
  return res.json(new ApiResponse(200, {
    ...config,
    modules: HOMEPAGE_MODULES.map(({ id, label }) => ({ id, label })),
  }));
});

export const patchMasterAdminHomepageModuleOrder = asyncHandler(async (req, res) => {
  const saved = await saveHomepageModuleOrder(req.body.moduleOrder, req.user);
  return res.json(new ApiResponse(200, saved, 'Homepage module order saved. All existing modules remain visible.'));
});
