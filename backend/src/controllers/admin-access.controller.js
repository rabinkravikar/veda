import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  assignAdminAccess,
  deleteAdminRoleTemplate,
  getAdminAccessCatalog,
  listAdminAccessAccounts,
  listAdminRoleTemplates,
  saveAdminRoleTemplate,
} from '../services/admin-access.service.js';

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

export const getAdminRoleTemplates = asyncHandler(async (_req, res) => {
  return res.json(new ApiResponse(200, await listAdminRoleTemplates()));
});

export const createAdminRoleTemplate = asyncHandler(async (req, res) => {
  const template = await saveAdminRoleTemplate({ ...req.body, actorId: req.user.id });
  return res.status(201).json(new ApiResponse(201, template, 'Role template created.'));
});

export const updateAdminRoleTemplate = asyncHandler(async (req, res) => {
  const template = await saveAdminRoleTemplate({ ...req.body, templateId: req.params.id, actorId: req.user.id });
  return res.json(new ApiResponse(200, template, 'Role template updated.'));
});

export const removeAdminRoleTemplate = asyncHandler(async (req, res) => {
  const result = await deleteAdminRoleTemplate({ templateId: req.params.id, actorId: req.user.id });
  return res.json(new ApiResponse(200, result, 'Role template deleted. Existing account permissions are unchanged.'));
});

export const updateAdminAccessAssignment = asyncHandler(async (req, res) => {
  const account = await assignAdminAccess({
    accountId: req.params.id,
    actorId: req.user.id,
    workspaceIds: req.body.workspaceIds,
    permissionIds: req.body.permissionIds,
    assignmentTitle: req.body.assignmentTitle,
    templateId: req.body.templateId,
  });
  return res.json(new ApiResponse(200, account, 'Admin workspace permissions updated.'));
});
