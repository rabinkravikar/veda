import { z } from 'zod';
import { ADMIN_ASSIGNABLE_ROLES } from '../config/admin-access.js';

const uniqueStringList = z.array(z.string().min(1).max(80)).max(100).refine((items) => new Set(items).size === items.length, 'Values must be unique.');
const roleList = z.array(z.string().refine((role) => ADMIN_ASSIGNABLE_ROLES.includes(role), 'Choose a supported account role.'))
  .min(1).max(ADMIN_ASSIGNABLE_ROLES.length)
  .refine((items) => new Set(items).size === items.length, 'Account roles must be unique.');

export const adminAccessAssignmentSchema = z.object({
  workspaceIds: uniqueStringList,
  permissionIds: uniqueStringList,
  assignmentTitle: z.string().trim().max(80).optional().default(''),
  templateId: z.string().trim().max(80).optional().default(''),
}).strict();

export const adminRoleTemplateSchema = z.object({
  name: z.string().trim().min(3).max(80),
  targetRoles: roleList,
  workspaceIds: uniqueStringList,
  permissionIds: uniqueStringList,
}).strict();
