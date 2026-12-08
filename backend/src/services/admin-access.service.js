import { isMongoConnected } from '../config/db.js';
import { ADMIN_ACCESS_PERMISSIONS, ADMIN_ACCESS_WORKSPACES, ADMIN_ROLE_ASSIGNABLE_PERMISSION_IDS } from '../config/admin-access.js';
import { User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { memoryStore } from '../utils/seedData.js';
import { persistLocalStore } from '../utils/localStore.js';

const assignablePermissionIds = new Set(ADMIN_ROLE_ASSIGNABLE_PERMISSION_IDS);
const workspaceById = new Map(ADMIN_ACCESS_WORKSPACES.map((workspace) => [workspace.id, workspace]));
const permissionById = new Map(ADMIN_ACCESS_PERMISSIONS.map((item) => [item.id, item]));
const assignmentDependencies = new Map([
  ['admin.queues.manage', 'admin.queues.read'],
  ['content.articles.create', 'content.articles.read'],
  ['content.articles.edit', 'content.articles.read'],
  ['content.articles.review', 'content.articles.read'],
  ['content.articles.delete', 'content.articles.read'],
]);

export const validateAdminAccessAssignment = ({ workspaceIds, permissionIds } = {}) => {
  if (!Array.isArray(workspaceIds) || !Array.isArray(permissionIds)) {
    throw new ApiError(400, 'Workspace and permission assignments must be lists.');
  }
  if (new Set(workspaceIds).size !== workspaceIds.length || new Set(permissionIds).size !== permissionIds.length) {
    throw new ApiError(400, 'Workspace and permission assignments cannot contain duplicates.');
  }
  if (workspaceIds.some((id) => !workspaceById.has(id))) throw new ApiError(400, 'Choose only supported workspaces.');
  if (permissionIds.some((id) => !assignablePermissionIds.has(id))) {
    throw new ApiError(400, 'One or more permissions cannot be assigned to an ordinary admin account.');
  }
  const workspaceSet = new Set(workspaceIds);
  for (const id of permissionIds) {
    const definition = permissionById.get(id);
    if (!definition || !workspaceSet.has(definition.workspaceId)) {
      throw new ApiError(400, `Permission '${id}' requires its '${definition?.workspaceId || 'assigned'}' workspace.`);
    }
    const dependency = assignmentDependencies.get(id);
    if (dependency && !permissionIds.includes(dependency)) {
      throw new ApiError(400, `Permission '${id}' also requires '${dependency}'.`);
    }
  }
  return { workspaceIds: [...workspaceIds], permissionIds: [...permissionIds] };
};

export const getAdminAccessCatalog = () => {
  const workspaces = ADMIN_ACCESS_WORKSPACES.filter((item) => item.id === 'overview' || item.id === 'queues' || item.id === 'articles');
  const allowedWorkspaces = new Set(workspaces.map((item) => item.id));
  const permissions = ADMIN_ACCESS_PERMISSIONS.filter((item) => assignablePermissionIds.has(item.id) && allowedWorkspaces.has(item.workspaceId));
  return { workspaces, permissions, assignmentTargetRole: 'admin' };
};

const safeAccessAccount = (account) => {
  const item = account?.toObject ? account.toObject() : account || {};
  const access = item.adminAccess;
  return {
    _id: String(item._id || ''),
    fullName: String(item.fullName || ''),
    email: String(item.email || ''),
    role: item.role,
    isActive: item.isActive !== false,
    adminAccess: access ? {
      permissions: Array.isArray(access.permissions) ? [...access.permissions] : [],
      workspaces: Array.isArray(access.workspaces) ? [...access.workspaces] : [],
      assignedBy: access.assignedBy ? String(access.assignedBy) : '',
      updatedAt: access.updatedAt || null,
    } : null,
  };
};

export const listAdminAccessAccounts = async () => {
  const accounts = isMongoConnected()
    ? await User.find({ role: 'admin' }).select('fullName email role isActive adminAccess').sort({ fullName: 1 }).limit(500).lean()
    : memoryStore.users.filter((item) => item.role === 'admin');
  return accounts.map(safeAccessAccount);
};

export const assignAdminAccess = async ({ accountId, actorId, workspaceIds, permissionIds }) => {
  const assignment = validateAdminAccessAssignment({ workspaceIds, permissionIds });
  const updatedAt = new Date();
  if (isMongoConnected()) {
    if (!/^[0-9a-fA-F]{24}$/.test(String(accountId))) throw new ApiError(400, 'Invalid account id.');
    const account = await User.findById(accountId);
    if (!account) throw new ApiError(404, 'Account not found.');
    if (account.role !== 'admin') throw new ApiError(409, 'Workspace permissions can be assigned only to an account with the admin role.');
    account.adminAccess = {
      permissions: assignment.permissionIds,
      workspaces: assignment.workspaceIds,
      assignedBy: actorId,
      updatedAt,
    };
    await account.save();
    return safeAccessAccount(account);
  }

  const account = memoryStore.users.find((item) => String(item._id) === String(accountId));
  if (!account) throw new ApiError(404, 'Account not found.');
  if (account.role !== 'admin') throw new ApiError(409, 'Workspace permissions can be assigned only to an account with the admin role.');
  account.adminAccess = {
    permissions: assignment.permissionIds,
    workspaces: assignment.workspaceIds,
    assignedBy: String(actorId || ''),
    updatedAt: updatedAt.toISOString(),
  };
  persistLocalStore();
  return safeAccessAccount(account);
};
