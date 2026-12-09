import { randomUUID } from 'node:crypto';
import { isMongoConnected } from '../config/db.js';
import { ADMIN_ACCESS_PERMISSIONS, ADMIN_ACCESS_WORKSPACES, ADMIN_ROLE_ASSIGNABLE_PERMISSION_IDS, ADMIN_ASSIGNABLE_ROLES, ADMIN_SACRED_CONTENT_MODULES, ADMIN_SACRED_CONTENT_ACTIONS } from '../config/admin-access.js';
import { AdminRoleTemplate, User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { memoryStore } from '../utils/seedData.js';
import { persistLocalStore } from '../utils/localStore.js';

const assignablePermissionIds = new Set(ADMIN_ROLE_ASSIGNABLE_PERMISSION_IDS);
const workspaceById = new Map(ADMIN_ACCESS_WORKSPACES.map((workspace) => [workspace.id, workspace]));
const permissionById = new Map(ADMIN_ACCESS_PERMISSIONS.map((item) => [item.id, item]));
const assignableWorkspaceIds = new Set([...permissionById.values()].filter((item) => assignablePermissionIds.has(item.id)).map((item) => item.workspaceId));
const contentPermissionPrefixes = ['articles', 'astrology-knowledge', 'astrology-taxonomy', 'astrology-news', 'religious-news', 'sacred-content', ...ADMIN_SACRED_CONTENT_MODULES.map(({ id }) => id)].map((scope) => `content.${scope}.`);
const assignmentDependencies = new Map([
  ['admin.queues.manage', 'admin.queues.read'],
  ['content.articles.create', 'content.articles.read'],
  ['content.articles.edit', 'content.articles.read'],
  ['content.articles.review', 'content.articles.read'],
  ['content.articles.delete', 'content.articles.read'],
  ...['astrology-knowledge', 'astrology-news', 'religious-news'].flatMap((scope) => ['create', 'edit', 'review', 'approve', 'publish', 'delete'].map((action) => [`content.${scope}.${action}`, `content.${scope}.read`])),
  ...['create', 'edit', 'approve', 'publish', 'delete'].map((action) => [`content.sacred-content.${action}`, 'content.sacred-content.read']),
  ...ADMIN_SACRED_CONTENT_MODULES.flatMap(({ id }) => ADMIN_SACRED_CONTENT_ACTIONS.filter((action) => action !== 'read' && action !== 'manage').map((action) => [`content.${id}.${action}`, `content.${id}.read`])),
  ['content.articles.approve', 'content.articles.read'],
  ['content.articles.publish', 'content.articles.read'],
]);

const sortedUniqueMatch = (left, right) => left.length === right.length && left.every((item) => right.includes(item));

export const validateAdminAccessAssignment = ({ workspaceIds, permissionIds, accountRole = 'admin' } = {}) => {
  if (!Array.isArray(workspaceIds) || !Array.isArray(permissionIds)) {
    throw new ApiError(400, 'Workspace and permission assignments must be lists.');
  }
  if (new Set(workspaceIds).size !== workspaceIds.length || new Set(permissionIds).size !== permissionIds.length) {
    throw new ApiError(400, 'Workspace and permission assignments cannot contain duplicates.');
  }
  if (workspaceIds.some((id) => !workspaceById.has(id) || !assignableWorkspaceIds.has(id))) throw new ApiError(400, 'Choose only supported workspaces.');
  if (!ADMIN_ASSIGNABLE_ROLES.includes(accountRole)) throw new ApiError(400, 'This role cannot receive an assigned admin workspace.');
  if (permissionIds.some((id) => !assignablePermissionIds.has(id) || (accountRole !== 'admin' && !contentPermissionPrefixes.some((prefix) => id.startsWith(prefix))))) {
    throw new ApiError(400, 'One or more permissions cannot be assigned to this account role.');
  }
  const workspaceSet = new Set(workspaceIds);
  const permissionWorkspaceIds = new Set();
  for (const id of permissionIds) {
    const definition = permissionById.get(id);
    if (!definition || !workspaceSet.has(definition.workspaceId)) {
      throw new ApiError(400, `Permission '${id}' requires its '${definition?.workspaceId || 'assigned'}' workspace.`);
    }
    permissionWorkspaceIds.add(definition.workspaceId);
    const dependency = assignmentDependencies.get(id);
    if (dependency && !permissionIds.includes(dependency)) {
      throw new ApiError(400, `Permission '${id}' also requires '${dependency}'.`);
    }
  }
  if (workspaceIds.some((id) => !permissionWorkspaceIds.has(id))) {
    throw new ApiError(400, 'Every assigned workspace must have at least one matching permission.');
  }
  return { workspaceIds: [...workspaceIds], permissionIds: [...permissionIds] };
};

export const getAdminAccessCatalog = () => {
  const catalogWorkspaceIds = new Set(['overview', 'queues', 'articles', 'astrology-knowledge', 'astrology-taxonomy', 'astrology-news', 'religious-news', 'sacred-content', ...ADMIN_SACRED_CONTENT_MODULES.map(({ id }) => id)]);
  const workspaces = ADMIN_ACCESS_WORKSPACES.filter((item) => catalogWorkspaceIds.has(item.id));
  const allowedWorkspaces = new Set(workspaces.map((item) => item.id));
  const permissions = ADMIN_ACCESS_PERMISSIONS.filter((item) => assignablePermissionIds.has(item.id) && allowedWorkspaces.has(item.workspaceId));
  return { workspaces, permissions, assignmentTargetRole: 'admin', assignmentTargetRoles: [...ADMIN_ASSIGNABLE_ROLES] };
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
      assignmentTitle: String(access.assignmentTitle || ''),
      templateId: String(access.templateId || ''),
      assignedBy: access.assignedBy ? String(access.assignedBy) : '',
      updatedAt: access.updatedAt || null,
    } : null,
  };
};

