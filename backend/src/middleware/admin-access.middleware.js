import { getAdminAccessRequirement } from '../config/admin-access.js';
import { ApiError } from '../utils/ApiError.js';

export const enforceAssignedAdminAccess = (req, _res, next) => {
  if (req.user?.role === 'super_admin' || req.user?.adminAccess == null) return next();

  const requirement = getAdminAccessRequirement(req.method, req.path);
  const permissions = Array.isArray(req.user.adminAccess.permissions) ? req.user.adminAccess.permissions : [];
  const workspaces = Array.isArray(req.user.adminAccess.workspaces) ? req.user.adminAccess.workspaces : [];
  if (!requirement || !permissions.includes(requirement.permissionId) || !workspaces.includes(requirement.workspaceId)) {
    return next(new ApiError(403, 'This admin account is not assigned to this workspace or action.', [], 'ADMIN_WORKSPACE_FORBIDDEN'));
  }
  return next();
};
