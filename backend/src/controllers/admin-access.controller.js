import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { assignAdminAccess, getAdminAccessCatalog, listAdminAccessAccounts } from '../services/admin-access.service.js';

export const getCurrentAdminAccess = asyncHandler(async (req, res) => {
  return res.json(new ApiResponse(200, {
    accountId: req.user.id,
    role: req.user.role,
    adminAccess: req.user.adminAccess || null,
  }));
});

export const getAdminAccessControlCatalog = asyncHandler(async (_req, res) => {
  return res.json(new ApiResponse(200, getAdminAccessCatalog()));
});

export const getAdminAccessControlAccounts = asyncHandler(async (_req, res) => {
  return res.json(new ApiResponse(200, await listAdminAccessAccounts()));
});

export const updateAdminAccessAssignment = asyncHandler(async (req, res) => {
  const account = await assignAdminAccess({
    accountId: req.params.id,
    actorId: req.user.id,
    workspaceIds: req.body.workspaceIds,
    permissionIds: req.body.permissionIds,
  });
  return res.json(new ApiResponse(200, account, 'Admin workspace permissions updated.'));
});