const safeRoleTemplate = (template) => {
  const item = template?.toObject ? template.toObject() : template || {};
  return {
    _id: String(item._id || ''),
    name: String(item.name || ''),
    targetRoles: Array.isArray(item.targetRoles) ? [...item.targetRoles] : [],
    workspaceIds: Array.isArray(item.workspaceIds) ? [...item.workspaceIds] : [],
    permissionIds: Array.isArray(item.permissionIds) ? [...item.permissionIds] : [],
    createdBy: item.createdBy ? String(item.createdBy) : '',
    updatedBy: item.updatedBy ? String(item.updatedBy) : '',
    createdAt: item.createdAt || null,
    updatedAt: item.updatedAt || null,
  };
};

const normalizeRoleTemplate = (input = {}) => {
  const name = String(input.name || '').trim();
  const nameKey = name.toLocaleLowerCase('en');
  const targetRoles = input.targetRoles;
  const workspaceIds = input.workspaceIds;
  const permissionIds = input.permissionIds;
  if (name.length < 3 || name.length > 80) throw new ApiError(400, 'Template name must be between 3 and 80 characters.');
  if (!Array.isArray(targetRoles) || targetRoles.length < 1 || targetRoles.length > ADMIN_ASSIGNABLE_ROLES.length) throw new ApiError(400, 'Choose at least one eligible account role for this template.');
  if (new Set(targetRoles).size !== targetRoles.length || targetRoles.some((role) => !ADMIN_ASSIGNABLE_ROLES.includes(role))) throw new ApiError(400, 'Choose only supported account roles without duplicates.');
  if (!Array.isArray(workspaceIds) || !Array.isArray(permissionIds) || permissionIds.length === 0) throw new ApiError(400, 'A role template must contain at least one explicit permission.');
  for (const accountRole of targetRoles) validateAdminAccessAssignment({ workspaceIds, permissionIds, accountRole });
  return { name, nameKey, targetRoles: [...targetRoles], workspaceIds: [...workspaceIds], permissionIds: [...permissionIds] };
};

const findRoleTemplate = async (templateId) => {
  if (!templateId) return null;
  if (isMongoConnected()) {
    if (!/^[0-9a-fA-F]{24}$/.test(String(templateId))) throw new ApiError(400, 'Invalid role template id.');
    return AdminRoleTemplate.findById(templateId);
  }
  return (memoryStore.adminRoleTemplates || []).find((item) => String(item._id) === String(templateId)) || null;
};

export const listAdminAccessAccounts = async () => {
  const accounts = isMongoConnected()
    ? await User.find({ role: { $in: ADMIN_ASSIGNABLE_ROLES } }).select('fullName email role isActive adminAccess').sort({ fullName: 1 }).limit(500).lean()
    : memoryStore.users.filter((item) => ADMIN_ASSIGNABLE_ROLES.includes(item.role));
  return accounts.map(safeAccessAccount);
};

export const listAdminRoleTemplates = async () => {
  const templates = isMongoConnected()
    ? await AdminRoleTemplate.find({}).sort({ nameKey: 1 }).limit(200).lean()
    : [...(memoryStore.adminRoleTemplates || [])].sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
  return templates.map(safeRoleTemplate);
};

