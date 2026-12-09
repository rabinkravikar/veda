import { getAdminAccessRequirement } from '../config/admin-access.js';
import { ApiError } from '../utils/ApiError.js';

export const enforceAssignedAdminAccess = (req, _res, next) => {
  if (req.user?.role === 'super_admin') return next();

  const requirement = getAdminAccessRequirement(req.method, req.path);
  if (req.user?.adminAccess == null || !requirement) {
    return next(new ApiError(403, 'This account is not assigned to an admin workspace or action.', [], 'ADMIN_WORKSPACE_FORBIDDEN'));
  }
  const permissions = Array.isArray(req.user.adminAccess.permissions) ? req.user.adminAccess.permissions : [];
  const workspaces = Array.isArray(req.user.adminAccess.workspaces) ? req.user.adminAccess.workspaces : [];
  const granted = requirement && (requirement.permissionId
    ? permissions.includes(requirement.permissionId) && workspaces.includes(requirement.workspaceId)
    : Array.isArray(requirement.anyOf) && requirement.anyOf.some((item) => permissions.includes(item.permissionId) && workspaces.includes(item.workspaceId)));
  if (!granted) {
    return next(new ApiError(403, 'This admin account is not assigned to this workspace or action.', [], 'ADMIN_WORKSPACE_FORBIDDEN'));
  }
  return next();
};