export const saveAdminRoleTemplate = async ({ templateId = '', actorId, ...input } = {}) => {
  const normalized = normalizeRoleTemplate(input);
  const updatedAt = new Date();
  if (isMongoConnected()) {
    let existing = null;
    if (templateId) {
      if (!/^[0-9a-fA-F]{24}$/.test(String(templateId))) throw new ApiError(400, 'Invalid role template id.');
      existing = await AdminRoleTemplate.findById(templateId);
      if (!existing) throw new ApiError(404, 'Role template not found.');
    }
    const duplicate = await AdminRoleTemplate.findOne({ nameKey: normalized.nameKey });
    if (duplicate && String(duplicate._id) !== String(existing?._id || '')) throw new ApiError(409, 'A role template with that name already exists.');
    const template = existing || new AdminRoleTemplate({ createdBy: actorId || null, createdAt: updatedAt });
    Object.assign(template, normalized, { updatedBy: actorId || null, updatedAt });
    try {
      await template.save();
    } catch (error) {
      if (error?.code === 11000) throw new ApiError(409, 'A role template with that name already exists.');
      throw error;
    }
    return safeRoleTemplate(template);
  }

  const templates = memoryStore.adminRoleTemplates || (memoryStore.adminRoleTemplates = []);
  let template = templateId ? templates.find((item) => String(item._id) === String(templateId)) : null;
  if (templateId && !template) throw new ApiError(404, 'Role template not found.');
  const duplicate = templates.find((item) => item.nameKey === normalized.nameKey && String(item._id) !== String(template?._id || ''));
  if (duplicate) throw new ApiError(409, 'A role template with that name already exists.');
  if (template) Object.assign(template, normalized, { updatedBy: String(actorId || ''), updatedAt: updatedAt.toISOString() });
  else {
    template = { _id: randomUUID(), ...normalized, createdBy: String(actorId || ''), updatedBy: String(actorId || ''), createdAt: updatedAt.toISOString(), updatedAt: updatedAt.toISOString() };
    templates.push(template);
  }
  persistLocalStore();
  return safeRoleTemplate(template);
};

export const deleteAdminRoleTemplate = async ({ templateId, actorId } = {}) => {
  const template = await findRoleTemplate(templateId);
  if (!template) throw new ApiError(404, 'Role template not found.');
  if (isMongoConnected()) {
    await AdminRoleTemplate.deleteOne({ _id: template._id });
    await User.updateMany({ 'adminAccess.templateId': String(template._id) }, { $set: { 'adminAccess.templateId': '' } });
    return { _id: String(template._id), deleted: true };
  }
  memoryStore.adminRoleTemplates = (memoryStore.adminRoleTemplates || []).filter((item) => String(item._id) !== String(template._id));
  for (const account of memoryStore.users) {
    if (String(account.adminAccess?.templateId || '') === String(template._id)) account.adminAccess.templateId = '';
  }
  persistLocalStore();
  return { _id: String(template._id), deleted: true };
};

export const assignAdminAccess = async ({ accountId, actorId, workspaceIds, permissionIds, assignmentTitle = '', templateId = '' }) => {
  const updatedAt = new Date();
  const normalizedTitle = String(assignmentTitle || '').trim();
  if (normalizedTitle.length > 80) throw new ApiError(400, 'Assignment title must be 80 characters or fewer.');
  const persistAssignment = async (account, accountRole, useMongo = false) => {
    if (!ADMIN_ASSIGNABLE_ROLES.includes(accountRole)) throw new ApiError(409, 'This account role cannot receive an assigned workspace.');
    const assignment = validateAdminAccessAssignment({ workspaceIds, permissionIds, accountRole });
    if (templateId) {
      const template = await findRoleTemplate(templateId);
      if (!template) throw new ApiError(404, 'Role template not found.');
      if (!template.targetRoles?.includes(accountRole)) throw new ApiError(400, 'This role template cannot be applied to the selected account role.');
      if (!sortedUniqueMatch(assignment.workspaceIds, template.workspaceIds || []) || !sortedUniqueMatch(assignment.permissionIds, template.permissionIds || [])) {
        throw new ApiError(400, 'Workspace and permission values must match the selected role template.');
      }
    }
    account.adminAccess = {
      permissions: assignment.permissionIds,
      workspaces: assignment.workspaceIds,
      assignmentTitle: normalizedTitle,
      templateId: templateId ? String(templateId) : '',
      assignedBy: useMongo ? actorId : String(actorId || ''),
      updatedAt: useMongo ? updatedAt : updatedAt.toISOString(),
    };
    if (useMongo) await account.save();
    return safeAccessAccount(account);
  };

  if (isMongoConnected()) {
    if (!/^[0-9a-fA-F]{24}$/.test(String(accountId))) throw new ApiError(400, 'Invalid account id.');
    const account = await User.findById(accountId);
    if (!account) throw new ApiError(404, 'Account not found.');
    return persistAssignment(account, account.role, true);
  }
  const account = memoryStore.users.find((item) => String(item._id) === String(accountId));
  if (!account) throw new ApiError(404, 'Account not found.');
  const result = await persistAssignment(account, account.role, false);
  persistLocalStore();
  return result;
};
